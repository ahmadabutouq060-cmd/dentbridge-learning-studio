import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeading, Stat } from "@/components/clinical-shell";
import { DataTable, RolePage, Section, privateHead } from "@/components/role-ui";
import { getAnalytics } from "@/lib/dentbridge.functions";
import { useI18n, useLabel } from "@/lib/i18n";

export const Route = createFileRoute("/admin/analytics")({
  component: Page,
  head: privateHead(
    "Analytics",
    "Scores by specialty, score distribution and case status across DENTBRIDGE.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Analytics", "التحليلات")} need="super_admin">
      <Analytics />
    </RolePage>
  );
}

function Analytics() {
  const { tr } = useI18n();
  const label = useLabel();
  const load = useServerFn(getAnalytics);
  const { data } = useSuspenseQuery({ queryKey: ["sa", "analytics"], queryFn: () => load() });
  return (
    <>
      <PageHeading
        eyebrow={tr("PLATFORM ANALYTICS", "تحليلات المنصة")}
        title={tr("Analytics", "التحليلات")}
        description={tr(
          "How students perform across the platform. Practice attempts by doctors are not counted.",
          "أداء الطلاب عبر المنصة. لا تُحتسب محاولات التجربة التي يجريها الأطباء.",
        )}
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={tr("ASSESSMENTS", "التقييمات")} value={data.assessments} />
        <Stat label={tr("REVIEWED BY A DOCTOR", "راجعها طبيب")} value={data.reviewed} />
        {data.caseStatuses.slice(0, 2).map((s) => (
          <Stat
            key={s.status}
            label={label(s.status).toUpperCase()}
            value={s.count}
            hint={tr("cases", "حالات")}
          />
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Section title={tr("Score distribution", "توزيع الدرجات")}>
          <div className="h-56" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.bands}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="band" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={28} />
                <Tooltip />
                <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
        <Section title={tr("Average score by specialty", "متوسط الدرجة حسب التخصص")}>
          {data.specialties.length ? (
            <ul className="grid gap-3 text-sm">
              {data.specialties.map((s) => (
                <li key={s.specialty}>
                  <div className="flex justify-between gap-3">
                    <span>{label(s.specialty)}</span>
                    <strong>
                      {s.average}{" "}
                      <span className="muted font-normal">
                        · {tr(`${s.attempts} attempts`, `${s.attempts} محاولات`)}
                      </span>
                    </strong>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-accent">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.min(100, s.average)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted text-sm">{tr("No assessments yet.", "لا تقييمات بعد.")}</p>
          )}
        </Section>
      </div>
      <h2 className="card-title mb-3 mt-8">{tr("By university", "حسب الجامعة")}</h2>
      <DataTable
        head={[tr("University", "الجامعة"), tr("Members", "الأعضاء"), tr("Cases", "الحالات")]}
        min={420}
      >
        {data.universities.map((u) => (
          <tr key={u.name}>
            <td className="font-semibold">{u.name}</td>
            <td>{u.members}</td>
            <td>{u.cases}</td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
