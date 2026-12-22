import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { CaseCard } from "@/components/case-card";
import {
  AccountGate,
  ClinicalShell,
  EmptyState,
  PageHeading,
  Stat,
} from "@/components/clinical-shell";
import { useClinicalAuth } from "@/hooks/use-clinical-auth";
import { useDashboard } from "@/hooks/use-dashboard";
import { PASS_MARK, homeFor, meta } from "@/lib/clinical";
import { AREA } from "@/components/encounter/report";
import { useI18n, useLabel } from "@/lib/i18n";
import { landingVisuals } from "@/lib/visuals";

export const Route = createFileRoute("/dashboard")({
  component: Page,
  head: () =>
    meta(
      "Dashboard",
      "Your DENTBRIDGE dashboard: available virtual patients, active encounters, scores, strengths and recommended practice.",
    ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <ClinicalShell title={tr("Dashboard", "لوحتي")}>
      <AccountGate>
        <Dashboard />
      </AccountGate>
    </ClinicalShell>
  );
}

function Dashboard() {
  const { account } = useClinicalAuth();
  // Each role has its own home; staff are sent to theirs.
  if (account && homeFor(account.roles) !== "/dashboard")
    return <Navigate to={homeFor(account.roles)} replace />;
  return <StudentDashboard />;
}

function StudentDashboard() {
  const { tr, lang } = useI18n();
  const label = useLabel();
  const { account } = useClinicalAuth();
  const data = useDashboard();
  const completed = data.attempts.filter((a) => a.score != null);
  const active = data.attempts.filter((a) => a.status !== "Completed");
  const average = completed.length
    ? Math.round((10 * completed.reduce((t, a) => t + (a.score ?? 0), 0)) / completed.length) / 10
    : null;
  const { adaptive } = data;
  const recommended = adaptive.recommended
    .flatMap((r) => {
      const c = data.cases.find((x) => x.id === r.id);
      return c && r.reason !== "practised" ? [{ c, reason: r.reason }] : [];
    })
    .slice(0, 3);
  const reasonText = {
    revisit: tr(
      `Try again: your best score is below ${PASS_MARK}`,
      `أعد المحاولة: أفضل درجاتك أقل من ${PASS_MARK}`,
    ),
    weak_area: tr("Targets a specialty you scored low in", "يستهدف تخصصًا درجاتك فيه منخفضة"),
    next_level: tr("Matches your current level", "يناسب مستواك الحالي"),
    new: tr("New for you", "جديدة عليك"),
  };
  const trend = [...completed].reverse().map((a) => a.score ?? 0);
  const first = account?.profile.display_name.split(" ")[0];
  return (
    <>
      <PageHeading
        eyebrow={tr("LEARN · PRACTICE · DIAGNOSE · IMPROVE", "تعلّم · تدرّب · شخّص · تطوّر")}
        title={
          first
            ? tr(`Welcome back, ${first}`, `أهلًا بعودتك، ${first}`)
            : tr("Welcome to DENTBRIDGE", "أهلًا بك في DENTBRIDGE")
        }
        description={tr(
          "Your patients, your attempts and your progress.",
          "مرضاك ومحاولاتك وتقدّمك.",
        )}
        action={
          <Link to="/cases" className="primary-button">
            {tr("Meet a patient", "قابل مريضًا")}
            <ArrowRight size={16} className="flip-rtl" />
          </Link>
        }
      />
      <section className="card mb-6 grid overflow-hidden p-0 md:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex flex-col justify-center p-6">
          <span className="eyebrow text-primary">
            {tr("YOUR NEXT CLINICAL STEP", "خطوتك السريرية التالية")}
          </span>
          <h2 className="mt-2 font-heading text-xl font-semibold">
            {tr(
              "Clinical confidence grows one patient at a time.",
              "تنمو الثقة السريرية مع كل مريض.",
            )}
          </h2>
          <p className="muted mt-2 max-w-xl text-sm">
            {tr(
              "Practise a systematic history, choose only the examinations you need, then compare your reasoning with your doctor's approved rubric.",
              "تدرّب على قصة مرضية منهجية، واختر الفحوص اللازمة فقط، ثم قارن استدلالك بمعايير التقييم المعتمدة من طبيبك.",
            )}
          </p>
        </div>
        <img
          src={landingVisuals.student}
          alt={tr(
            "Dental student practising with a simulation manikin",
            "طالب طب أسنان يتدرّب باستخدام مجسم محاكاة",
          )}
          loading="lazy"
          width={1440}
          height={960}
          className="h-40 w-full object-cover md:h-full"
        />
      </section>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={tr("PUBLISHED CASES", "الحالات المنشورة")} value={data.cases.length} />
        <Stat label={tr("ACTIVE ENCOUNTERS", "مقابلات جارية")} value={active.length} />
        <Stat label={tr("COMPLETED", "مكتملة")} value={completed.length} />
        <Stat
          label={tr("AVERAGE SCORE", "متوسط الدرجات")}
          value={average ?? "—"}
          hint={
            average == null
              ? tr("Complete an encounter to see it", "أكمل مقابلة لعرضه")
              : tr("out of 100", "من 100")
          }
        />
      </div>

      {active.length > 0 && (
        <section className="mt-9">
          <h2 className="card-title mb-4">
            {tr("Continue where you left off", "تابع من حيث توقفت")}
          </h2>
          <div className="grid gap-3">
            {active.map((a) => (
              <Link
                key={a.id}
                to="/encounters/$id"
                params={{ id: a.id }}
                className="card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 hover:bg-accent"
              >
                <div className="min-w-0">
                  <strong className="block truncate">{a.title}</strong>
                  <span className="muted text-xs">
                    {tr(`Attempt ${a.attempt}`, `المحاولة ${a.attempt}`)} · {label(a.status)}
                  </span>
                </div>
                <span className="text-button">
                  {tr("Continue", "متابعة")}
                  <ArrowRight size={15} className="flip-rtl" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mt-9 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="card-title">{tr("Recommended for you", "مقترح لك")}</h2>
            <span className="status-badge approved">
              {tr(
                `Your level now: ${label(adaptive.target)}`,
                `مستواك الآن: ${label(adaptive.target)}`,
              )}
            </span>
          </div>
          <p className="muted mb-4 text-xs">
            {tr(
              "Your level moves up after an average of 80 or more on your last two cases at a level, and down below 50. Cases you scored under 70 on come back first.",
              "يرتفع مستواك بعد متوسط 80 أو أكثر في آخر حالتين بالمستوى نفسه، وينخفض إذا قلّ عن 50. الحالات التي حصلت فيها على أقل من 70 تعود أولًا.",
            )}
          </p>
          {recommended.length ? (
            <div className="grid grid-cols-1 gap-4">
              {recommended.map(({ c, reason }) => (
                <CaseCard key={c.id} clinicalCase={c} badge={reasonText[reason]} />
              ))}
            </div>
          ) : data.cases.length ? (
            <EmptyState
              title={tr("You have passed every published case", "اجتزت كل الحالات المنشورة")}
              description={tr(
                "Repeat any case from the library to improve your score, or wait for your doctors to publish more.",
                "كرّر أي حالة من المكتبة لتحسين درجتك، أو انتظر نشر حالات جديدة.",
              )}
            />
          ) : (
            <EmptyState
              title={tr("No published cases yet", "لا توجد حالات منشورة بعد")}
              description={tr(
                "Your doctors have not published a case for your university yet. Check back soon.",
                "لم ينشر أطباؤك حالة لجامعتك بعد. عُد قريبًا.",
              )}
            />
          )}
        </section>
        <section className="min-w-0">
          <h2 className="card-title mb-4">
            {tr("Strengths and areas to improve", "نقاط القوة ومجالات التحسين")}
          </h2>
          <div className="card">
            {data.skills.length ? (
              <ul className="grid gap-4">
                {data.skills.map((s) => (
                  <li key={s.key}>
                    <div className="mb-1.5 flex justify-between gap-3 text-sm">
                      <span className="truncate">{s.category}</span>
                      <strong>{s.percent}%</strong>
                    </div>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-valuenow={s.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={s.category}
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${s.percent}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted text-sm">
                {tr(
                  "After your first assessed encounter, this shows your average in each rubric area across all attempts.",
                  "بعد أول مقابلة مُقيَّمة سيظهر هنا متوسطك في كل محور من محاور التقييم عبر جميع المحاولات.",
                )}
              </p>
            )}
          </div>
          {adaptive.repeated.length > 0 && (
            <>
              <h2 className="card-title mb-4 mt-8">
                {tr("Repeated across your attempts", "يتكرّر في محاولاتك")}
              </h2>
              <ul className="card grid gap-3 text-sm">
                {adaptive.repeated.map((r) => {
                  const area = AREA[r.key as keyof typeof AREA];
                  const name =
                    r.kind === "history"
                      ? area
                        ? lang === "ar"
                          ? area.ar
                          : area.en
                        : r.label
                      : r.label;
                  return (
                    <li
                      key={`${r.kind}-${r.key}`}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
                    >
                      <span>
                        {r.kind === "history"
                          ? tr(`History incomplete: ${name}`, `قصة مرضية ناقصة: ${name}`)
                          : tr(`Low score: ${name}`, `درجة منخفضة: ${name}`)}
                      </span>
                      <span className="status-badge pending">
                        {tr(`${r.count} of ${r.of} attempts`, `${r.count} من ${r.of} محاولات`)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {trend.length > 1 && (
            <>
              <h2 className="card-title mb-4 mt-8">
                {tr("Improvement over time", "التحسّن عبر الزمن")}
              </h2>
              <div className="card">
                <svg
                  viewBox="0 0 300 80"
                  className="h-20 w-full"
                  role="img"
                  aria-label={tr(
                    `Scores from first to latest: ${trend.join(", ")}`,
                    `الدرجات من الأولى إلى الأخيرة: ${trend.join("، ")}`,
                  )}
                  preserveAspectRatio="none"
                >
                  <polyline
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    points={trend
                      .map((s, i) => `${(300 * i) / (trend.length - 1)},${76 - (72 * s) / 100}`)
                      .join(" ")}
                  />
                </svg>
                <p className="muted mt-2 text-xs">
                  {tr(
                    `First ${trend[0]} → latest ${trend[trend.length - 1]} across ${trend.length} assessed attempts.`,
                    `الأولى ${trend[0]} ← الأخيرة ${trend[trend.length - 1]} في ${trend.length} محاولات مُقيَّمة.`,
                  )}
                </p>
              </div>
            </>
          )}
          {completed.length > 0 && (
            <>
              <h2 className="card-title mb-4 mt-8">{tr("Recent results", "أحدث النتائج")}</h2>
              <div className="card grid gap-3">
                {completed.slice(0, 5).map((a) => (
                  <Link
                    key={a.id}
                    to="/encounters/$id"
                    params={{ id: a.id }}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm hover:text-primary"
                  >
                    <span className="truncate">
                      {a.title}{" "}
                      <span className="muted">
                        ·{" "}
                        {new Date(a.completed_at ?? a.created_at).toLocaleDateString(
                          lang === "ar" ? "ar" : "en-GB",
                        )}
                      </span>
                    </span>
                    <strong>{a.score}</strong>
                  </Link>
                ))}
                <Link to="/history" className="text-button mt-1">
                  {tr("All attempts", "كل المحاولات")}
                  <ArrowRight size={15} className="flip-rtl" />
                </Link>
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}
