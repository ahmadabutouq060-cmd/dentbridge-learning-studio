import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  History,
  Pencil,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PageHeading } from "@/components/clinical-shell";
import { RolePage, privateHead, useDates } from "@/components/role-ui";
import {
  confirmHandover,
  deleteHandover,
  getHandoverHistory,
  getHandovers,
  regenerateHandover,
  summariseHandover,
} from "@/lib/dentbridge.functions";
import {
  HANDOVER_MAX,
  HANDOVER_MIN,
  HANDOVER_STATUS,
  emptyHandoverSummary,
  findIdentifiers,
  hasHandoverContent,
  isHandoverComplete,
  normalizeHandoverSummary,
  type HandoverSummary,
  type IdentifierKind,
} from "@/lib/handover";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/doctor/handover")({
  component: Page,
  head: privateHead(
    "Handover summaries",
    "Turn de-identified patient handover notes into a structured draft, then review and confirm it as a clinician.",
  ),
});

const KEY = ["doctor", "handovers"] as const;

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Handover summaries", "ملخصات التسليم")} need="doctor">
      <PageHeading
        eyebrow={tr("CLINICAL HANDOVER", "التسليم السريري")}
        title={tr("AI handover summaries", "ملخصات التسليم بالذكاء الاصطناعي")}
        description={tr(
          "Create a structured draft from de-identified notes, check every statement, edit where needed, and explicitly confirm the final handover.",
          "أنشئ مسودة منظّمة من ملاحظات خالية من هوية المريض، وراجع كل معلومة وعدّلها عند الحاجة ثم اعتمد التسليم النهائي بنفسك.",
        )}
      />
      <Composer />
      <Summaries />
    </RolePage>
  );
}

function useIdentifierNames() {
  const { tr } = useI18n();
  const names: Record<IdentifierKind, string> = {
    email: tr("an email address", "بريد إلكتروني"),
    phone: tr("a phone number", "رقم هاتف"),
    id_number: tr("a record or ID number", "رقم ملف أو هوية"),
    full_date: tr("a full date", "تاريخ كامل"),
    labelled_identity: tr("a name or labelled personal detail", "اسم أو بيان شخصي"),
  };
  return (kinds: IdentifierKind[]) => kinds.map((k) => names[k]).join(tr(", ", "، "));
}

