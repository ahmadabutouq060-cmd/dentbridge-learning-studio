import { createFileRoute } from "@tanstack/react-router";
import { Award, Lock } from "lucide-react";
import { PageHeading } from "@/components/clinical-shell";
import { RolePage, privateHead } from "@/components/role-ui";
import { useDashboard } from "@/hooks/use-dashboard";
import { earnedAchievements } from "@/lib/clinical";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/achievements")({
  component: Page,
  head: privateHead("Achievements", "Milestones you have reached in your clinical practice."),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Achievements", "الإنجازات")}>
      <PageHeading
        eyebrow={tr("MILESTONES", "المحطات")}
        title={tr("Achievements", "الإنجازات")}
        description={tr(
          "Earned from your own completed encounters.",
          "تُكتسب من مقابلاتك المكتملة.",
        )}
      />
      <Badges />
    </RolePage>
  );
}

function Badges() {
  const { tr } = useI18n();
  const data = useDashboard();
  const earned = earnedAchievements(
    data.attempts
      .filter((a) => a.score != null)
      .map((a) => ({ caseId: a.case_id, score: a.score ?? 0 })),
    data.adaptive.specialties.length,
  );
  const all = [
    {
      id: "first",
      t: tr("First patient", "أول مريض"),
      d: tr("Complete your first encounter.", "أكمل أول مقابلة."),
    },
    {
      id: "pass",
      t: tr("Passed a case", "اجتياز حالة"),
      d: tr("Score 70 or more on a case.", "احصل على 70 أو أكثر في حالة."),
    },
    {
      id: "excellent",
      t: tr("Excellent", "ممتاز"),
      d: tr("Score 90 or more on a case.", "احصل على 90 أو أكثر في حالة."),
    },
    {
      id: "five",
      t: tr("Five encounters", "خمس مقابلات"),
      d: tr("Complete five encounters.", "أكمل خمس مقابلات."),
    },
    {
      id: "improver",
      t: tr("Came back stronger", "عودة أقوى"),
      d: tr("Improve your score on a repeated case.", "حسّن درجتك في حالة مكرّرة."),
    },
    {
      id: "explorer",
      t: tr("Explorer", "مستكشف"),
      d: tr("Complete cases in three specialties.", "أكمل حالات في ثلاثة تخصصات."),
    },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {all.map((a) => {
        const has = earned.includes(a.id);
        return (
          <div key={a.id} className={`card flex items-center gap-4 ${has ? "" : "opacity-60"}`}>
            <span className="round-icon !m-0 shrink-0">{has ? <Award /> : <Lock />}</span>
            <div className="min-w-0">
              <strong className="block">{a.t}</strong>
              <span className="muted text-xs">{a.d}</span>
              <span className={`status-badge mt-2 w-fit ${has ? "approved" : "neutral"}`}>
                {has ? tr("Earned", "مكتسب") : tr("Not yet", "ليس بعد")}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
