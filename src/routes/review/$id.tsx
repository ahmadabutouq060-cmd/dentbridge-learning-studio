import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { AccountGate, ClinicalShell } from "@/components/clinical-shell";
import { CaseEditor } from "@/components/doctor/case-editor";
import { meta } from "@/lib/clinical";
import { getCaseEditor } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/review/$id")({
  component: Page,
  head: () => ({
    meta: [
      ...meta(
        "Case editor",
        "Define the virtual patient, clinical facts, examination results, hidden diagnosis and assessment rubric.",
      ).meta,
      { name: "robots", content: "noindex" },
    ],
  }),
});

function Page() {
  const { tr } = useI18n();
  const { id } = Route.useParams();
  return (
    <ClinicalShell title={tr("Case editor", "محرّر الحالة")}>
      <Link to="/review" className="text-button mb-5 w-fit">
        <ArrowLeft size={15} className="flip-rtl" />
        {tr("Doctor workspace", "مساحة الطبيب")}
      </Link>
      <AccountGate need="doctor">
        {id === "new" ? <CaseEditor editor={null} /> : <Existing id={id} />}
      </AccountGate>
    </ClinicalShell>
  );
}

function Existing({ id }: { id: string }) {
  const load = useServerFn(getCaseEditor);
  const { data, dataUpdatedAt } = useSuspenseQuery({
    queryKey: ["case-editor", id],
    queryFn: () => load({ data: { id } }),
  });
  // The editor reloads after every save or decision; the open tab is kept here so the doctor stays where they were.
  const [tab, setTab] = useState<string | null>(null);
  return <CaseEditor key={`${id}-${dataUpdatedAt}`} editor={data} tab={tab} onTab={setTab} />;
}
