import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { refreshLearning } from "@/lib/learning-cache";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Check, CircleDashed, Minus, RotateCcw, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CLINICAL_RATINGS,
  FACT_CATEGORIES,
  type ReportCategory,
  type SubmissionField,
  type Teaching,
} from "@/lib/clinical";
import { adjustAssessment, rateAssessment, startEncounter } from "@/lib/dentbridge.functions";
import { useI18n, useLabel } from "@/lib/i18n";
import { type EncounterView, ExamResults, Transcript } from "./shared";

export const AREA: Record<(typeof FACT_CATEGORIES)[number], { en: string; ar: string }> = {
  chief_complaint: { en: "Chief complaint", ar: "الشكوى الرئيسية" },
  hpi: { en: "History of present illness", ar: "القصة المرضية الحالية" },
  pain: { en: "Pain characteristics", ar: "خصائص الألم" },
  medical: { en: "Medical history", ar: "التاريخ الطبي" },
  medications: { en: "Medications", ar: "الأدوية" },
  allergies: { en: "Allergies", ar: "الحساسية" },
  dental: { en: "Dental history", ar: "التاريخ السنّي" },
  previous_treatment: { en: "Previous treatment", ar: "علاج سابق" },
  risk_factors: { en: "Risk factors", ar: "عوامل الخطورة" },
  concerns: { en: "Patient concerns", ar: "مخاوف المريض" },
};

function ScoreRing({ value }: { value: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg
      direction="ltr"
      viewBox="0 0 120 120"
      className="size-36 shrink-0"
      role="img"
      aria-label={`${value} / 100`}
    >
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--muted)" strokeWidth="10" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${(c * Math.min(100, Math.max(0, value))) / 100} ${c}`}
        transform="rotate(-90 60 60)"
      />
      <text
        x="60"
        y="62"
        textAnchor="middle"
        className="fill-foreground font-heading"
        fontSize="30"
        fontWeight="700"
      >
        {value}
      </text>
      <text x="60" y="82" textAnchor="middle" className="fill-muted-foreground" fontSize="11">
        / 100
      </text>
    </svg>
  );
}