function Composer() {
  const { tr, lang } = useI18n();
  const qc = useQueryClient();
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const describe = useIdentifierNames();
  const summarise = useServerFn(summariseHandover);
  const found = findIdentifiers(notes);
  const length = notes.trim().length;
  const m = useMutation({
    mutationFn: () => summarise({ data: { notes, lang, deidentified: true } }),
    onSuccess: async (r) => {
      if (!r.ok) return setError(r.error);
      await qc.invalidateQueries({ queryKey: KEY });
      if (r.error) {
        setError(r.error);
        toast.error(
          tr(
            "The handover was saved, but generation failed. You can retry or review it manually.",
            "حُفظ التسليم لكن التوليد فشل. يمكنك إعادة المحاولة أو مراجعته يدويًا.",
          ),
        );
        return;
      }
      setNotes("");
      setConfirmed(false);
      toast.success(
        tr(
          "AI draft ready. It is not confirmed yet.",
          "مسودة الذكاء الاصطناعي جاهزة ولم تُعتمد بعد.",
        ),
      );
    },
    onError: (e: Error) => setError(e.message),
  });
  const ready = length >= HANDOVER_MIN && confirmed && !found.length && !m.isPending;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setError("");
    m.mutate();
  };
  return (
    <form onSubmit={submit} className="card mb-8 max-w-3xl">
      <div className="info-banner !mt-0 flex items-start gap-3">
        <ShieldAlert size={18} className="mt-0.5 shrink-0" />
        <span>
          {tr(
            "Do not enter names, dates of birth, contact details, addresses or record numbers. Use terms like “adult patient” and “tooth 46”.",
            "لا تُدخل أسماء أو تواريخ ميلاد أو بيانات اتصال أو عناوين أو أرقام ملفات. استخدم عبارات مثل «مريض بالغ» و«السن 46».",
          )}
        </span>
      </div>
      <div className="field">
        <label htmlFor="handover-notes">
          {tr("De-identified handover notes", "ملاحظات التسليم (بدون هوية المريض)")}
        </label>
        <textarea
          id="handover-notes"
          rows={9}
          dir="auto"
          value={notes}
          maxLength={HANDOVER_MAX}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={tr(
            "Adult patient, extraction of tooth 46 under local anaesthetic today…",
            "مريض بالغ، خلع السن 46 تحت التخدير الموضعي اليوم…",
          )}
          aria-describedby="handover-count"
        />
        <p id="handover-count" className="muted mt-1 text-xs">
          {length} / {HANDOVER_MAX}
          {length > 0 && length < HANDOVER_MIN
            ? ` · ${tr(`Write at least ${HANDOVER_MIN} characters.`, `اكتب ${HANDOVER_MIN} حرفًا على الأقل.`)}`
            : ""}
        </p>
      </div>
      {found.length > 0 && (
        <div role="alert" className="error-message">
          {tr(
            `These notes look like they contain ${describe(found)}. Remove it before continuing.`,
            `يبدو أن الملاحظات تحتوي على ${describe(found)}. احذفه قبل المتابعة.`,
          )}
        </div>
      )}
      <label className="mt-4 flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        <span>
          {tr(
            "I confirm these notes contain nothing that identifies the patient.",
            "أؤكد أن هذه الملاحظات لا تحتوي على ما يحدد هوية المريض.",
          )}
        </span>
      </label>
      {error && (
        <div role="alert" className="error-message">
          {error}
        </div>
      )}
      <div className="form-actions">
        <button className="primary-button" disabled={!ready}>
          {m.isPending ? <span className="spinner" /> : <Sparkles size={16} />}
          {m.isPending
            ? tr("Generating draft…", "جارٍ إنشاء المسودة…")
            : tr("Create AI draft", "إنشاء مسودة بالذكاء الاصطناعي")}
        </button>
      </div>
    </form>
  );
}

function Summaries() {
  const { tr } = useI18n();
  const load = useServerFn(getHandovers);
  const q = useQuery({ queryKey: KEY, queryFn: () => load() });
  if (q.isPending)
    return (
      <div className="loading-state" role="status">
        <span className="spinner" />
        {tr("Loading your summaries…", "جارٍ تحميل ملخصاتك…")}
      </div>
    );
  if (q.error)
    return (
      <div role="alert" className="error-message max-w-3xl">
        {q.error.message}
      </div>
    );
  if (!q.data.length)
    return (
      <div className="empty-state max-w-3xl">
        <FileText size={28} />
        <h3>{tr("No summaries yet", "لا توجد ملخصات بعد")}</h3>
        <p>
          {tr(
            "Drafts you create appear here for clinician review. Only you can see them.",
            "تظهر المسودات التي تنشئها هنا لمراجعة الطبيب. لا يراها أحد غيرك.",
          )}
        </p>
      </div>
    );
  return (
    <div className="grid max-w-3xl gap-5">
      {q.data.map((row) => (
        <SummaryCard key={row.id} row={row} />
      ))}
    </div>
  );
}

type Row = Awaited<ReturnType<typeof getHandovers>>[number];

