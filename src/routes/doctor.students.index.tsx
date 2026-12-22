import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { EmptyState, PageHeading } from "@/components/clinical-shell";
import { DataTable, RolePage, privateHead, useDates } from "@/components/role-ui";
import { getMyStudents } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/doctor/students/")({
  component: Page,
  head: privateHead(
    "My students",
    "The students assigned to you or in your clinical groups, with their performance.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("My students", "طلابي")} need="doctor">
      <PageHeading
        eyebrow={tr("STUDENT PROGRESS", "تقدّم الطلاب")}
        title={tr("My students", "طلابي")}
        description={tr(
          "Only students assigned to you, or in a group you teach, appear here.",
          "يظهر هنا فقط الطلاب المعيَّنون لك أو في مجموعة تدرّسها.",
        )}
      />
      <Students />
    </RolePage>
  );
}

function Students() {
  const { tr } = useI18n();
  const { date } = useDates();
  const load = useServerFn(getMyStudents);
  const { data } = useSuspenseQuery({ queryKey: ["doctor", "students"], queryFn: () => load() });
  if (!data.length)
    return (
      <EmptyState
        title={tr("No students assigned yet", "لا طلاب معيَّنون بعد")}
        description={tr(
          "The Super Admin assigns students to you or adds you to a clinical group.",
          "المدير العام يعيّن لك الطلاب أو يضيفك إلى مجموعة سريرية.",
        )}
      />
    );
  return (
    <DataTable
      head={[
        tr("Student", "الطالب"),
        tr("Attempts", "المحاولات"),
        tr("Average", "المتوسط"),
        tr("Best", "الأفضل"),
        tr("Latest", "الأخيرة"),
        "",
      ]}
      min={720}
    >
      {data.map((s) => (
        <tr key={s.id}>
          <td>
            <strong className="block">{s.name}</strong>
            <span className="muted text-xs">
              {[
                s.academic_year,
                s.assigned ? tr("Assigned to you", "معيَّن لك") : tr("Through a group", "عبر مجموعة"),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </td>
          <td>{s.attempts}</td>
          <td>{s.average ?? "—"}</td>
          <td>{s.best ?? "—"}</td>
          <td>{s.latest != null ? `${s.latest} · ${date(s.latestAt)}` : "—"}</td>
          <td className="text-end">
            <Link to="/doctor/students/$id" params={{ id: s.id }} className="text-button">
              {tr("Open", "فتح")}
            </Link>
          </td>
        </tr>
      ))}
    </DataTable>
  );
}
