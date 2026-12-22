import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { CaseCard } from "@/components/case-card";
import { EmptyState, PageHeading } from "@/components/clinical-shell";
import { RolePage, privateHead } from "@/components/role-ui";
import { useDashboard } from "@/hooks/use-dashboard";
import { useI18n, useLabel } from "@/lib/i18n";

export const Route = createFileRoute("/patient")({
  component: Page,
  head: privateHead(
    "Virtual patient",
    "Continue an interview with a virtual patient or start a new one.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Virtual patient", "المريض الافتراضي")}>
      <PageHeading
        eyebrow={tr("PRACTISE", "تدرّب")}
        title={tr("Virtual patient", "المريض الافتراضي")}
        description={tr(
          "Continue an interview you started, or meet a new patient.",
          "تابع مقابلة بدأتها أو قابل مريضًا جديدًا.",
        )}
      />
      <Patients />
    </RolePage>
  );
}

function Patients() {
  const { tr } = useI18n();
  const label = useLabel();
  const data = useDashboard({ live: true });
  const active = data.attempts.filter((a) => a.status !== "Completed");
  const next = data.adaptive.recommended
    .flatMap((r) => data.cases.filter((c) => c.id === r.id))
    .slice(0, 3);
  return (
    <>
      {active.length > 0 && (
        <div className="mb-8 grid gap-3">
          <h2 className="card-title">{tr("Interviews in progress", "مقابلات جارية")}</h2>
          {active.map((a) => (
            <Link
              key={a.id}
              to="/encounters/$id"
              params={{ id: a.id }}
              className="card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 hover:bg-accent"
            >
              <div className="min-w-0">
                <strong className="block truncate">{a.title}</strong>
                <span className="muted text-xs">
                  {tr(`Attempt ${a.attempt}`, `المحاولة ${a.attempt}`)} · {label(a.status)}
                </span>
              </div>
              <span className="text-button">
                {tr("Continue", "متابعة")}
                <ArrowRight size={15} className="flip-rtl" />
              </span>
            </Link>
          ))}
        </div>
      )}
      <h2 className="card-title mb-4">{tr("Meet a new patient", "قابل مريضًا جديدًا")}</h2>
      {(next.length ? next : data.cases.slice(0, 3)).length ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {(next.length ? next : data.cases.slice(0, 3)).map((c) => (
            <CaseCard key={c.id} clinicalCase={c} />
          ))}
        </div>
      ) : (
        <EmptyState
          title={tr("No published cases yet", "لا توجد حالات منشورة بعد")}
          description={tr(
            "Your doctors have not published a case for your university yet.",
            "لم ينشر أطباؤك حالة لجامعتك بعد.",
          )}
        />
      )}
    </>
  );
}
