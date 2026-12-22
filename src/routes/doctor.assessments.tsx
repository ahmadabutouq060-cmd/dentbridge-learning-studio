import { createFileRoute } from "@tanstack/react-router";
import { PageHeading } from "@/components/clinical-shell";
import { RolePage, privateHead } from "@/components/role-ui";
import { useI18n } from "@/lib/i18n";
import { AssessmentList } from "@/components/case-queue";

export const Route = createFileRoute("/doctor/assessments")({
  component: Page,
  head: privateHead(
    "Assessments",
    "Assessment reports from the students you are authorized to see. Open one to review the score and add your clinical rating.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Assessments", "التقييمات")} need="doctor">
      <PageHeading
        eyebrow={tr("STUDENT WORK", "عمل الطلاب")}
        title={tr("Assessments", "التقييمات")}
        description={tr(
          "Assessment reports from the students you are authorized to see. Open one to review the score and add your clinical rating.",
          "تقارير تقييم الطلاب المصرَّح لك برؤيتهم. افتح تقريرًا لمراجعة الدرجة وإضافة تقييمك السريري.",
        )}
      />
      <AssessmentList />
    </RolePage>
  );
}
