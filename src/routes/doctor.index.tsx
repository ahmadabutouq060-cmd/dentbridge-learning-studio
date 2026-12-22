import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { AssessmentList, CaseQueue, useDoctorWorkspace } from "@/components/case-queue";
import { PageHeading, Stat } from "@/components/clinical-shell";
import { RolePage, privateHead } from "@/components/role-ui";
import { useClinicalAuth } from "@/hooks/use-clinical-auth";
import { getMyStudents } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";
import { landingVisuals } from "@/lib/visuals";

export const Route = createFileRoute("/doctor/")({
  component: Page,
  head: privateHead(
    "Doctor dashboard",
    "Your students, cases awaiting review and assessments to check.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Doctor dashboard", "لوحة الطبيب")} need="doctor">
      <Home />
    </RolePage>
  );
}

function Home() {
  const { tr } = useI18n();
  const { account } = useClinicalAuth();
  const data = useDoctorWorkspace();
  const loadStudents = useServerFn(getMyStudents);
  const { data: students } = useSuspenseQuery({
    queryKey: ["doctor", "students"],
    queryFn: () => loadStudents(),
  });
  const pending = data.assessments.filter((a) => a.status !== "Doctor Reviewed").length;
  return (
    <>
      <PageHeading
        eyebrow={tr("TEACHING", "التدريس")}
        title={tr(
          `Welcome, ${account?.profile.display_name || tr("Doctor", "طبيب")}`,
          `أهلًا، ${account?.profile.display_name || "طبيب"}`,
        )}
        description={
          account?.permissions?.specialties
            ? tr(
                `Specialties: ${account.permissions.specialties}`,
                `التخصصات: ${account.permissions.specialties}`,
              )
            : tr(
                "You see only the students and groups assigned to you.",
                "ترى فقط الطلاب والمجموعات المعيَّنة لك.",
              )
        }
        action={
          <Link to="/review/$id" params={{ id: "new" }} className="primary-button">
            <Plus size={16} />
            {tr("New case", "حالة جديدة")}
          </Link>
        }
      />
      <section className="card mb-6 grid overflow-hidden p-0 md:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex flex-col justify-center p-6">
          <span className="eyebrow text-primary">
            {tr("SUPERVISED CLINICAL LEARNING", "تعلّم سريري تحت الإشراف")}
          </span>
          <h2 className="mt-2 font-heading text-xl font-semibold">
            {tr(
              "Turn each approved case into a reliable teaching encounter.",
              "حوّل كل حالة معتمدة إلى تجربة تعليمية موثوقة.",
            )}
          </h2>
          <p className="muted mt-2 max-w-xl text-sm">
            {tr(
              "Your approved facts, examinations and rubric guide every patient reply and every score, while your review keeps teaching decisions human.",
              "حقائقك وفحوصك ومعاييرك المعتمدة توجّه كل رد ودرجة، بينما تبقى قرارات التدريس بيدك.",
            )}
          </p>
        </div>
        <img
          src={landingVisuals.dentist}
          alt={tr(
            "Dentist explaining a tooth model to a patient",
            "طبيبة أسنان تشرح مجسم سن لمريض",
          )}
          loading="lazy"
          width={1440}
          height={960}
          className="h-40 w-full object-cover md:h-full"
        />
      </section>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={tr("MY STUDENTS", "طلابي")} value={students.length} />
        <Stat
          label={tr("CASES AWAITING REVIEW", "حالات بانتظار المراجعة")}
          value={data.cases.filter((c) => c.status === "Under Review").length}
        />
        <Stat
          label={tr("PUBLISHED CASES", "حالات منشورة")}
          value={data.cases.filter((c) => c.status === "Published").length}
        />
        <Stat label={tr("ASSESSMENTS TO REVIEW", "تقييمات بانتظار المراجعة")} value={pending} />
      </div>
      <h2 className="card-title mb-3 mt-8">
        {tr("Cases waiting for a decision", "حالات بانتظار قرار")}
      </h2>
      <CaseQueue />
      <h2 className="card-title mb-3 mt-8">
        {tr("Assessments to review", "تقييمات بانتظار المراجعة")}
      </h2>
      <AssessmentList onlyPending />
    </>
  );
}
