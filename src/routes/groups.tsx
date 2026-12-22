import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { EmptyState, PageHeading } from "@/components/clinical-shell";
import { RolePage, Section, privateHead, useDates } from "@/components/role-ui";
import { getMyLearning } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/groups")({
  component: Page,
  head: privateHead(
    "My groups",
    "Your clinical groups, assignments, challenges and feedback from your doctors.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("My groups", "مجموعاتي")}>
      <PageHeading
        eyebrow={tr("GROUPS AND ASSIGNMENTS", "المجموعات والواجبات")}
        title={tr("My groups", "مجموعاتي")}
        description={tr(
          "Your clinical groups, the work your doctors set and their feedback.",
          "مجموعاتك السريرية والعمل الذي يحدّده أطباؤك وملاحظاتهم.",
        )}
      />
      <Learning />
    </RolePage>
  );
}

function Learning() {
  const { tr, lang } = useI18n();
  const { date, dateTime } = useDates();
  const load = useServerFn(getMyLearning);
  const { data } = useSuspenseQuery({ queryKey: ["learning"], queryFn: () => load() });
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section
        title={tr("My clinical groups", "مجموعاتي السريرية")}
        description={
          data.doctors.length
            ? tr(`Your doctors: ${data.doctors.join(" · ")}`, `أطباؤك: ${data.doctors.join(" · ")}`)
            : undefined
        }
      >
        {data.groups.length ? (
          <ul className="grid gap-3 text-sm">
            {data.groups.map((g) => (
              <li key={g.id}>
                <strong className="block">{g.name}</strong>
                <span className="muted text-xs">
                  {[g.description, g.doctors.join(" · ")].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted text-sm">
            {tr("You are not in a clinical group yet.", "لست في مجموعة سريرية بعد.")}
          </p>
        )}
      </Section>
      <Section title={tr("Feedback from your doctors", "ملاحظات أطبائك")}>
        {data.feedback.length ? (
          <ul className="grid gap-3 text-sm">
            {data.feedback.map((f) => (
              <li key={f.id}>
                <p className="whitespace-pre-wrap">{f.body}</p>
                <span className="muted text-xs">
                  {f.doctor} · {dateTime(f.created_at)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted text-sm">{tr("No feedback yet.", "لا ملاحظات بعد.")}</p>
        )}
      </Section>
      <div className="lg:col-span-2">
        <h2 className="card-title mb-3">
          {tr("Assignments and challenges", "الواجبات والتحدّيات")}
        </h2>
        {data.work.length ? (
          <div className="grid gap-3">
            {data.work.map((w) => (
              <div
                key={w.id}
                className="card grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4"
              >
                <div className="min-w-0">
                  <strong className="block truncate">{w.title}</strong>
                  <span className="muted block text-xs">
                    {[
                      w.kind === "challenge" ? tr("Challenge", "تحدٍّ") : tr("Assignment", "واجب"),
                      w.doctor,
                      w.due_at ? tr(`Due ${date(w.due_at)}`, `التسليم ${date(w.due_at)}`) : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {w.instructions && (
                    <p className="mt-2 whitespace-pre-wrap text-sm">{w.instructions}</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  {w.caseId && (
                    <span className={`status-badge ${w.done ? "approved" : "pending"}`}>
                      {w.done ? tr("Completed", "مكتمل") : tr("To do", "للإنجاز")}
                    </span>
                  )}
                  {w.caseId && (
                    <Link to="/cases/$id" params={{ id: w.caseId }} className="text-button">
                      {(lang === "ar" && w.caseTitleAr) ||
                        w.caseTitle ||
                        tr("Open case", "فتح الحالة")}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title={tr("Nothing assigned yet", "لا شيء مُسنَد بعد")}
            description={tr(
              "Work your doctors set for you or your group appears here.",
              "يظهر هنا العمل الذي يحدّده أطباؤك لك أو لمجموعتك.",
            )}
          />
        )}
      </div>
    </div>
  );
}
