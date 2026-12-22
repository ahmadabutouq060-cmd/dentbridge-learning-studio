import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { PatientAvatar } from "@/components/case-card";
import { EmptyState } from "@/components/clinical-shell";
import { getDoctorDashboard } from "@/lib/dentbridge.functions";
import { useI18n, useLabel } from "@/lib/i18n";

export function useDoctorWorkspace() {
  const load = useServerFn(getDoctorDashboard);
  return useSuspenseQuery({ queryKey: ["doctor", "dashboard"], queryFn: () => load() }).data;
}

/** Cases waiting for a doctor's decision. */
export function CaseQueue() {
  const { tr, lang } = useI18n();
  const label = useLabel();
  const data = useDoctorWorkspace();
  const waiting = data.cases.filter((c) => c.status === "Under Review" || c.status === "Approved");
  if (!waiting.length)
    return (
      <EmptyState
        title={tr("Nothing is waiting", "لا شيء بالانتظار")}
        description={tr(
          "Cases submitted for review, and approved cases not yet published, appear here.",
          "تظهر هنا الحالات المرسلة للمراجعة والحالات المعتمدة غير المنشورة بعد.",
        )}
      />
    );
  return (
    <div className="grid gap-3">
      {waiting.map((c) => (
        <Link
          key={c.id}
          to="/review/$id"
          params={{ id: c.id }}
          className="card case-queue-row grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 hover:bg-accent"
        >
          <PatientAvatar src={c.portrait} name={c.patientName} size={44} />
          <div className="min-w-0">
            <strong className="block truncate">{(lang === "ar" && c.title_ar) || c.title}</strong>
            <span className="muted block truncate text-xs">
              {c.patientName} · {label(c.specialty)} · {label(c.difficulty)}
              {c.ai_generated ? ` · ${tr("AI draft", "مسودة بالذكاء الاصطناعي")}` : ""}
            </span>
          </div>
          <span className="case-queue-status flex items-center gap-3">
            <span className={`status-badge ${c.status === "Approved" ? "approved" : "pending"}`}>
              {c.status === "Approved"
                ? tr("Approved · not published", "معتمدة · غير منشورة")
                : label(c.status)}
            </span>
            <ArrowRight size={15} className="flip-rtl muted" />
          </span>
        </Link>
      ))}
    </div>
  );
}

/** Student assessments the doctor may see, newest first. */
export function AssessmentList({ onlyPending = false }: { onlyPending?: boolean }) {
  const { tr, lang } = useI18n();
  const label = useLabel();
  const data = useDoctorWorkspace();
  const rows = data.assessments.filter((a) => !onlyPending || a.status !== "Doctor Reviewed");
  if (!rows.length)
    return (
      <EmptyState
        title={tr("No assessments here", "لا تقييمات هنا")}
        description={tr(
          "When your students submit an encounter, it appears here.",
          "عندما يرسل طلابك مقابلة تظهر هنا.",
        )}
      />
    );
  return (
    <div className="grid gap-3">
      {rows.map((a) => (
        <Link
          key={a.id}
          to="/encounters/$id"
          params={{ id: a.encounter_id }}
          className="card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 hover:bg-accent"
        >
          <div className="min-w-0">
            <strong className="block truncate">
              {a.student} · {a.title}
            </strong>
            <span className="muted text-xs">
              {tr(`Attempt ${a.attempt}`, `المحاولة ${a.attempt}`)} ·{" "}
              {new Date(a.created_at).toLocaleDateString(lang === "ar" ? "ar" : "en-GB", {
                dateStyle: "medium",
              })}
              {a.clinical_rating ? ` · ${label(a.clinical_rating)}` : ""}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`status-badge ${a.status === "Doctor Reviewed" ? "approved" : "pending"}`}
            >
              {label(a.status)}
            </span>
            <strong className="font-heading text-xl text-primary">{a.score}</strong>
          </div>
        </Link>
      ))}
    </div>
  );
}
