import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AccountGate, ClinicalShell, EmptyState, PageHeading } from "@/components/clinical-shell";
import { useDashboard } from "@/hooks/use-dashboard";
import { compareAttempts, meta } from "@/lib/clinical";
import { useI18n, useLabel } from "@/lib/i18n";

export const Route = createFileRoute("/history")({
  component: Page,
  head: () =>
    meta(
      "My attempts",
      "Every attempt is saved separately. Compare your first, latest and best attempts and follow your progress.",
    ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <ClinicalShell title={tr("My attempts", "محاولاتي")}>
      <PageHeading
        eyebrow={tr("ATTEMPT HISTORY", "سجل المحاولات")}
        title={tr("Every attempt, kept", "كل محاولة محفوظة")}
        description={tr(
          "Attempts are never overwritten. Compare your first, latest and best on each case.",
          "المحاولات لا تُستبدل أبدًا. قارن الأولى والأخيرة والأفضل في كل حالة.",
        )}
      />
      <AccountGate>
        <History />
      </AccountGate>
    </ClinicalShell>
  );
}

function History() {
  const { tr, lang } = useI18n();
  const label = useLabel();
  const data = useDashboard();
  if (!data.attempts.length)
    return (
      <EmptyState
        title={tr("No attempts yet", "لا توجد محاولات بعد")}
        description={tr("Start an encounter and it will be saved here.", "ابدأ مقابلة وستُحفظ هنا.")}
        action={
          <Link to="/cases" className="primary-button">
            {tr("Meet a patient", "قابل مريضًا")}
          </Link>
        }
      />
    );
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === "ar" ? "ar" : "en-GB", {
      day: "numeric",
      month: "short",
    });
  const scored = data.attempts.filter((a) => a.score != null).reverse();
  const groups = [...new Set(data.attempts.map((a) => a.case_id))].map((caseId) => {
    const list = data.attempts.filter((a) => a.case_id === caseId);
    return {
      caseId,
      title: (lang === "ar" && data.cases.find((c) => c.id === caseId)?.title_ar) || list[0]!.title,
      list,
      cmp: compareAttempts(
        list
          .filter((a) => a.score != null)
          .map((a) => ({
            id: a.id,
            attempt: a.attempt,
            score: a.score ?? 0,
            date: a.completed_at ?? a.created_at,
          })),
      ),
    };
  });
  return (
    <div className="grid gap-8">
      {scored.length > 1 && (
        <section className="card">
          <h2 className="card-title">{tr("Score over time", "الدرجة عبر الزمن")}</h2>
          <div className="mt-4 h-60" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={scored.map((a, i) => ({
                  n: i + 1,
                  score: a.score,
                  label: `${a.title} · ${date(a.completed_at ?? a.created_at)}`,
                }))}
                margin={{ top: 8, right: 12, bottom: 0, left: -18 }}
              >
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="n" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis domain={[0, 100]} tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip
                  formatter={(v) => [v, tr("Score", "الدرجة")]}
                  labelFormatter={(_, p) => String(p[0]?.payload?.label ?? "")}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="var(--primary)"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "var(--primary)" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
      {groups.map((g) => (
        <section key={g.caseId} className="card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="card-title">{g.title}</h2>
            <Link to="/cases/$id" params={{ id: g.caseId }} className="text-button">
              {tr("Case briefing", "ملخّص الحالة")}
              <ArrowRight size={15} className="flip-rtl" />
            </Link>
          </div>
          {g.cmp && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { l: tr("First attempt", "المحاولة الأولى"), v: g.cmp.first.score },
                { l: tr("Latest assessed attempt", "آخر محاولة مقيّمة"), v: g.cmp.latest.score },
                { l: tr("Best attempt", "أفضل محاولة"), v: g.cmp.best.score },
                {
                  l: tr("Change since first", "التغيّر منذ الأولى"),
                  v: `${g.cmp.improvement > 0 ? "+" : ""}${g.cmp.improvement}`,
                },
              ].map((x) => (
                <div key={x.l} className="rounded-lg bg-accent p-3">
                  <span className="eyebrow">{x.l}</span>
                  <strong className="font-heading text-2xl text-primary" dir="ltr">
                    {x.v}
                  </strong>
                </div>
              ))}
            </div>
          )}
          <ul className="mt-4 grid">
            {g.list.map((a) => (
              <li key={a.id} className="border-t border-border">
                <Link
                  to="/encounters/$id"
                  params={{ id: a.id }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 text-sm hover:text-primary"
                >
                  <span className="min-w-0 truncate">
                    {tr(`Attempt ${a.attempt}`, `المحاولة ${a.attempt}`)}{" "}
                    <span className="muted">
                      · {date(a.created_at)} · {a.language === "ar" ? "العربية" : "English"}
                    </span>
                    {g.cmp?.best.id === a.id && g.list.length > 1 && (
                      <span className="status-badge approved ms-2">{tr("Best", "الأفضل")}</span>
                    )}
                  </span>
                  <span className="flex items-center gap-3">
                    {a.review && (
                      <span
                        className={`status-badge ${a.review === "Doctor Reviewed" ? "approved" : "neutral"}`}
                      >
                        {label(a.review)}
                      </span>
                    )}
                    {a.score != null ? (
                      <strong className="font-heading text-lg">{a.score}</strong>
                    ) : (
                      <span className="status-badge pending">{label(a.status)}</span>
                    )}
                    <ArrowRight size={15} className="flip-rtl muted" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
