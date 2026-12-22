import { useServerFn } from "@tanstack/react-start";
import { refreshLearning } from "@/lib/learning-cache";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CircleStop,
  ClipboardCheck,
  Lightbulb,
  Mic,
  NotebookPen,
  Pin,
  ScanLine,
  Send,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { toast } from "sonner";
import { PatientAvatar } from "@/components/case-card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import type { Lang } from "@/lib/clinical";
import {
  endInterview,
  requestExamination,
  requestHint,
  saveExamNote,
  saveNotes,
  sendPatientMessage,
  setEncounterLanguage,
  speakMessage,
  transcribeVoice,
} from "@/lib/dentbridge.functions";
import { PERSONALITY_LABEL, useI18n, useLabel } from "@/lib/i18n";
import { AREA } from "./report";
import { type EncounterView, timeOf } from "./shared";

const NOTE_TEMPLATE = {
  en: "Chief complaint:\n\nHistory of present illness:\n\nMedical history / medications / allergies:\n\nDental history:\n\nExamination findings:\n\nFirst impressions:\n",
  ar: "الشكوى الرئيسية:\n\nالقصة المرضية الحالية:\n\nالتاريخ الطبي / الأدوية / الحساسية:\n\nالتاريخ السنّي:\n\nنتائج الفحص:\n\nالانطباع الأولي:\n",
};

