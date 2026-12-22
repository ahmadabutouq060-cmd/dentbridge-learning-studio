import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { refreshLearning } from "@/lib/learning-cache";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Clock3, Target } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PatientAvatar } from "@/components/case-card";
import { AccountGate, ClinicalShell, EmptyState } from "@/components/clinical-shell";
import { useDashboard } from "@/hooks/use-dashboard";
import { MODES, compareAttempts, meta, type Lang, type Mode } from "@/lib/clinical";
import { startEncounter } from "@/lib/dentbridge.functions";
import { PERSONALITY_LABEL, useI18n, useLabel } from "@/lib/i18n";
import { landingVisuals, specialtyVisual } from "@/lib/visuals";

export const Route = createFileRoute("/cases/$id")({
  component: Page,
  head: () =>
    meta(
      "Case briefing",
      "Read the pre-interview briefing for this virtual patient, then enter the clinical room.",
    ),
});

function Page() {
  const { tr } = useI18n();
  const { id } = Route.useParams();
  return (
    <ClinicalShell title={tr("Case briefing", "ملخّص الحالة")}>
      <AccountGate>
        <Briefing id={id} />
      </AccountGate>
    </ClinicalShell>
  );
}

function Briefing({ id }: { id: string }) {
  const { tr, lang } = useI18n();
  const label = useLabel();
  const data = useDashboard({ live: true });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [language, setLanguage] = useState<Lang>(lang);
  const [mode, setMode] = useState<Mode>("Guided");
  const start = useServerFn(startEncounter);
  const begin = useMutation({
    mutationFn: start,
    onSuccess: async (r) => {
      await refreshLearning(qc);
      navigate({ to: "/encounters/$id", params: { id: r.id } });
    },
    onError: (e) => toast.error(e.message),
  });
  const c = data.cases.find((x) => x.id === id);
  if (!c)
    return (
      <EmptyState
        title={tr("This case is not available", "هذه الحالة غير متاحة")}
        description={tr(
          "It may have been withdrawn for review. Choose another patient from the library.",
          "ربما سُحبت للمراجعة. اختر مريضًا آخر من المكتبة.",
        )}
        action={
          <Link to="/cases" className="outlined-button">
            {tr("Back to the library", "العودة إلى المكتبة")}
          </Link>
        }
      />
    );
  const ar = lang === "ar";
  const attempts = data.attempts.filter((a) => a.case_id === id);
  const open = attempts.find((a) => a.status !== "Completed");
  const cmp = compareAttempts(
    attempts
      .filter((a) => a.score != null)
      .map((a) => ({
        id: a.id,
        attempt: a.attempt,
        score: a.score ?? 0,
        date: a.completed_at ?? a.created_at,
      })),
  );
  const p = PERSONALITY_LABEL[c.patient.personality_type];
  const modeText: Record<Mode, string> = {
    Guided: tr(
      "A clinical guide shows which parts of the history you have covered and gives hints when you ask. The patient still never teaches.",
      "مرشد سريري يبيّن لك ما غطّيته من القصة المرضية ويعطيك تلميحات عند الطلب. المريض نفسه لا يعلّم أبدًا.",
    ),
    Independent: tr(
      "You manage the patient alone, with no hints. Feedback comes after you submit.",
      "تدير المريض وحدك دون تلميحات. تصلك الملاحظات بعد الإرسال.",
    ),
    Exam: tr(
      `Exam conditions: no hints and ${c.estimated_minutes} minutes for the interview and examinations, then your written answer and a final score.`,
      `ظروف امتحان: بلا تلميحات و${c.estimated_minutes} دقيقة للمقابلة والفحوص، ثم إجابتك المكتوبة ودرجة نهائية.`,
    ),
  };
  return (
    <>
      <Link to="/cases" className="text-button mb-5 w-fit">
        <ArrowLeft size={15} className="flip-rtl" />
        {tr("Virtual patients", "المرضى الافتراضيون")}
      </Link>
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="card overflow-hidden">
          <figure className="-mx-5 -mt-5 mb-6 border-b border-border">
            <img
              src={specialtyVisual(c.specialty).src}
              alt={ar ? specialtyVisual(c.specialty).altAr : specialtyVisual(c.specialty).alt}
              width={1200}
              height={800}
              className="aspect-[16/7] w-full object-cover"
            />
            <figcaption className="muted bg-card px-5 py-2 text-xs">
              {tr(
                "Specialty educational visual — not a clinical finding or diagnostic image.",
                "صورة تعليمية للتخصص — وليست نتيجة سريرية أو صورة تشخيصية.",
              )}
            </figcaption>
          </figure>
          <span className="eyebrow">
            {label(c.specialty)} · {label(c.difficulty)}
          </span>
          <h1 className="mt-2 font-heading text-3xl font-bold">{(ar && c.title_ar) || c.title}</h1>
          <p className="muted mt-3 text-sm">{(ar && c.summary_ar) || c.summary}</p>
          <div className="mt-6 flex items-center gap-4 rounded-xl bg-accent p-4">
            <PatientAvatar src={c.patient.portrait} name={c.patient.name} size={84} />
            <div className="min-w-0">
              <strong className="font-heading text-lg">
                {(ar && c.patient.name_ar) || c.patient.name}, {c.patient.age}
              </strong>
              <span className="muted block text-xs">{p ? (ar ? p.ar : p.en) : ""}</span>
              <p className="mt-2 text-sm">
                “{(ar && c.patient.chiefComplaint_ar) || c.patient.chiefComplaint}”
              </p>
            </div>
          </div>
          <p className="muted mt-4 flex items-center gap-2 text-xs">
            <Clock3 size={14} />
            {tr(
              `Allow about ${c.estimated_minutes} minutes. This is all you know before the interview; everything else you must find out.`,
              `خصّص حوالي ${c.estimated_minutes} دقيقة. هذا كل ما تعرفه قبل المقابلة؛ وعليك اكتشاف الباقي.`,
            )}
          </p>
          <div className="mt-6 border-t border-border pt-5">
            <span className="field">
              <label htmlFor="enc-lang">{tr("Interview language", "لغة المقابلة")}</label>
            </span>
            <div className="segmented-control" role="group" id="enc-lang">
              <button
                className={language === "en" ? "selected" : ""}
                onClick={() => setLanguage("en")}
              >
                English
              </button>
              <button
                className={language === "ar" ? "selected" : ""}
                onClick={() => setLanguage("ar")}
              >
                العربية
              </button>
            </div>
            {!open && (
              <fieldset className="mt-5">
                <legend className="mb-2 text-[13px] font-semibold">
                  {tr("Learning mode", "وضع التعلّم")}
                </legend>
                <div className="grid gap-3 sm:grid-cols-3" role="radiogroup">
                  {MODES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={mode === m}
                      onClick={() => setMode(m)}
                      className={`rounded-lg border p-3 text-start ${mode === m ? "border-primary bg-accent" : "border-border"}`}
                    >
                      <strong className="block text-sm">{label(m)}</strong>
                      <span className="muted mt-1 block text-xs leading-relaxed">
                        {modeText[m]}
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {open ? (
                <Link to="/encounters/$id" params={{ id: open.id }} className="primary-button">
                  {tr(`Continue attempt ${open.attempt}`, `متابعة المحاولة ${open.attempt}`)}
                  <ArrowRight size={16} className="flip-rtl" />
                </Link>
              ) : (
                <button
                  className="primary-button"
                  disabled={begin.isPending}
                  onClick={() =>
                    begin.mutate({ data: { caseId: id, lang: language, preview: false, mode } })
                  }
                >
                  {begin.isPending
                    ? tr("Opening the clinical room…", "جارٍ فتح غرفة العيادة…")
                    : attempts.length
                      ? tr("Start a new attempt", "بدء محاولة جديدة")
                      : tr("Enter the clinical room", "ادخل غرفة العيادة")}
                  <ArrowRight size={16} className="flip-rtl" />
                </button>
              )}
              <span className="muted text-xs">
                {tr("Earlier attempts are never overwritten.", "المحاولات السابقة لا تُستبدل أبدًا.")}
              </span>
            </div>
          </div>
        </section>
        <aside className="grid content-start gap-6">
          <figure className="card overflow-hidden p-0">
            <img
              src={landingVisuals.dentist}
              alt={tr(
                "Dentist demonstrating clinical examination and patient communication",
                "طبيبة توضّح الفحص السريري والتواصل مع المريض",
              )}
              loading="lazy"
              width={1440}
              height={960}
              className="aspect-[3/2] w-full object-cover"
            />
            <figcaption className="p-4">
              <strong className="font-heading text-sm">
                {tr("Clinical examination and communication", "الفحص السريري والتواصل")}
              </strong>
              <p className="muted mt-1 text-xs">
                {tr(
                  "Educational setting. Request only the examinations defined for this approved case.",
                  "بيئة تعليمية. اطلب فقط الفحوص المحددة لهذه الحالة المعتمدة.",
                )}
              </p>
            </figcaption>
          </figure>
          <div className="card">
            <h2 className="card-title flex items-center gap-2">
              <Target size={17} className="text-primary" />
              {tr("How this works", "كيف تسير المقابلة")}
            </h2>
            <ol className="muted mt-3 grid list-decimal gap-2 ps-5 text-sm">
              <li>
                {tr("Interview the patient by text or voice.", "حاور المريض كتابةً أو بصوتك.")}
              </li>
              <li>{tr("Request the examinations you need.", "اطلب الفحوص التي تحتاجها.")}</li>
              <li>{tr("Write your diagnosis and treatment plan.", "اكتب تشخيصك وخطة العلاج.")}</li>
              <li>
                {tr(
                  "Receive your score out of 100 and a teaching report.",
                  "استلم درجتك من 100 وتقريرًا تعليميًا.",
                )}
              </li>
            </ol>
          </div>
          <div className="card">
            <h2 className="card-title">
              {tr("Your attempts on this case", "محاولاتك في هذه الحالة")}
            </h2>
            {cmp ? (
              <>
                <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                  {[
                    { l: tr("First", "الأولى"), a: cmp.first },
                    { l: tr("Latest", "الأخيرة"), a: cmp.latest },
                    { l: tr("Best", "الأفضل"), a: cmp.best },
                  ].map((x) => (
                    <Link
                      key={x.l}
                      to="/encounters/$id"
                      params={{ id: x.a.id }}
                      className="rounded-lg bg-accent p-3 hover:brightness-95"
                    >
                      <span className="eyebrow">{x.l}</span>
                      <strong className="block font-heading text-2xl text-primary">
                        {x.a.score}
                      </strong>
                      <span className="muted text-xs">#{x.a.attempt}</span>
                    </Link>
                  ))}
                </div>
                {attempts.length > 1 && (
                  <p className="mt-3 text-sm">
                    {cmp.improvement >= 0
                      ? tr(
                          `Up ${cmp.improvement} points since your first attempt.`,
                          `تحسّن ${cmp.improvement} نقطة منذ محاولتك الأولى.`,
                        )
                      : tr(
                          `Down ${Math.abs(cmp.improvement)} points since your first attempt.`,
                          `تراجع ${Math.abs(cmp.improvement)} نقطة منذ محاولتك الأولى.`,
                        )}
                  </p>
                )}
              </>
            ) : (
              <p className="muted mt-3 text-sm">
                {tr("No assessed attempt yet.", "لا توجد محاولة مُقيَّمة بعد.")}
              </p>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
