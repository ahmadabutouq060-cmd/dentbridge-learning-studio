import { createFileRoute } from "@tanstack/react-router";
import { PageHeading } from "@/components/clinical-shell";
import { RolePage, privateHead } from "@/components/role-ui";
import { useI18n } from "@/lib/i18n";
import { WorkBoard } from "@/components/work-board";

export const Route = createFileRoute("/doctor/assignments")({
  component: Page,
  head: privateHead(
    "Assignments",
    "Set work for a clinical group or for one student, optionally tied to a published case.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Assignments", "الواجبات")} need="doctor">
      <PageHeading
        eyebrow={tr("STUDENT WORK", "عمل الطلاب")}
        title={tr("Assignments", "الواجبات")}
        description={tr(
          "Set work for a clinical group or for one student, optionally tied to a published case.",
          "حدّد عملًا لمجموعة سريرية أو لطالب واحد، مع ربطه اختياريًا بحالة منشورة.",
        )}
      />
      <WorkBoard kind="assignment" />
    </RolePage>
  );
}