export function InterviewRoom({ view }: { view: EncounterView }) {
  const { tr, lang: uiLang } = useI18n();
  const label = useLabel();
  const id = view.encounter.id;
  const lang: Lang = view.encounter.language === "ar" ? "ar" : "en";
  const ar = lang === "ar";
  const qc = useQueryClient();
  const refresh = useCallback(
    () => qc.invalidateQueries({ queryKey: ["encounter", id] }),
    [qc, id],
  );
  const [pane, setPane] = useState<"chat" | "exams" | "notes">("chat");
  const [mailView, setMailView] = useState(false);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState("");
  const [aiError, setAiError] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingAudio, setLoadingAudio] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCache = useRef(new Map<string, string>());
  const endRef = useRef<HTMLDivElement | null>(null);
  const lastSpoken = useRef<string | null>(view.messages.at(-1)?.id ?? null);

  const send = useServerFn(sendPatientMessage);
  const speakFn = useServerFn(speakMessage);
  const ask = useMutation({
    mutationFn: send,
    onMutate: (v) => {
      setPending(v.data.question);
      setQuestion("");
      setAiError("");
    },
    onSuccess: async (r, v) => {
      if (!r.ok) {
        setAiError(r.error);
        setQuestion(v.data.question);
      }
      await refresh();
      setPending("");
    },
    onError: (e, v) => {
      setPending("");
      setQuestion(v.data.question);
      setAiError(
        tr(
          "The patient could not answer. Your question is kept; retry when ready.",
          "تعذّر رد المريض. سؤالك محفوظ؛ حاول مجددًا عندما تكون مستعدًا.",
        ),
      );
    },
  });

  const stopAudio = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    setSpeakingId(null);
  }, []);
  const play = useCallback(
    async (messageId: string) => {
      stopAudio();
      let url = audioCache.current.get(messageId);
      if (!url) {
        setLoadingAudio(messageId);
        try {
          const r = await speakFn({ data: { id, messageId } });
          if (!r.ok) {
            toast.error(r.error);
            return;
          }
          const bytes = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
          url = URL.createObjectURL(new Blob([bytes], { type: r.contentType }));
          audioCache.current.set(messageId, url);
        } catch (e) {
          toast.error(
            e instanceof Error
              ? e.message
              : tr("The voice could not be played.", "تعذّر تشغيل الصوت."),
          );
          return;
        } finally {
          setLoadingAudio(null);
        }
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      setSpeakingId(messageId);
      audio.onended = () => setSpeakingId(null);
      audio.onerror = () => setSpeakingId(null);
      audio.play().catch(() => {
        setSpeakingId(null);
        toast.error(
          tr(
            "Your browser blocked audio playback. Press the speaker button on the message.",
            "منع المتصفح تشغيل الصوت. اضغط زر السماعة على الرسالة.",
          ),
        );
      });
    },
    [id, speakFn, stopAudio, tr],
  );
  useEffect(() => {
    const urls = audioCache.current;
    return () => {
      audioRef.current?.pause();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const last = view.messages.at(-1);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
    if (last && last.role === "assistant" && last.id !== lastSpoken.current) {
      lastSpoken.current = last.id;
      if (autoSpeak) void play(last.id);
    }
  }, [last, pending, autoSpeak, play]);

  /* Voice input */
  const [voice, setVoice] = useState<"idle" | "recording" | "transcribing">("idle");
  const recorder = useRef<MediaRecorder | null>(null);
  const transcribeFn = useServerFn(transcribeVoice);
  async function startRecording() {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      toast.error(
        tr(
          "Voice input is not supported in this browser. You can still type your question.",
          "الإدخال الصوتي غير مدعوم في هذا المتصفح. يمكنك كتابة سؤالك.",
        ),
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        if (blob.size < 1024) {
          setVoice("idle");
          toast.error(
            tr("That recording was too short. Try again.", "التسجيل قصير جدًا. حاول مرة أخرى."),
          );
          return;
        }
        setVoice("transcribing");
        try {
          const form = new FormData();
          form.append(
            "file",
            new File(
              [blob],
              `question.${(rec.mimeType || "audio/webm").includes("mp4") ? "mp4" : "webm"}`,
              { type: blob.type },
            ),
          );
          form.append("lang", lang);
          const r = await transcribeFn({ data: form });
          if (r.ok) setQuestion((q) => (q ? `${q} ${r.text}` : r.text));
          else toast.error(r.error);
        } catch (e) {
          toast.error(
            e instanceof Error
              ? e.message
              : tr("Could not understand the recording.", "تعذّر فهم التسجيل."),
          );
        } finally {
          setVoice("idle");
        }
      };
      recorder.current = rec;
      rec.start();
      setVoice("recording");
    } catch {
      toast.error(
        tr(
          "Microphone access was denied. Allow the microphone in your browser settings, or type your question.",
          "تم رفض الوصول إلى الميكروفون. اسمح به من إعدادات المتصفح أو اكتب سؤالك.",
        ),
      );
    }
  }
  function stopRecording() {
    recorder.current?.stop();
    recorder.current = null;
  }
  useEffect(() => () => recorder.current?.stop(), []);

  /* Notes with autosave */
  const [notes, setNotes] = useState(view.encounter.notes || NOTE_TEMPLATE[lang]);
  const [noteState, setNoteState] = useState<"saved" | "saving" | "dirty" | "error">("saved");
  const saveNotesFn = useServerFn(saveNotes);
  const savedNotes = useRef(view.encounter.notes);
  const noteQueue = useRef<Promise<unknown>>(Promise.resolve());
  const persistNotes = useCallback(
    (value: string) => {
      const next = noteQueue.current
        .catch(() => {})
        .then(() => saveNotesFn({ data: { id, notes: value } }));
      noteQueue.current = next;
      return next;
    },
    [saveNotesFn, id],
  );
  useEffect(() => {
    if (notes === savedNotes.current || (!savedNotes.current && notes === NOTE_TEMPLATE[lang]))
      return;
    setNoteState("dirty");
    const t = setTimeout(async () => {
      setNoteState("saving");
      try {
        await persistNotes(notes);
        savedNotes.current = notes;
        setNoteState("saved");
      } catch {
        setNoteState("error");
      }
    }, 900);
    return () => clearTimeout(t);
  }, [notes, id, persistNotes, lang]);

  /* Examinations */
  const examine = useServerFn(requestExamination);
  const exam = useMutation({
    mutationFn: examine,
    onSuccess: async (r) => {
      if (!r.available)
        toast.message(
          tr(
            "That examination cannot be performed in this simulation. The request was recorded.",
            "لا يمكن إجراء هذا الفحص في هذه المحاكاة. تم تسجيل الطلب.",
          ),
        );
      await refresh();
    },
    onError: (e) => toast.error(e.message),
  });
  const examNote = useServerFn(saveExamNote);
  const noteMutation = useMutation({
    mutationFn: examNote,
    onSuccess: () => toast.success(tr("Note saved.", "تم حفظ الملاحظة.")),
    onError: (e) => toast.error(e.message),
  });

  const langFn = useServerFn(setEncounterLanguage);
  const changeLang = useMutation({
    mutationFn: langFn,
    onSuccess: refresh,
    onError: (e) => toast.error(e.message),
  });
  const endFn = useServerFn(endInterview);
  const end = useMutation({
    mutationFn: async (args: Parameters<typeof endFn>[0]) => {
      await persistNotes(notes);
      return endFn(args);
    },
    onSuccess: async () => {
      stopAudio();
      await refreshLearning(qc);
      await refresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const live = view.available;
  const busy = ask.isPending;
  const asked = view.messages.filter((m) => m.role === "user").length;
  const requested = view.actions.filter((a) => a.available).length;
  const personality = PERSONALITY_LABEL[view.patient.personality_type];
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const q = question.trim();
    if (!q || busy || !live) return;
    ask.mutate({ data: { id, question: q } });
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid min-w-0 content-start gap-5">
        {/* Patient panel */}
        <aside className="card flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="flex min-w-0 items-center gap-4">
            <PatientAvatar
              src={view.patient.portrait}
              name={view.patient.name}
              size={84}
              speaking={Boolean(speakingId)}
            />
            <div className="min-w-0">
              <strong className="block font-heading text-lg">
                {(uiLang === "ar" && view.patient.name_ar) || view.patient.name}
              </strong>
              <span className="muted block text-xs">
                {view.patient.age} {tr("years", "سنة")} ·{" "}
                {view.patient.sex === "female" ? tr("Female", "أنثى") : tr("Male", "ذكر")}
              </span>
              <span className="mt-2 flex flex-wrap gap-2">
                {personality && (
                  <span className="status-badge approved">
                    {uiLang === "ar" ? personality.ar : personality.en}
                  </span>
                )}
                <span className="status-badge neutral">{label(view.mode)}</span>
                {view.deadline && (
                  <ExamClock
                    deadline={view.deadline}
                    onExpire={() => end.mutate({ data: { id } })}
                  />
                )}
              </span>
            </div>
          </div>
          <div className="ms-auto flex flex-wrap items-center gap-4">
            <div
              className="segmented-control !mt-0"
              role="group"
              aria-label={tr("Interview language", "لغة المقابلة")}
            >
              {(["en", "ar"] as const).map((l) => (
                <button
                  key={l}
                  className={lang === l ? "selected" : ""}
                  disabled={changeLang.isPending}
                  onClick={() => lang !== l && changeLang.mutate({ data: { id, lang: l } })}
                >
                  {l === "en" ? "English" : "العربية"}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2">
                {autoSpeak ? <Volume2 size={16} /> : <VolumeX size={16} />}
                {tr("Patient speaks aloud", "المريض يتكلم بصوت")}
              </span>
              <Switch
                checked={autoSpeak}
                onCheckedChange={(v) => {
                  setAutoSpeak(v);
                  if (!v) stopAudio();
                }}
              />
            </label>
          </div>
          <p className="muted w-full border-t border-border pt-3 text-xs">
            “{(ar && view.patient.chiefComplaint_ar) || view.patient.chiefComplaint}” ·{" "}
            {tr(
              `Attempt ${view.encounter.attempt_number}`,
              `المحاولة ${view.encounter.attempt_number}`,
            )}{" "}
            · {tr(`${asked} questions asked`, `${asked} سؤالًا`)} ·{" "}
            {tr(`${requested} examinations`, `${requested} فحوص`)} ·{" "}
            {tr(
              "Static portrait with spoken replies; no facial animation.",
              "صورة ثابتة مع ردود صوتية؛ بدون تحريك للوجه.",
            )}
          </p>
        </aside>

        {/* Mobile pane switch */}
        <div className="lg:hidden">
          <div className="segmented-control !mt-0 !flex" role="tablist">
            {(
              [
                ["chat", tr("Conversation", "المحادثة")],
                ["exams", tr(`Examinations (${requested})`, `الفحوص (${requested})`)],
                ["notes", tr("Notes", "الملاحظات")],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                role="tab"
                aria-selected={pane === k}
                className={`flex-1 ${pane === k ? "selected" : ""}`}
                onClick={() => setPane(k)}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* Conversation */}
        <section
          className={`panel min-w-0 flex-col overflow-hidden lg:flex ${pane === "chat" ? "flex" : "hidden"}`}
        >
          <div className="chat-top flex-wrap gap-3">
            <h2 className="font-heading text-base font-semibold">
              {tr("Patient conversation", "المحادثة مع المريض")}
            </h2>
            <div
              className="segmented-control !mt-0"
              role="group"
              aria-label={tr("Conversation view", "طريقة عرض المحادثة")}
            >
              <button
                type="button"
                aria-pressed={!mailView}
                className={!mailView ? "selected" : ""}
                onClick={() => setMailView(false)}
              >
                {tr("Chat", "محادثة")}
              </button>
              <button
                type="button"
                aria-pressed={mailView}
                className={mailView ? "selected" : ""}
                onClick={() => setMailView(true)}
              >
                {tr("Virtual inbox", "البريد الافتراضي")}
              </button>
            </div>
          </div>
          {mailView && (
            <p className="muted px-4 pt-3 text-xs">
              {tr(
                "Simulated correspondence only — no email is sent. Chat and inbox share the same saved history and approved case facts.",
                "مراسلات محاكاة فقط — لا تُرسل رسائل بريد حقيقية. تشترك المحادثة والبريد في السجل المحفوظ نفسه ومعلومات الحالة المعتمدة.",
              )}
            </p>
          )}
          <div
            className="messages !max-h-[58vh] flex-1"
            dir={ar ? "rtl" : "ltr"}
            aria-live="polite"
          >
            {!view.messages.length && !pending && (
              <div className="muted mx-auto max-w-sm py-10 text-center text-sm">
                {tr(
                  "The patient is seated in front of you. Introduce yourself and ask what brought them in today.",
                  "المريض جالس أمامك. عرّف بنفسك واسأله عمّا أتى به اليوم.",
                )}
              </div>
            )}
            {view.messages.map((m) => (
              <div
                key={m.id}
                className={
                  mailView
                    ? "card w-full whitespace-pre-wrap break-words text-sm"
                    : `message break-words ${m.role === "user" ? "user" : ""}`
                }
              >
                <div className="message-label flex items-center gap-2">
                  <span>
                    {mailView ? tr("From: ", "من: ") : ""}
                    {m.role === "user"
                      ? tr("You", "أنت")
                      : (ar && view.patient.name_ar) || view.patient.name}
                  </span>
                  <span>{timeOf(m.created_at, uiLang)}</span>
                  {m.role === "assistant" && (
                    <span className="ms-auto flex gap-1">
                      <button
                        aria-label={
                          speakingId === m.id ? tr("Stop", "إيقاف") : tr("Listen", "استماع")
                        }
                        disabled={loadingAudio === m.id}
                        onClick={() => (speakingId === m.id ? stopAudio() : play(m.id))}
                      >
                        {loadingAudio === m.id ? (
                          <span className="spinner !size-3.5" />
                        ) : speakingId === m.id ? (
                          <CircleStop size={15} />
                        ) : (
                          <Volume2 size={15} />
                        )}
                      </button>
                      <button
                        aria-label={tr("Add to notes", "إضافة إلى الملاحظات")}
                        onClick={() => {
                          setNotes((n) => `${n.trimEnd()}\n• ${m.content}\n`);
                          toast.success(tr("Added to your notes.", "أُضيفت إلى ملاحظاتك."));
                        }}
                      >
                        <Pin size={15} />
                      </button>
                    </span>
                  )}
                </div>
                {m.content}
              </div>
            ))}
            {pending && <div className="message user opacity-80">{pending}</div>}
            {busy && (
              <div
                className="message"
                role="status"
                aria-label={tr("The patient is answering", "المريض يجيب")}
              >
                <span className="typing-dots flex gap-1 py-1.5">
                  <span />
                  <span />
                  <span />
                </span>
              </div>
            )}
            <div ref={endRef} />
          </div>
          {aiError && (
            <div className="info-banner !m-3 !mb-0" role="alert">
              {aiError}
              <button
                type="button"
                className="outlined-button !mt-2"
                disabled={!live || busy || !question.trim()}
                onClick={() => submit()}
              >
                {tr("Retry patient reply", "إعادة محاولة رد المريض")}
              </button>
            </div>
          )}
          {!live && (
            <div className="info-banner !m-3 !mb-0">
              {tr(
                "This case has changed or is no longer published. Your saved work is kept, but this interview cannot continue.",
                "تغيّرت هذه الحالة أو لم تعد منشورة. عملك محفوظ، لكن لا يمكن متابعة هذه المقابلة.",
              )}
            </div>
          )}
          <form className="chat-input" onSubmit={submit}>
            <button
              type="button"
              className={voice === "recording" ? "danger-button" : "outlined-button"}
              disabled={!live || busy || voice === "transcribing"}
              onClick={voice === "recording" ? stopRecording : startRecording}
              aria-label={
                voice === "recording"
                  ? tr("Stop recording", "إيقاف التسجيل")
                  : tr("Speak your question", "اطرح سؤالك بصوتك")
              }
            >
              {voice === "transcribing" ? (
                <span className="spinner" />
              ) : voice === "recording" ? (
                <CircleStop size={18} />
              ) : (
                <Mic size={18} />
              )}
            </button>
            <textarea
              aria-label={tr("Your question to the patient", "سؤالك للمريض")}
              dir={ar ? "rtl" : "ltr"}
              placeholder={
                voice === "recording"
                  ? tr("Listening… press stop when you finish.", "أستمع… اضغط إيقاف عند الانتهاء.")
                  : voice === "transcribing"
                    ? tr("Writing down what you said…", "جارٍ كتابة ما قلته…")
                    : mailView
                      ? tr("Write a message to the patient…", "اكتب رسالة للمريض…")
                      : tr("Ask the patient a question…", "اسأل المريض…")
              }
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={onKey}
              maxLength={1500}
              disabled={!live || busy}
            />
            <button
              className="primary-button"
              aria-label={tr("Send", "إرسال")}
              disabled={!live || busy || !question.trim()}
            >
              <Send size={17} className="flip-rtl" />
            </button>
          </form>
          <p className="chat-caption !text-xs">
            {tr(
              "Simulated patient for education. Never enter real patient information.",
              "مريض افتراضي لأغراض التعليم. لا تُدخل معلومات مرضى حقيقيين.",
            )}
          </p>
        </section>
      </div>

      {/* Workspace */}
      <aside className="grid min-w-0 content-start gap-5">
        {view.mode === "Guided" && view.guide && (
          <div className={`lg:block ${pane === "chat" ? "block" : "hidden"}`}>
            <GuidePanel view={view} onChange={refresh} />
          </div>
        )}
        <section className={`card lg:block ${pane === "exams" ? "block" : "hidden"}`}>
          <h2 className="card-title flex items-center gap-2">
            <ScanLine size={17} className="text-primary" />
            {tr("Examinations", "الفحوص")}
          </h2>
          <p className="muted mt-1 text-xs">
            {tr(
              "Request only what this patient needs. Each request is recorded.",
              "اطلب فقط ما يحتاجه هذا المريض. كل طلب يُسجَّل.",
            )}
          </p>
          <div className="mt-3 grid">
            {view.examCatalog.map((e) => {
              const action = view.actions.find((a) => a.examination === e.id);
              const instructions = view.examInstructions[e.id];
              return (
                <div key={e.id} className="border-b border-border py-2.5 last:border-0">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                    <span className="text-sm">{uiLang === "ar" ? e.ar : e.en}</span>
                    {action ? (
                      <span className={`status-badge ${action.available ? "approved" : "neutral"}`}>
                        {action.available ? tr("Done", "تم") : tr("Not available", "غير متاح")}
                      </span>
                    ) : (
                      <button
                        className="text-button"
                        disabled={!live || exam.isPending}
                        onClick={() => exam.mutate({ data: { id, examination: e.id } })}
                      >
                        {exam.isPending && exam.variables?.data.examination === e.id
                          ? tr("Performing…", "جارٍ الإجراء…")
                          : tr("Request", "طلب")}
                      </button>
                    )}
                  </div>
                  {action?.available && (
                    <div className="exam-result !mt-2 !text-sm">
                      {instructions && <p className="muted mb-2 text-xs">{instructions}</p>}
                      {(ar && action.result_ar) || action.result}
                      {e.id === "radiograph" && !action.image && (
                        <p className="muted mt-2 text-xs">
                          {tr(
                            "Written report only. No diagnostic image was supplied.",
                            "تقرير نصي فقط. لم تُرفق صورة تشخيصية.",
                          )}
                        </p>
                      )}
                      {action.image && (
                        <figure className="mt-3">
                          <img
                            src={action.image}
                            alt={e.en}
                            loading="lazy"
                            className="w-full rounded-md border border-border"
                          />
                          <figcaption className="muted mt-1 text-xs">
                            {tr(
                              "Doctor-provided image for this approved examination.",
                              "صورة قدّمها الطبيب لهذا الفحص المعتمد.",
                            )}
                          </figcaption>
                        </figure>
                      )}
                      <ExamNote
                        initial={action.note}
                        saving={noteMutation.isPending}
                        onSave={(note) =>
                          noteMutation.mutate({ data: { id, actionId: action.id, note } })
                        }
                      />
                    </div>
                  )}
                  {action && !action.available && (
                    <p className="muted mt-1 text-xs">
                      {tr(
                        "This examination cannot be performed in this simulation.",
                        "لا يمكن إجراء هذا الفحص في هذه المحاكاة.",
                      )}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
        <section className={`card lg:block ${pane === "notes" ? "block" : "hidden"}`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="card-title flex items-center gap-2">
              <NotebookPen size={17} className="text-primary" />
              {tr("Clinical notes", "الملاحظات السريرية")}
            </h2>
            <span className="muted text-xs" role="status">
              {noteState === "saved"
                ? tr("Saved", "محفوظة")
                : noteState === "error"
                  ? tr("Not saved", "لم تُحفظ")
                  : tr("Saving…", "جارٍ الحفظ…")}
            </span>
          </div>
          <div className="field mt-3">
            <label htmlFor="notes" className="sr-only">
              {tr("Clinical notes", "الملاحظات السريرية")}
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={20000}
              style={{ minHeight: 260 }}
              dir="auto"
            />
          </div>
          <p className="muted mt-2 text-xs">
            {tr(
              "Private to you. Use the pin on a patient reply to copy it here.",
              "خاصة بك. استخدم الدبّوس على ردّ المريض لنسخه هنا.",
            )}
          </p>
        </section>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button className="primary-button w-full" disabled={busy || end.isPending}>
              <ClipboardCheck size={17} />
              {tr("Finish interview and examination", "إنهاء المقابلة والفحص")}
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{tr("Finish the interview?", "إنهاء المقابلة؟")}</AlertDialogTitle>
              <AlertDialogDescription>
                {tr(
                  `You asked ${asked} questions and requested ${requested} examinations. After this you cannot ask the patient anything else or request more examinations in this attempt.`,
                  `طرحت ${asked} سؤالًا وطلبت ${requested} فحوص. بعد ذلك لا يمكنك سؤال المريض أو طلب فحوص أخرى في هذه المحاولة.`,
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{tr("Keep interviewing", "متابعة المقابلة")}</AlertDialogCancel>
              <AlertDialogAction onClick={() => end.mutate({ data: { id } })}>
                {tr("Proceed to clinical reasoning", "الانتقال إلى التفكير السريري")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </aside>
    </div>
  );
}

function ExamClock({ deadline, onExpire }: { deadline: string; onExpire: () => void }) {
  const { tr } = useI18n();
  const [left, setLeft] = useState<number | null>(null);
  const fired = useRef(false);
  const expire = useRef(onExpire);
  expire.current = onExpire;
  useEffect(() => {
    const tick = () => {
      const seconds = Math.max(0, Math.round((new Date(deadline).getTime() - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0 && !fired.current) {
        fired.current = true;
        toast.message(
          tr(
            "Exam time for the interview is over. Continue to your written answer.",
            "انتهى وقت المقابلة في الامتحان. تابع إلى إجابتك المكتوبة.",
          ),
        );
        expire.current();
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [deadline, tr]);
  if (left == null) return null;
  return (
    <span
      className={`status-badge ${left < 120 ? "danger" : "pending"}`}
      role="timer"
      aria-label={tr("Time left", "الوقت المتبقي")}
    >
      <Timer size={12} />
      <span dir="ltr">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </span>
    </span>
  );
}

function GuidePanel({ view, onChange }: { view: EncounterView; onChange: () => Promise<void> }) {
  const { tr, lang } = useI18n();
  const [question, setQuestion] = useState("");
  const [error, setError] = useState("");
  const fn = useServerFn(requestHint);
  const hint = useMutation({
    mutationFn: fn,
    onMutate: () => setError(""),
    onSuccess: async (r) => {
      if (!r.ok) setError(r.error);
      else setQuestion("");
      await onChange();
    },
    onError: (e) => setError(e.message),
  });
  const left = view.maxHints - view.hints.length;
  return (
    <section className="card">
      <h2 className="card-title flex items-center gap-2">
        <Lightbulb size={17} className="text-primary" />
        {tr("Denti · Teaching guidance", "دينتي · إرشاد تعليمي")}
      </h2>
      <p className="muted mt-1 text-xs">
        {tr(
          "Denti is your tutor, not the patient. Guidance stays outside the patient conversation and simulated inbox; it never gives the hidden diagnosis or results.",
          "دينتي معلّمك وليس المريض. يبقى الإرشاد خارج محادثة المريض والبريد الافتراضي؛ ولا يكشف التشخيص أو النتائج المخفية.",
        )}
      </p>
      <h3 className="mt-4 text-[13px] font-semibold">
        {tr("History explored so far", "ما غطّيته من القصة المرضية")}
      </h3>
      <ul className="mt-2 grid gap-1.5 text-sm">
        {(view.guide ?? []).map((g) => {
          const name = AREA[g.area as keyof typeof AREA];
          return (
            <li key={g.area} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <span className="truncate">
                {name ? (lang === "ar" ? name.ar : name.en) : g.area}
              </span>
              <span
                className={`status-badge ${g.covered === g.total ? "approved" : g.covered ? "pending" : "neutral"}`}
              >
                {g.covered} / {g.total}
              </span>
            </li>
          );
        })}
      </ul>
      {view.hints.length > 0 && (
        <ul className="mt-4 grid gap-2" aria-live="polite">
          {view.hints.map((h) => (
            <li key={h.id} className="rounded-lg bg-accent p-3 text-sm" dir="auto">
              {h.question && <span className="muted mb-1 block text-xs">{h.question}</span>}
              {h.text}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <div className="info-banner !mb-0 !mt-3" role="alert">
          {error}
        </div>
      )}
      <form
        className="mt-4 grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (view.available && left > 0)
            hint.mutate({ data: { id: view.encounter.id, question: question.trim() } });
        }}
      >
        <input
          className="select-input"
          aria-label={tr("Question for your guide (optional)", "سؤال لمرشدك (اختياري)")}
          placeholder={tr("Ask your guide something (optional)", "اسأل مرشدك (اختياري)")}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={600}
          dir="auto"
        />
        <button
          className="outlined-button !mt-0 justify-center"
          disabled={hint.isPending || !view.available || left <= 0}
        >
          <Lightbulb size={15} />
          {hint.isPending
            ? tr("Thinking…", "يفكّر…")
            : question.trim()
              ? tr("Ask the guide", "اسأل المرشد")
              : tr("What should I do next?", "ما خطوتي التالية؟")}
        </button>
        <span className="muted text-xs">
          {tr(
            `${left} of ${view.maxHints} hints left. Hints are shown in your report.`,
            `بقي ${left} من ${view.maxHints} تلميحًا. يظهر عدد التلميحات في تقريرك.`,
          )}
        </span>
      </form>
    </section>
  );
}

function ExamNote({
  initial,
  onSave,
  saving,
}: {
  initial: string;
  onSave: (note: string) => void;
  saving: boolean;
}) {
  const { tr } = useI18n();
  const [note, setNote] = useState(initial);
  return (
    <div className="mt-3 flex gap-2">
      <input
        aria-label={tr("Your note on this finding", "ملاحظتك على هذه النتيجة")}
        className="select-input !py-1.5 !text-xs"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={tr("Your note on this finding", "ملاحظتك على هذه النتيجة")}
        maxLength={2000}
        dir="auto"
      />
      <button
        className="text-button"
        disabled={saving || note === initial}
        onClick={() => onSave(note)}
      >
        {tr("Save", "حفظ")}
      </button>
    </div>
  );
}
