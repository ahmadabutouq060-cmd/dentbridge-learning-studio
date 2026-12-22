import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { AccountGate, ClinicalShell } from "@/components/clinical-shell";
import { InterviewRoom } from "@/components/encounter/interview";
import { ReasoningForm } from "@/components/encounter/reasoning";
import { ReportView } from "@/components/encounter/report";
import { Transcript } from "@/components/encounter/shared";
import { useClinicalAuth } from "@/hooks/use-clinical-auth";
import { meta } from "@/lib/clinical";
import { getEncounter } from "@/lib/dentbridge.functions";
import { useI18n, useLabel } from "@/lib/i18n";

export const Route = createFileRoute("/encounters/$id")({
  component: Page,
  head: () => ({
    meta: [
      ...meta(
        "Clinical encounter",
        "Interview a virtual dental patient, request examinations, submit your diagnosis and review your assessment.",
      ).meta,
      { name: "robots", content: "noindex" },
    ],
  }),
});

function Page() {
  const { tr } = useI18n();
  const { id } = Route.useParams();
  return (
    <ClinicalShell title={tr("Clinical encounter", "المقابلة السريرية")}>
      <AccountGate>
        <Encounter id={id} />
      </AccountGate>
    </ClinicalShell>
  );
}

function Encounter({ id }: { id: string }) {
  const { tr, lang } = useI18n();
  const label = useLabel();
  const { account } = useClinicalAuth();
  const load = useServerFn(getEncounter);
  const encounterQuery = useSuspenseQuery({
    queryKey: ["encounter", id],
    queryFn: () => load({ data: { id } }),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const view = encounterQuery.data;
  const owner = view.viewer === "owner";
  const status = view.encounter.status;
  const steps = [
    tr("Interview and examination", "المقابلة والفحص"),
    tr("Clinical reasoning", "التفكير السريري"),
    tr("Assessment report", "تقرير التقييم"),
  ];
  const step = status === "Active" ? 0 : status === "Reasoning" ? 1 : 2;
  return (
    <>
      {encounterQuery.isRefetchError && (
        <div className="info-banner" role="alert">
          {tr(
            "Could not refresh this attempt. Saved work is still shown.",
            "تعذّر تحديث المحاولة. لا يزال العمل المحفوظ ظاهرًا.",
          )}{" "}
          <button
            className="outlined-button !mt-0"
            disabled={encounterQuery.isFetching}
            onClick={() => void encounterQuery.refetch()}
          >
            {tr("Retry refresh", "إعادة التحديث")}
          </button>
        </div>
      )}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={owner ? (view.encounter.is_preview ? "/review" : "/history") : "/review"}
          className="text-button"
        >
          <ArrowLeft size={15} className="flip-rtl" />
          {owner
            ? view.encounter.is_preview
              ? tr("Doctor workspace", "مساحة الطبيب")
              : tr("My attempts", "محاولاتي")
            : tr("Doctor workspace", "مساحة الطبيب")}
        </Link>
        <ol
          className="flex flex-wrap items-center gap-2 text-xs"
          aria-label={tr("Encounter progress", "تقدّم المقابلة")}
        >
          {steps.map((s, i) => (
            <li
              key={s}
              className={`status-badge ${i === step ? "approved" : "neutral"}`}
              aria-current={i === step ? "step" : undefined}
            >
              {i + 1}. {s}
            </li>
          ))}
        </ol>
      </div>
      <h1 className="sr-only">
        {(lang === "ar" && view.clinicalCase.title_ar) || view.clinicalCase.title}
      </h1>
      {view.encounter.is_preview && (
        <div className="info-banner !mt-0">
          {tr(
            "Doctor test run. This attempt is not shown to students or counted in student results.",
            "تجربة للطبيب. لا تظهر هذه المحاولة للطلاب ولا تُحتسب في نتائجهم.",
          )}
        </div>
      )}
      {status === "Completed" ? (
        <ReportView
          key={id}
          view={view}
          canReview={Boolean(account?.isDoctor) && (!owner || view.encounter.is_preview)}
        />
      ) : !owner ? (
        <div className="card">
          <h2 className="card-title">
            {view.student?.name} · {label(status)}
          </h2>
          <p className="muted mb-4 mt-1 text-sm">
            {tr("This attempt is still in progress.", "هذه المحاولة ما زالت جارية.")}
          </p>
          <Transcript view={view} />
        </div>
      ) : status === "Active" ? (
        <InterviewRoom key={id} view={view} />
      ) : (
        <ReasoningForm key={id} view={view} />
      )}
    </>
  );
}
