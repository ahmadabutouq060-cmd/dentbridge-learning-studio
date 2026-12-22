import { createFileRoute } from "@tanstack/react-router";
import { PageHeading } from "@/components/clinical-shell";
import { RolePage, privateHead } from "@/components/role-ui";
import { useI18n } from "@/lib/i18n";
import { WorkBoard } from "@/components/work-board";

export const Route = createFileRoute("/doctor/challenges")({
  component: Page,
  head: privateHead(
    "Challenges",
    "A challenge is an optional, harder task for a group or a student.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Challenges", "التحدّيات")} need="doctor">
      <PageHeading
        eyebrow={tr("CLINICAL CHALLENGES", "التحدّيات السريرية")}
        title={tr("Challenges", "التحدّيات")}
        description={tr(
          "A challenge is an optional, harder task for a group or a student.",
          "التحدّي مهمة اختيارية أصعب لمجموعة أو لطالب.",
        )}
      />
      <WorkBoard kind="challenge" />
    </RolePage>
  );
}