function SummaryCard({ row }: { row: Row }) {
  const { tr } = useI18n();
  const { dateTime } = useDates();
  const qc = useQueryClient();
  const confirm = useServerFn(confirmHandover);
  const remove = useServerFn(deleteHandover);
  const [editing, setEditing] = useState(false);
  const [editingSource, setEditingSource] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const done = async () => qc.invalidateQueries({ queryKey: KEY });
  const fail = (e: Error) => toast.error(e.message);
  const confirmM = useMutation({
    mutationFn: (summary: HandoverSummary) => confirm({ data: { id: row.id, summary } }),
    onSuccess: async () => {
      setEditing(false);
      await done();
      toast.success(tr("Clinician-confirmed version saved.", "حُفظت النسخة المعتمدة من الطبيب."));
    },
    onError: fail,
  });
  const removeM = useMutation({
    mutationFn: () => remove({ data: { id: row.id } }),
    onSuccess: done,
    onError: fail,
  });
  const confirmed = row.status === HANDOVER_STATUS.confirmed;
  const pending = row.status === HANDOVER_STATUS.pending;
  const failed = row.status === HANDOVER_STATUS.failed;
  const current = confirmed ? row.confirmed_summary : row.summary;
  const initial = current ?? emptyHandoverSummary();
  return (
    <article className="card" dir={row.language === "ar" ? "rtl" : "ltr"}>
      <header className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <span className="muted text-xs">{dateTime(row.created_at)}</span>
          <p className="muted mt-1 text-xs">
            {tr(`Revision ${row.revision}`, `الإصدار ${row.revision}`)}
          </p>
        </div>
        <span className={`status-badge ${confirmed ? "approved" : "pending"}`}>
          {confirmed
            ? tr("Confirmed by clinician", "معتمد من الطبيب")
            : pending
              ? tr("Pending AI generation", "بانتظار توليد الذكاء الاصطناعي")
              : failed
                ? tr(
                    "Generation failed · manual review required",
                    "فشل التوليد · يتطلب مراجعة يدوية",
                  )
                : tr("AI-generated — not yet confirmed", "مولّد بالذكاء الاصطناعي — لم يُعتمد بعد")}
        </span>
      </header>

      {confirmed && (
        <div className="info-banner !mt-0 flex items-center gap-2">
          <CheckCircle2 size={17} />
          <span>
            {tr(
              `Confirmed by you · ${dateTime(row.confirmed_at)}`,
              `اعتمدتَه · ${dateTime(row.confirmed_at)}`,
            )}
          </span>
        </div>
      )}
      {failed && (
        <div role="alert" className="error-message">
          <strong>{tr("No approved summary was created.", "لم تُنشأ نسخة معتمدة.")}</strong>
          <p className="mt-1">
            {row.generation_error ||
              tr(
                "Review the original notes manually or retry generation.",
                "راجع الملاحظات الأصلية يدويًا أو أعد محاولة التوليد.",
              )}
          </p>
        </div>
      )}
      {pending && (
        <div className="loading-state" role="status">
          <span className="spinner" />
          {tr("Waiting for the AI draft…", "بانتظار مسودة الذكاء الاصطناعي…")}
        </div>
      )}

      {!editing && current && (
        <>
          {current.missing_information.length > 0 && (
            <div className="info-banner flex items-start gap-2">
              <AlertTriangle size={17} className="mt-0.5 shrink-0" />
              <span>
                {tr(
                  "Incomplete source record — clinician review required for the missing information below.",
                  "سجل المصدر غير مكتمل — يتطلب مراجعة الطبيب للمعلومات الناقصة أدناه.",
                )}
              </span>
            </div>
          )}
          <SummaryBody summary={current} />
        </>
      )}
      {editing && (
        <SummaryEditor
          initial={initial}
          pending={confirmM.isPending}
          onCancel={() => setEditing(false)}
          onConfirm={(summary) => confirmM.mutate(summary)}
        />
      )}

      {confirmed && row.summary && !editing && (
        <details className="mt-5 text-sm">
          <summary className="cursor-pointer font-semibold">
            {tr("Original AI draft (preserved)", "مسودة الذكاء الاصطناعي الأصلية (محفوظة)")}
          </summary>
          <div className="mt-4 border-t border-border pt-4">
            <SummaryBody summary={row.summary} />
          </div>
        </details>
      )}
      {!editing && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-semibold">
            {tr("Source handover notes", "ملاحظات التسليم الأصلية")}
          </summary>
          <p className="muted mt-2 whitespace-pre-wrap" dir="auto">
            {row.notes}
          </p>
        </details>
      )}

      {editingSource && <SourceEditor row={row} onCancel={() => setEditingSource(false)} />}
      {showHistory && <RevisionHistory id={row.id} />}

      {!editing && !editingSource && (
        <div className="form-actions flex-wrap">
          {!pending && (
            <button
              type="button"
              className="primary-button"
              disabled={confirmM.isPending}
              onClick={() => setEditing(true)}
            >
              <Pencil size={16} />
              {confirmed
                ? tr("Edit confirmed summary", "تعديل الملخص المعتمد")
                : failed
                  ? tr("Review manually", "مراجعة يدوية")
                  : tr("Review & confirm", "مراجعة واعتماد")}
            </button>
          )}
          {!pending && (
            <button
              type="button"
              className="outlined-button"
              onClick={() => setEditingSource(true)}
            >
              <RefreshCw size={16} />
              {confirmed
                ? tr("Update notes & regenerate", "تحديث الملاحظات وإعادة التوليد")
                : tr("Regenerate", "إعادة التوليد")}
            </button>
          )}
          <button
            type="button"
            className="outlined-button"
            onClick={() => setShowHistory((value) => !value)}
          >
            <History size={16} />
            {tr("Revision history", "سجل الإصدارات")}
          </button>
          <button
            type="button"
            className="danger-button"
            disabled={removeM.isPending}
            onClick={() => removeM.mutate()}
          >
            <Trash2 size={16} />
            {tr("Remove from list", "إزالة من القائمة")}
          </button>
        </div>
      )}
    </article>
  );
}

