import { createFileRoute } from "@tanstack/react-router";
import { PageHeading } from "@/components/clinical-shell";
import { RolePage, privateHead } from "@/components/role-ui";
import { useI18n } from "@/lib/i18n";
import { CaseQueue } from "@/components/case-queue";

export const Route = createFileRoute("/doctor/reviews")({
  component: Page,
  head: privateHead(
    "Pending reviews",
    "Cases waiting for a doctor to review, approve or publish. Nothing reaches a student before that.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Pending reviews", "مراجعات معلّقة")} need="doctor">
      <PageHeading
        eyebrow={tr("CLINICAL QUALITY", "الجودة السريرية")}
        title={tr("Pending reviews", "مراجعات معلّقة")}
        description={tr(
          "Cases waiting for a doctor to review, approve or publish. Nothing reaches a student before that.",
          "حالات بانتظار مراجعة الطبيب أو اعتماده أو نشره. لا يصل شيء إلى الطالب قبل ذلك.",
        )}
      />
      <CaseQueue />
    </RolePage>
  );
}
