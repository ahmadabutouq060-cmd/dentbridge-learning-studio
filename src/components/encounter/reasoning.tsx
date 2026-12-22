import { useServerFn } from "@tanstack/react-start";
import { refreshLearning } from "@/lib/learning-cache";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ClipboardCheck, Save } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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
import {
  REQUIRED_SUBMISSION,
  type Submission,
  type SubmissionField,
  emptySubmission,
  missingSubmissionFields,
} from "@/lib/clinical";
import { saveSubmissionDraft, submitEncounter } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";
import { type EncounterView, ExamResults, Transcript } from "./shared";

export function ReasoningForm({ view }: { view: EncounterView }) {
  const { tr } = useI18n();
  const id = view.encounter.id;
  const qc = useQueryClient();
  const locked = Boolean(view.submission?.submitted_at);
  const [form, setForm] = useState<Submission>(view.submission?.data ?? emptySubmission);
  const [state, setState] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [aiError, setAiError] = useState("");
  const saved = useRef(JSON.stringify(view.submission?.data ?? emptySubmission));
  const draftFn = useServerFn(saveSubmissionDraft);
  const submitFn = useServerFn(submitEncounter);

  async function saveDraft(silent: boolean) {
    setState("saving");
    try {
      await draftFn({ data: { id, data: form } });
      saved.current = JSON.stringify(form);
      setState("saved");
      if (!silent) toast.success(tr("Draft saved.", "تم حفظ المسودة."));
    } catch (e) {
      setState("error");
      if (!silent)
        toast.error(
          e instanceof Error ? e.message : tr("Could not save the draft.", "تعذّر حفظ المسودة."),
        );
    }
  }
  const submit = useMutation({
    mutationFn: submitFn,
    onMutate: () => setAiError(""),
    onSuccess: async (r) => {
      if (!r.ok) setAiError(r.error);
      else toast.success(tr("Your assessment is ready.", "تقييمك جاهز."));
    },
    onError: (e) => setAiError(e.message),
    onSettled: async () => {
      await refreshLearning(qc, id);
    },
  });
  useEffect(() => {
    if (locked || submit.isPending || JSON.stringify(form) === saved.current) return;
    setState("dirty");
    const t = setTimeout(() => void saveDraft(true), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, locked, submit.isPending]);

  const missing = missingSubmissionFields(form);
  const fields: { key: SubmissionField; label: string; hint: string }[] = [
    {
      key: "diagnosis",
      label: tr("Primary diagnosis", "التشخيص الأساسي"),
      hint: tr(
        "Name the tooth and give both the pulpal and the apical diagnosis.",
        "حدّد السن واذكر التشخيص اللبّي والتشخيص الذروي.",
      ),
    },
    {
      key: "differentials",
      label: tr("Differential diagnoses", "التشاخيص التفريقية"),
      hint: tr(
        "List the alternatives you considered and why you ruled them out.",
        "اذكر البدائل التي فكّرت بها ولماذا استبعدتها.",
      ),
    },
    {
      key: "evidence",
      label: tr("Supporting evidence", "الأدلة الداعمة"),
      hint: tr(
        "Which answers and findings support your diagnosis?",
        "أي الإجابات والنتائج تدعم تشخيصك؟",
      ),
    },
    {
      key: "interpretation",
      label: tr("Interpretation of examination results", "تفسير نتائج الفحص"),
      hint: tr("What does each test result tell you?", "ماذا تخبرك نتيجة كل اختبار؟"),
    },
    {
      key: "radiograph",
      label: tr("Interpretation of supplied radiographic evidence", "تفسير الدليل الشعاعي المتاح"),
      hint: tr(
        "If no image was supplied, interpret the provided report only and state this limitation.",
        "إذا لم تُرفق صورة، فسّر التقرير النصي فقط واذكر هذا القيد.",
      ),
    },
    {
      key: "treatment",
      label: tr("Treatment plan", "خطة العلاج"),
      hint: tr(
        "Emergency and definitive treatment, alternatives, medication decisions.",
        "العلاج الإسعافي والنهائي، البدائل، وقرارات الأدوية.",
      ),
    },
    {
      key: "follow_up",
      label: tr("Follow-up", "المتابعة"),
      hint: tr("When will you review, and what will you check?", "متى ستراجع المريض وماذا ستفحص؟"),
    },
    {
      key: "education",
      label: tr("Patient education", "تثقيف المريض"),
      hint: tr(
        "What will you explain to the patient, in plain words?",
        "ما الذي ستشرحه للمريض بكلمات بسيطة؟",
      ),
    },
  ];
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className="card">
        <div className="info-banner !mt-0 flex items-start gap-3">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>
            {tr(
              "Your patient interview is complete. You can now proceed to clinical reasoning.",
              "اكتملت مقابلة المريض. يمكنك الآن الانتقال إلى التفكير السريري.",
            )}
          </span>
        </div>
        <h1 className="font-heading text-2xl font-bold">
          {tr("Diagnosis and treatment plan", "التشخيص وخطة العلاج")}
        </h1>
        <p className="muted mt-1 text-sm">
          {locked
            ? tr("Your submission is final and saved.", "تم حفظ إجابتك النهائية.")
            : tr(
                "Write in your own words. Your draft saves automatically. Fields marked * are required.",
                "اكتب بكلماتك. تُحفظ مسودتك تلقائيًا. الحقول المعلّمة بـ * مطلوبة.",
              )}
        </p>
        <div className="mt-6 grid gap-5">
          {fields.map((f) => (
            <div className="field" key={f.key}>
              <label htmlFor={f.key}>
                {f.label}
                {REQUIRED_SUBMISSION.includes(f.key) ? " *" : ""}
              </label>
              <textarea
                id={f.key}
                dir="auto"
                value={form[f.key]}
                disabled={locked || submit.isPending}
                maxLength={4000}
                placeholder={f.hint}
                onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.value }))}
              />
            </div>
          ))}
        </div>
        {aiError && (
          <div className="info-banner" role="alert">
            {aiError}
          </div>
        )}
        <div className="form-actions flex-wrap">
          {locked ? (
            <button
              className="primary-button"
              disabled={submit.isPending}
              onClick={() => submit.mutate({ data: { id, data: form } })}
            >
              <ClipboardCheck size={16} />
              {submit.isPending
                ? tr("Assessing your encounter…", "جارٍ تقييم مقابلتك…")
                : tr("Run the assessment", "تشغيل التقييم")}
            </button>
          ) : (
            <>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    className="primary-button"
                    disabled={submit.isPending || missing.length > 0}
                  >
                    <ClipboardCheck size={16} />
                    {submit.isPending
                      ? tr("Assessing your encounter…", "جارٍ تقييم مقابلتك…")
                      : tr("Submit for assessment", "إرسال للتقييم")}
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {tr("Submit your final answer?", "إرسال إجابتك النهائية؟")}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {tr(
                        "After submitting, this attempt is locked and cannot be edited. You can always start a new attempt.",
                        "بعد الإرسال تُقفل هذه المحاولة ولا يمكن تعديلها. يمكنك دائمًا بدء محاولة جديدة.",
                      )}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{tr("Keep editing", "متابعة التعديل")}</AlertDialogCancel>
                    <AlertDialogAction onClick={() => submit.mutate({ data: { id, data: form } })}>
                      {tr("Submit", "إرسال")}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <button
                className="outlined-button"
                disabled={state === "saving" || submit.isPending}
                onClick={() => saveDraft(false)}
              >
                <Save size={15} />
                {tr("Save draft", "حفظ المسودة")}
              </button>
              <span className="muted text-xs" role="status">
                {missing.length
                  ? tr("Complete the required fields to submit.", "أكمل الحقول المطلوبة للإرسال.")
                  : state === "saved"
                    ? tr("Draft saved", "المسودة محفوظة")
                    : state === "error"
                      ? tr("Draft not saved", "لم تُحفظ المسودة")
                      : tr("Saving…", "جارٍ الحفظ…")}
              </span>
            </>
          )}
        </div>
        {submit.isPending && (
          <p className="muted mt-3 text-sm">
            {tr(
              "This usually takes under a minute. Please keep this page open.",
              "يستغرق ذلك عادةً أقل من دقيقة. يرجى إبقاء الصفحة مفتوحة.",
            )}
          </p>
        )}
      </section>
      <aside className="card self-start">
        <h2 className="card-title">{tr("What you collected", "ما جمعتَه")}</h2>
        <Accordion type="multiple" defaultValue={["exams"]} className="mt-2">
          <AccordionItem value="exams">
            <AccordionTrigger>{tr("Examination results", "نتائج الفحوص")}</AccordionTrigger>
            <AccordionContent>
              <ExamResults view={view} />
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="notes">
            <AccordionTrigger>{tr("Your notes", "ملاحظاتك")}</AccordionTrigger>
            <AccordionContent>
              <p className="whitespace-pre-wrap text-sm" dir="auto">
                {view.encounter.notes || tr("No notes were written.", "لم تُكتب ملاحظات.")}
              </p>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="chat">
            <AccordionTrigger>{tr("Conversation", "المحادثة")}</AccordionTrigger>
            <AccordionContent>
              <div className="max-h-[480px] overflow-auto pe-1">
                <Transcript view={view} />
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </aside>
    </div>
  );
}
