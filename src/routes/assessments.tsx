import { createFileRoute, Link } from "@tanstack/react-router";
import { EmptyState, PageHeading } from "@/components/clinical-shell";
import { DataTable, RolePage, privateHead, useDates } from "@/components/role-ui";
import { useDashboard } from "@/hooks/use-dashboard";
import { PASS_MARK } from "@/lib/clinical";
import { useI18n, useLabel } from "@/lib/i18n";

export const Route = createFileRoute("/assessments")({
  component: Page,
  head: privateHead("My assessments", "Your assessment reports, scores and doctor reviews."),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("My assessments", "تقييماتي")}>
      <PageHeading
        eyebrow={tr("FEEDBACK", "التغذية الراجعة")}
        title={tr("My assessments", "تقييماتي")}
        description={tr(
          "Every completed encounter has a report scored against the case rubric. Only you and your doctors can see it.",
          "لكل مقابلة مكتملة تقرير مُقيَّم وفق معايير الحالة. لا يراه إلا أنت وأطباؤك.",
        )}
      />
      <List />
    </RolePage>
  );
}

function List() {
  const { tr } = useI18n();
  const label = useLabel();
  const { date } = useDates();
  const rows = useDashboard().attempts.filter((a) => a.score != null);
  if (!rows.length)
    return (
      <EmptyState
        title={tr("No assessments yet", "لا تقييمات بعد")}
        description={tr(
          "Finish an encounter to receive your first report.",
          "أكمل مقابلة لتحصل على أول تقرير.",
        )}
      />
    );
  return (
    <DataTable
      head={[
        tr("Case", "الحالة"),
        tr("Attempt", "المحاولة"),
        tr("Date", "التاريخ"),
        tr("Score", "الدرجة"),
        tr("Doctor review", "مراجعة الطبيب"),
        "",
      ]}
      min={720}
    >
      {rows.map((a) => (
        <tr key={a.id}>
          <td className="font-semibold">{a.title}</td>
          <td>{a.attempt}</td>
          <td>{date(a.completed_at ?? a.created_at)}</td>
          <td>
            <strong className={(a.score ?? 0) >= PASS_MARK ? "text-primary" : ""}>{a.score}</strong>
          </td>
          <td>
            {a.review ? label(a.review) : "—"}
            {a.clinical_rating ? ` · ${label(a.clinical_rating)}` : ""}
          </td>
          <td className="text-end">
            <Link to="/encounters/$id" params={{ id: a.id }} className="text-button">
              {tr("Open report", "فتح التقرير")}
            </Link>
          </td>
        </tr>
      ))}
    </DataTable>
  );
}