type TextKey =
  "situation" | "background" | "findings" | "treatment_done" | "follow_up" | "responsible";
type ListKey =
  "outstanding_tasks" | "risks_and_alerts" | "time_sensitive_actions" | "missing_information";
const lines = (value: string) => value.split("\n").slice(0, 12);

function SummaryEditor({
  initial,
  pending,
  onCancel,
  onConfirm,
}: {
  initial: HandoverSummary;
  pending: boolean;
  onCancel: () => void;
  onConfirm: (summary: HandoverSummary) => void;
}) {
  const { tr } = useI18n();
  const editorId = useId();
  const [draft, setDraft] = useState(initial);
  const normalized = normalizeHandoverSummary(draft);
  const textFields: { key: TextKey; label: string }[] = [
    { key: "situation", label: tr("Brief handover overview", "نظرة عامة موجزة عن التسليم") },
    { key: "background", label: tr("Background", "الخلفية") },
    { key: "findings", label: tr("Findings", "الموجودات") },
    { key: "treatment_done", label: tr("Treatment carried out", "العلاج المنفَّذ") },
    { key: "follow_up", label: tr("Follow-up", "المتابعة") },
    {
      key: "responsible",
      label: tr("Responsible person or team (if documented)", "الشخص أو الفريق المسؤول (إن وُثّق)"),
    },
  ];
  const listFields: { key: ListKey; label: string }[] = [
    {
      key: "outstanding_tasks",
      label: tr("Pending actions — one per line", "الإجراءات المعلّقة — إجراء في كل سطر"),
    },
    {
      key: "risks_and_alerts",
      label: tr(
        "Key clinical risks and safety concerns — one per line",
        "المخاطر السريرية والسلامة — خطر في كل سطر",
      ),
    },
    {
      key: "time_sensitive_actions",
      label: tr(
        "Time-sensitive actions or documented deadlines — one per line",
        "الإجراءات الحساسة للوقت أو المواعيد الموثقة — إجراء في كل سطر",
      ),
    },
    {
      key: "missing_information",
      label: tr(
        "Warnings or missing information — one per line",
        "التحذيرات أو المعلومات الناقصة — معلومة في كل سطر",
      ),
    },
  ];
  return (
    <div className="form-section !mt-0">
      <div className="info-banner !mt-0">
        {tr(
          "Your edits become the clinician-approved version. The original AI draft remains unchanged in the revision history.",
          "تصبح تعديلاتك النسخة المعتمدة من الطبيب، وتبقى مسودة الذكاء الاصطناعي الأصلية دون تغيير في سجل الإصدارات.",
        )}
      </div>
      <div className="form-grid">
        {textFields.map(({ key, label }) => (
          <div className={`field ${key === "situation" ? "full" : ""}`} key={key}>
            <label htmlFor={`${editorId}-${key}`}>{label}</label>
            <textarea
              id={`${editorId}-${key}`}
              rows={3}
              value={draft[key]}
              maxLength={2000}
              onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
            />
          </div>
        ))}
        {listFields.map(({ key, label }) => (
          <div className="field full" key={key}>
            <label htmlFor={`${editorId}-${key}`}>{label}</label>
            <textarea
              id={`${editorId}-${key}`}
              rows={3}
              value={draft[key].join("\n")}
              onChange={(e) => setDraft({ ...draft, [key]: lines(e.target.value) })}
            />
          </div>
        ))}
      </div>
      <div className="form-actions">
        <button
          type="button"
          className="primary-button"
          disabled={pending || !hasHandoverContent(normalized)}
          onClick={() => onConfirm(normalized)}
        >
          <CheckCircle2 size={16} />
          {pending
            ? tr("Saving…", "جارٍ الحفظ…")
            : tr("Confirm as reviewed clinician", "اعتماد بصفتي الطبيب المراجع")}
        </button>
        <button type="button" className="outlined-button" disabled={pending} onClick={onCancel}>
          <X size={16} />
          {tr("Cancel", "إلغاء")}
        </button>
      </div>
    </div>
  );
}

