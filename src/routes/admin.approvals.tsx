import { createFileRoute } from "@tanstack/react-router";
import { PageHeading } from "@/components/clinical-shell";
import { RolePage, privateHead } from "@/components/role-ui";
import { useI18n } from "@/lib/i18n";
import { CaseQueue } from "@/components/case-queue";

export const Route = createFileRoute("/admin/approvals")({
  component: Page,
  head: privateHead(
    "Case approvals",
    "Cases from every university that are waiting for approval or publication. Each decision is recorded in the audit log.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Case approvals", "اعتماد الحالات")} need="super_admin">
      <PageHeading
        eyebrow={tr("CLINICAL QUALITY", "الجودة السريرية")}
        title={tr("Case approvals", "اعتماد الحالات")}
        description={tr(
          "Cases from every university that are waiting for approval or publication. Each decision is recorded in the audit log.",
          "حالات من كل الجامعات بانتظار الاعتماد أو النشر. يُسجَّل كل قرار في سجل التدقيق.",
        )}
      />
      <CaseQueue />
    </RolePage>
  );
}
