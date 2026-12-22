import { createFileRoute } from "@tanstack/react-router";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState, PageHeading, Stat } from "@/components/clinical-shell";
import { RolePage, Section, privateHead } from "@/components/role-ui";
import { useDashboard } from "@/hooks/use-dashboard";
import { useI18n, useLabel } from "@/lib/i18n";

export const Route = createFileRoute("/progress")({
  component: Page,
  head: privateHead("My progress", "Your score trend, skills and specialties over time."),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("My progress", "تقدّمي")}>
      <PageHeading
        eyebrow={tr("CLINICAL PROGRESS", "التقدّم السريري")}
        title={tr("My progress", "تقدّمي")}
        description={tr(
          "How your scores, skills and specialties are developing.",
          "كيف تتطوّر درجاتك ومهاراتك وتخصصاتك.",
        )}
      />
      <Progress />
    </RolePage>
  );
}

function Progress() {
  const { tr } = useI18n();
  const label = useLabel();
  const data = useDashboard();
  const scored = data.attempts.filter((a) => a.score != null).reverse();
  if (!scored.length)
    return (
      <EmptyState
        title={tr("Nothing to show yet", "لا شيء لعرضه بعد")}
        description={tr(
          "Complete an encounter and your progress appears here.",
          "أكمل مقابلة ليظهر تقدّمك هنا.",
        )}
      />
    );
  const average =
    Math.round((10 * scored.reduce((t, a) => t + (a.score ?? 0), 0)) / scored.length) / 10;
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={tr("COMPLETED", "مكتملة")} value={scored.length} />
        <Stat label={tr("AVERAGE SCORE", "متوسط الدرجات")} value={average} />
        <Stat
          label={tr("BEST SCORE", "أفضل درجة")}
          value={Math.max(...scored.map((a) => a.score ?? 0))}
        />
        <Stat
          label={tr("CURRENT LEVEL", "المستوى الحالي")}
          value={<span className="text-xl">{label(data.adaptive.target)}</span>}
        />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Section title={tr("Score over time", "الدرجة عبر الزمن")}>
          <div className="h-60" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={scored.map((a, i) => ({ n: i + 1, score: a.score }))}
                margin={{ top: 8, right: 12, bottom: 0, left: -18 }}
              >
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="n" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis domain={[0, 100]} tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip />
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
        </Section>
        <Section title={tr("Skills", "المهارات")}>
          <ul className="grid gap-3 text-sm">
            {data.skills.map((s) => (
              <li key={s.key}>
                <div className="flex justify-between gap-3">
                  <span>{s.category}</span>
                  <strong>{s.percent}%</strong>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-accent">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${s.percent}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Section>
        <Section title={tr("By specialty", "حسب التخصص")}>
          <ul className="grid gap-2 text-sm">
            {data.adaptive.specialties.map((s) => (
              <li key={s.specialty} className="flex justify-between gap-3">
                <span>{label(s.specialty)}</span>
                <strong>
                  {s.average}{" "}
                  <span className="muted font-normal">
                    · {tr(`${s.attempts} attempts`, `${s.attempts} محاولات`)}
                  </span>
                </strong>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  );
}