function SourceEditor({ row, onCancel }: { row: Row; onCancel: () => void }) {
  const { tr, lang } = useI18n();
  const qc = useQueryClient();
  const regenerate = useServerFn(regenerateHandover);
  const [notes, setNotes] = useState(row.notes);
  const [deidentified, setDeidentified] = useState(false);
  const found = findIdentifiers(notes);
  const describe = useIdentifierNames();
  const m = useMutation({
    mutationFn: () => regenerate({ data: { id: row.id, notes, lang, deidentified: true } }),
    onSuccess: async (r) => {
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      await qc.invalidateQueries({ queryKey: KEY });
      if (r.error) toast.error(r.error);
      else
        toast.success(
          tr(
            "New AI draft saved; the previous confirmation is no longer active.",
            "حُفظت مسودة جديدة ولم يعد الاعتماد السابق فعالًا.",
          ),
        );
      onCancel();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const ready =
    notes.trim().length >= HANDOVER_MIN && deidentified && !found.length && !m.isPending;
  return (
    <div className="form-section">
      <h3>{tr("Update source notes and regenerate", "تحديث الملاحظات الأصلية وإعادة التوليد")}</h3>
      <p className="muted mb-4 text-sm">
        {tr(
          "This invalidates any previous confirmation. The new draft must be reviewed and confirmed again.",
          "يلغي هذا أي اعتماد سابق، ويجب مراجعة المسودة الجديدة واعتمادها مجددًا.",
        )}
      </p>
      <div className="field">
        <label htmlFor={`source-${row.id}`}>
          {tr("De-identified source notes", "ملاحظات المصدر الخالية من الهوية")}
        </label>
        <textarea
          id={`source-${row.id}`}
          rows={7}
          value={notes}
          maxLength={HANDOVER_MAX}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      {found.length > 0 && (
        <div role="alert" className="error-message">
          {describe(found)}
        </div>
      )}
      <label className="mt-4 flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={deidentified}
          onChange={(e) => setDeidentified(e.target.checked)}
        />
        <span>
          {tr(
            "I confirm the updated notes contain no patient identifiers.",
            "أؤكد أن الملاحظات المحدّثة لا تحتوي على بيانات تحدد هوية المريض.",
          )}
        </span>
      </label>
      <div className="form-actions">
        <button
          type="button"
          className="primary-button"
          disabled={!ready}
          onClick={() => m.mutate()}
        >
          <RefreshCw size={16} />
          {m.isPending
            ? tr("Generating…", "جارٍ التوليد…")
            : tr("Save notes & regenerate", "حفظ الملاحظات وإعادة التوليد")}
        </button>
        <button type="button" className="outlined-button" disabled={m.isPending} onClick={onCancel}>
          {tr("Cancel", "إلغاء")}
        </button>
      </div>
    </div>
  );
}

function RevisionHistory({ id }: { id: string }) {
  const { tr } = useI18n();
  const { dateTime } = useDates();
  const load = useServerFn(getHandoverHistory);
  const q = useQuery({ queryKey: [...KEY, id, "history"], queryFn: () => load({ data: { id } }) });
  const label = (kind: string) => {
    if (kind === "ai_draft") return tr("Original AI draft", "مسودة الذكاء الاصطناعي الأصلية");
    if (kind === "regeneration") return tr("Regenerated AI draft", "مسودة مولّدة مجددًا");
    if (kind === "clinician_edit")
      return tr("Clinician edit and confirmation", "تعديل واعتماد الطبيب");
    if (kind === "clinician_confirmation") return tr("Clinician confirmation", "اعتماد الطبيب");
    return tr("Generation failed", "فشل التوليد");
  };
  return (
    <div className="form-section">
      <h3>{tr("Revision history", "سجل الإصدارات")}</h3>
      {q.isPending && (
        <div className="loading-state" role="status">
          <span className="spinner" />
          {tr("Loading history…", "جارٍ تحميل السجل…")}
        </div>
      )}
      {q.error && (
        <div role="alert" className="error-message">
          {q.error.message}
        </div>
      )}
      {q.data && (
        <ol className="grid gap-3">
          {q.data.map((item) => (
            <li key={item.id} className="border-t border-border pt-3 text-sm">
              <strong>
                {tr(`Revision ${item.revision}`, `الإصدار ${item.revision}`)} · {label(item.kind)}
              </strong>
              <p className="muted mt-1 text-xs">{dateTime(item.created_at)}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function SummaryBody({ summary }: { summary: HandoverSummary }) {
  const { tr } = useI18n();
  const none = tr("Not stated in the notes", "غير مذكور في الملاحظات");
  const texts: [string, string][] = [
    [tr("Brief handover overview", "نظرة عامة موجزة عن التسليم"), summary.situation],
    [tr("Background", "الخلفية"), summary.background],
    [tr("Findings", "الموجودات"), summary.findings],
    [tr("Treatment carried out", "العلاج المنفَّذ"), summary.treatment_done],
    [tr("Follow-up", "المتابعة"), summary.follow_up],
    [tr("Responsible person or team", "الشخص أو الفريق المسؤول"), summary.responsible],
  ];
  const lists: [string, string[]][] = [
    [tr("Pending actions", "الإجراءات المعلّقة"), summary.outstanding_tasks],
    [
      tr("Key clinical risks and safety concerns", "المخاطر السريرية ومخاوف السلامة"),
      summary.risks_and_alerts,
    ],
    [
      tr("Time-sensitive actions and deadlines", "الإجراءات والمواعيد الحساسة للوقت"),
      summary.time_sensitive_actions,
    ],
    [
      tr("Warnings or missing information", "التحذيرات أو المعلومات الناقصة"),
      summary.missing_information,
    ],
  ];
  return (
    <dl className="grid gap-4 text-sm">
      {texts.map(([label, value]) => (
        <div key={label}>
          <dt className="eyebrow mb-1">{label}</dt>
          <dd className={value ? "" : "muted"}>{value || none}</dd>
        </div>
      ))}
      {lists.map(([label, items]) => (
        <div key={label}>
          <dt className="eyebrow mb-1">{label}</dt>
          <dd>
            {items.length ? (
              <ul className="list-disc ps-5">
                {items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            ) : (
              <span className="muted">{none}</span>
            )}
          </dd>
        </div>
      ))}
      {!isHandoverComplete(summary) && (
        <p className="muted text-xs">
          {tr(
            "Documented facts are shown above; missing items are listed separately and were not inferred.",
            "تظهر الحقائق الموثقة أعلاه، بينما تظهر العناصر الناقصة بصورة منفصلة ولم تُستنتج.",
          )}
        </p>
      )}
    </dl>
  );
}