function List({ title, items, tone }: { title: string; items: string[]; tone?: "warn" }) {
  if (!items.length) return null;
  return (
    <div className="card">
      <h3 className={`card-title ${tone === "warn" ? "flex items-center gap-2" : ""}`}>
        {tone === "warn" && <AlertTriangle size={16} className="text-destructive" />}
        {title}
      </h3>
      <ul className="mt-3 grid list-disc gap-2 ps-5 text-sm" dir="auto">
        {items.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
    </div>
  );
}

export function ReportView({
  view,
  canReview = false,
}: {
  view: EncounterView;
  canReview?: boolean;
}) {
  const { tr, lang } = useI18n();
  const label = useLabel();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const a = view.assessment;
  const report = a?.report;
  const start = useServerFn(startEncounter);
  const retry = useMutation({
    mutationFn: start,
    onSuccess: async (r) => {
      await refreshLearning(qc);
      navigate({ to: "/encounters/$id", params: { id: r.id } });
    },
    onError: (e) => toast.error(e.message),
  });
  if (!a || !report)
    return (
      <div className="empty-state">
        <CircleDashed size={28} />
        <h3>{tr("No assessment report", "لا يوجد تقرير تقييم")}</h3>
        <p>
          {tr(
            "This attempt was assessed with an earlier report format that can no longer be displayed.",
            "قُيّمت هذه المحاولة بصيغة تقرير قديمة لم يعد عرضها ممكنًا.",
          )}
        </p>
      </div>
    );
  const date = new Date(a.created_at).toLocaleDateString(lang === "ar" ? "ar" : "en-GB", {
    dateStyle: "medium",
  });
  const submissionLabels: Record<SubmissionField, string> = {
    diagnosis: tr("Primary diagnosis", "التشخيص الأساسي"),
    differentials: tr("Differential diagnoses", "التشاخيص التفريقية"),
    evidence: tr("Supporting evidence", "الأدلة الداعمة"),
    interpretation: tr("Interpretation of results", "تفسير النتائج"),
    radiograph: tr("Radiographic interpretation", "التفسير الشعاعي"),
    treatment: tr("Treatment plan", "خطة العلاج"),
    follow_up: tr("Follow-up", "المتابعة"),
    education: tr("Patient education", "تثقيف المريض"),
  };
  return (
    <div className="grid gap-6">
      <section className="card flex flex-col gap-6 md:flex-row md:items-center">
        <ScoreRing value={a.score} />
        <div className="min-w-0 flex-1">
          <span className="eyebrow">
            {tr("ACADEMIC CASE SCORE", "الدرجة الأكاديمية للحالة")} ·{" "}
            {tr(
              `ATTEMPT ${view.encounter.attempt_number}`,
              `المحاولة ${view.encounter.attempt_number}`,
            )}{" "}
            · {date}
          </span>
          <h1 className="mt-1 font-heading text-2xl font-bold">
            {(lang === "ar" && view.clinicalCase.title_ar) || view.clinicalCase.title}
            {view.student ? ` · ${view.student.name}` : ""}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="status-badge approved">{label(report.level)}</span>
            <span className="status-badge neutral">
              {label(report.mode)}
              {report.mode === "Guided"
                ? ` · ${tr(`${report.hints} hints used`, `${report.hints} تلميحات`)}`
                : ""}
            </span>
            <span
              className={`status-badge ${a.status === "Doctor Reviewed" ? "approved" : "pending"}`}
            >
              {label(a.status)}
            </span>
            {a.score !== a.original_score && (
              <span className="status-badge neutral">
                {tr(
                  `Automatic score ${a.original_score}; adjusted by a doctor`,
                  `الدرجة الآلية ${a.original_score}؛ عدّلها الطبيب`,
                )}
              </span>
            )}
          </div>
          <p className="mt-3 text-sm" dir="auto">
            {report.summary}
          </p>
          <p className="muted mt-3 text-xs">
            {tr(
              "This score measures performance on one simulated case against its rubric. It is not a measure of real clinical competence.",
              "تقيس هذه الدرجة الأداء في حالة افتراضية واحدة وفق معاييرها، وليست مقياسًا للكفاءة السريرية الفعلية.",
            )}
          </p>
        </div>
        {view.viewer === "owner" && !view.encounter.is_preview && (
          <button
            className="primary-button shrink-0"
            disabled={retry.isPending}
            onClick={() =>
              retry.mutate({
                data: {
                  caseId: view.encounter.case_id,
                  lang: view.encounter.language === "ar" ? "ar" : "en",
                  preview: false,
                  mode: view.mode,
                },
              })
            }
          >
            <RotateCcw size={16} />
            {tr("Try this case again", "أعد محاولة هذه الحالة")}
          </button>
        )}
      </section>

      <section className="card">
        <h2 className="card-title">{tr("Clinical rating", "التقييم السريري")}</h2>
        <p className="muted mt-1 text-xs">
          {tr(
            "A doctor's separate judgement of how you would manage this in clinic. It does not change your academic score.",
            "حكم منفصل من الطبيب على طريقة تعاملك مع الحالة في العيادة. لا يغيّر درجتك الأكاديمية.",
          )}
        </p>
        {canReview ? (
          <RatingForm
            assessmentId={a.id}
            encounterId={view.encounter.id}
            rating={a.clinical_rating}
            note={a.clinical_rating_note}
          />
        ) : a.clinical_rating ? (
          <div className="mt-3">
            <span className="status-badge approved">{label(a.clinical_rating)}</span>
            {a.clinical_rating_note && (
              <p className="mt-2 text-sm" dir="auto">
                {a.clinical_rating_note}
              </p>
            )}
          </div>
        ) : (
          <p className="mt-3 text-sm">{tr("Not yet rated by a doctor.", "لم يقيّمها طبيب بعد.")}</p>
        )}
      </section>

      <section className="card">
        <h2 className="card-title">
          {tr("Score by rubric criterion", "الدرجة حسب معايير التقييم")}
        </h2>
        <Accordion type="multiple" className="mt-2">
          {report.categories.map((c) => (
            <AccordionItem key={c.key} value={c.key}>
              <AccordionTrigger className="hover:no-underline">
                <div className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 pe-3 text-start">
                  <span className="truncate font-semibold">{c.category}</span>
                  <strong>
                    {c.score} / {c.maximum}
                  </strong>
                  <div className="col-span-2 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${c.maximum ? (100 * c.score) / c.maximum : 0}%` }}
                    />
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <CategoryDetail c={c} />
                {canReview && (
                  <AdjustForm assessmentId={a.id} encounterId={view.encounter.id} category={c} />
                )}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {Object.keys(report.coverage).length > 0 && (
        <section className="card">
          <h2 className="card-title">{tr("History-taking coverage", "تغطية القصة المرضية")}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {FACT_CATEGORIES.filter((k) => (report.coverage[k]?.total ?? 0) > 0).map((k) => {
              const v = report.coverage[k]!;
              const full = v.covered === v.total;
              return (
                <div
                  key={k}
                  className={`rounded-lg border border-border p-3 ${full ? "bg-accent" : ""}`}
                >
                  <span className="muted block text-xs">
                    {lang === "ar" ? AREA[k].ar : AREA[k].en}
                  </span>
                  <strong className="text-lg">
                    {v.covered} / {v.total}
                  </strong>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <List title={tr("Strengths", "نقاط القوة")} items={report.strengths} />
        <List title={tr("Weaknesses", "نقاط الضعف")} items={report.weaknesses} />
        <List
          title={tr("Information and examinations you missed", "معلومات وفحوص فاتتك")}
          items={report.missed}
        />
        <List
          title={tr("Incorrect decisions", "قرارات غير صحيحة")}
          items={report.incorrect}
          tone="warn"
        />
        <List
          title={tr("Recommended improvements", "توصيات للتحسين")}
          items={report.recommendations}
        />
      </div>

      {report.teaching && <TeachingReport t={report.teaching} />}

      {view.adjustments.length > 0 && (
        <section className="card">
          <h2 className="card-title">{tr("Doctor adjustments", "تعديلات الطبيب")}</h2>
          <ul className="mt-3 grid gap-3 text-sm">
            {view.adjustments.map((x) => (
              <li key={x.id} className="border-t border-border pt-3 first:border-0 first:pt-0">
                <strong>{x.category}</strong>: {x.previous_score} → {x.new_score}
                <span className="muted">
                  {" "}
                  · {new Date(x.created_at).toLocaleString(lang === "ar" ? "ar" : "en-GB")}
                </span>
                <p className="muted" dir="auto">
                  {x.reason}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2 className="card-title">{tr("Attempt record", "سجل المحاولة")}</h2>
        <Accordion type="multiple" className="mt-2">
          <AccordionItem value="submission">
            <AccordionTrigger>
              {tr("Submitted diagnosis and plan", "التشخيص والخطة المُرسَلان")}
            </AccordionTrigger>
            <AccordionContent>
              <dl className="grid gap-4 text-sm">
                {(Object.keys(submissionLabels) as SubmissionField[]).map((k) => (
                  <div key={k}>
                    <dt className="font-semibold">{submissionLabels[k]}</dt>
                    <dd className="muted whitespace-pre-wrap" dir="auto">
                      {view.submission?.data[k] || "—"}
                    </dd>
                  </div>
                ))}
              </dl>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="exams">
            <AccordionTrigger>{tr("Examinations requested", "الفحوص المطلوبة")}</AccordionTrigger>
            <AccordionContent>
              <ExamResults view={view} />
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="chat">
            <AccordionTrigger>{tr("Conversation", "المحادثة")}</AccordionTrigger>
            <AccordionContent>
              <div className="max-h-[520px] overflow-auto pe-1">
                <Transcript view={view} />
              </div>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="notes">
            <AccordionTrigger>{tr("Clinical notes", "الملاحظات السريرية")}</AccordionTrigger>
            <AccordionContent>
              <p className="whitespace-pre-wrap text-sm" dir="auto">
                {view.encounter.notes || "—"}
              </p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </section>

      {view.viewer === "owner" && (
        <div className="flex flex-wrap gap-3">
          <Link to="/cases" className="outlined-button">
            {tr("Suggested next cases", "حالات مقترحة تالية")}
            <ArrowRight size={15} className="flip-rtl" />
          </Link>
          <Link to={view.encounter.is_preview ? "/review" : "/history"} className="outlined-button">
            {tr("Compare my attempts", "قارن محاولاتي")}
          </Link>
        </div>
      )}
    </div>
  );
}

function TeachingReport({ t }: { t: Teaching }) {
  const { tr } = useI18n();
  const text = (title: string, body: string) =>
    body ? (
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="muted mt-1 whitespace-pre-wrap text-sm" dir="auto">
          {body}
        </p>
      </div>
    ) : null;
  const list = (title: string, items: string[]) =>
    items.length ? (
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <ul className="muted mt-1 grid list-disc gap-1 ps-5 text-sm" dir="auto">
          {items.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <section className="card">
      <h2 className="card-title">{tr("Case teaching report", "التقرير التعليمي للحالة")}</h2>
      <p className="muted mt-1 text-xs">
        {tr(
          "The doctor-approved answer for the version of the case you practised on.",
          "الإجابة المعتمدة من الطبيب لنسخة الحالة التي تدرّبت عليها.",
        )}
      </p>
      <div className="mt-5 grid gap-5">
        {text(tr("Case summary", "ملخّص الحالة"), t.case_summary)}
        <div className="grid gap-5 rounded-lg bg-accent p-4 md:grid-cols-2">
          {t.pulpal_diagnosis || t.apical_diagnosis ? (
            <>
              {text(tr("Pulpal diagnosis", "التشخيص اللبّي"), t.pulpal_diagnosis)}
              {text(tr("Apical diagnosis", "التشخيص الذروي"), t.apical_diagnosis)}
            </>
          ) : (
            text(tr("Correct diagnosis", "التشخيص الصحيح"), t.diagnosis)
          )}
          {list(tr("Differential diagnoses", "التشاخيص التفريقية"), t.differentials)}
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {list(tr("Important positive findings", "النتائج الإيجابية المهمة"), t.positive_findings)}
          {list(tr("Important negative findings", "النتائج السلبية المهمة"), t.negative_findings)}
          {list(
            tr("History questions you missed", "أسئلة القصة المرضية التي فاتتك"),
            t.missed_history,
          )}
          {list(
            tr("Investigations you did not request", "فحوص لم تطلبها"),
            t.missing_investigations,
          )}
          {list(
            tr("Investigations that were not needed", "فحوص لم تكن ضرورية"),
            t.unnecessary_investigations,
          )}
        </div>
        {text(
          tr("Interpretation of the clinical findings", "تفسير النتائج السريرية"),
          t.interpretation,
        )}
        {t.investigation_notes.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold">
              {tr("What each investigation shows", "ما الذي يبيّنه كل فحص")}
            </h3>
            <dl className="mt-1 grid gap-2 text-sm">
              {t.investigation_notes.map((n) => (
                <div key={n.name}>
                  <dt className="font-medium">{n.name}</dt>
                  <dd className="muted" dir="auto">
                    {n.interpretation}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {text(
          tr("Interpretation of the radiograph", "تفسير الصورة الشعاعية"),
          t.radiographic_interpretation,
        )}
        {t.radiographic_interpretation && (
          <p className="muted text-xs">Educational illustration – Not for clinical diagnosis</p>
        )}
        {text(tr("Clinical reasoning", "التعليل السريري"), t.reasoning)}
        {text(
          tr("Recommended treatment plan and rationale", "خطة العلاج الموصى بها ومبرراتها"),
          t.treatment_plan,
        )}
        <div className="grid gap-5 md:grid-cols-2">
          {text(tr("Follow-up", "المتابعة"), t.follow_up)}
          {text(tr("Patient education", "تثقيف المريض"), t.patient_education)}
          {list(
            tr("Common mistakes in this kind of case", "أخطاء شائعة في مثل هذه الحالة"),
            t.common_mistakes,
          )}
          {list(tr("Learning objectives", "الأهداف التعليمية"), t.objectives)}
        </div>
        {list(tr("References and further reading", "مراجع وقراءات إضافية"), t.references)}
      </div>
    </section>
  );
}

function CategoryDetail({ c }: { c: ReportCategory }) {
  const { tr } = useI18n();
  const icon = {
    met: <Check size={15} className="text-primary" />,
    partial: <Minus size={15} className="text-[var(--amber)]" />,
    not_met: <X size={15} className="text-destructive" />,
  };
  const word = {
    met: tr("Met", "تحقّق"),
    partial: tr("Partly met", "تحقّق جزئيًا"),
    not_met: tr("Not met", "لم يتحقّق"),
  };
  return (
    <div className="grid gap-3 text-sm" dir="auto">
      {c.explanation && <p>{c.explanation}</p>}
      {c.items.length > 0 && (
        <ul className="grid gap-2">
          {c.items.map((i) => (
            <li
              key={i.id}
              className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-md border border-border p-3"
            >
              <span className="mt-0.5" title={word[i.verdict]}>
                {icon[i.verdict]}
              </span>
              <div>
                <span>{i.text}</span> <span className="muted text-xs">({word[i.verdict]})</span>
                {i.evidence && (
                  <p className="muted mt-1 text-xs">
                    {tr("Evidence:", "الدليل:")} {i.evidence}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {c.evidence.length > 0 && (
        <p>
          <strong>{tr("Evidence from your actions: ", "أدلة من أفعالك: ")}</strong>
          <span className="muted">{c.evidence.join(" · ")}</span>
        </p>
      )}
      {c.expected && (
        <p>
          <strong>{tr("Expected: ", "المتوقَّع: ")}</strong>
          <span className="muted">{c.expected}</span>
        </p>
      )}
      {c.advice && (
        <p>
          <strong>{tr("To improve: ", "للتحسين: ")}</strong>
          <span className="muted">{c.advice}</span>
        </p>
      )}
    </div>
  );
}

function AdjustForm({
  assessmentId,
  encounterId,
  category,
}: {
  assessmentId: string;
  encounterId: string;
  category: ReportCategory;
}) {
  const { tr } = useI18n();
  const qc = useQueryClient();
  const [score, setScore] = useState(String(category.score));
  const [reason, setReason] = useState("");
  const fn = useServerFn(adjustAssessment);
  const m = useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      setReason("");
      toast.success(tr("Adjustment recorded.", "تم تسجيل التعديل."));
      await qc.invalidateQueries({ queryKey: ["encounter", encounterId] });
      await refreshLearning(qc);
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form
      className="mt-4 grid gap-3 rounded-lg bg-accent p-4 sm:grid-cols-[110px_minmax(0,1fr)_auto] sm:items-end"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        m.mutate({ data: { assessmentId, key: category.key, score: Number(score), reason } });
      }}
    >
      <div className="field">
        <label htmlFor={`s-${category.key}`}>
          {tr(`New score (0–${category.maximum})`, `الدرجة الجديدة (0–${category.maximum})`)}
        </label>
        <input
          id={`s-${category.key}`}
          type="number"
          min={0}
          max={category.maximum}
          step={0.5}
          value={score}
          onChange={(e) => setScore(e.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor={`r-${category.key}`}>{tr("Reason (recorded)", "السبب (يُسجَّل)")}</label>
        <input
          id={`r-${category.key}`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          minLength={5}
          maxLength={2000}
          required
          dir="auto"
        />
      </div>
      <button className="primary-button" disabled={m.isPending || Number(score) === category.score}>
        {tr("Adjust", "تعديل")}
      </button>
    </form>
  );
}

function RatingForm({
  assessmentId,
  encounterId,
  rating,
  note,
}: {
  assessmentId: string;
  encounterId: string;
  rating: string | null;
  note: string;
}) {
  const { tr } = useI18n();
  const label = useLabel();
  const qc = useQueryClient();
  const [value, setValue] = useState(rating ?? "none");
  const [text, setText] = useState(note);
  const fn = useServerFn(rateAssessment);
  const m = useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      toast.success(tr("Review saved.", "تم حفظ المراجعة."));
      await qc.invalidateQueries({ queryKey: ["encounter", encounterId] });
      await refreshLearning(qc);
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form
      className="mt-4 grid gap-3 sm:grid-cols-[220px_minmax(0,1fr)_auto] sm:items-end"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        m.mutate({
          data: {
            assessmentId,
            rating: CLINICAL_RATINGS.find((r) => r === value) ?? null,
            note: text,
          },
        });
      }}
    >
      <div className="field">
        <label>{tr("Rating", "التقييم")}</label>
        <Select value={value} onValueChange={setValue}>
          <SelectTrigger aria-label={tr("Clinical rating", "التقييم السريري")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{tr("Not rated", "بدون تقييم")}</SelectItem>
            {CLINICAL_RATINGS.map((r) => (
              <SelectItem key={r} value={r}>
                {label(r)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="field">
        <label htmlFor="rating-note">{tr("Comment for the student", "تعليق للطالب")}</label>
        <input
          id="rating-note"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          dir="auto"
        />
      </div>
      <button className="primary-button" disabled={m.isPending}>
        {tr("Save and mark reviewed", "حفظ واعتبارها مُراجَعة")}
      </button>
    </form>
  );
}
