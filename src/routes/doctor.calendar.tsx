import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PageHeading } from "@/components/clinical-shell";
import { RolePage, Section, privateHead, useDates } from "@/components/role-ui";
import { Calendar } from "@/components/ui/calendar";
import { getMyAssignments } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/doctor/calendar")({
  component: Page,
  head: privateHead("Calendar", "Due dates of the assignments and challenges you have set."),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Calendar", "التقويم")} need="doctor">
      <PageHeading
        eyebrow={tr("DUE DATES", "مواعيد التسليم")}
        title={tr("Calendar", "التقويم")}
        description={tr(
          "Due dates of the assignments and challenges you have set.",
          "مواعيد تسليم الواجبات والتحدّيات التي حدّدتها.",
        )}
      />
      <Dates />
    </RolePage>
  );
}

function Dates() {
  const { tr } = useI18n();
  const { date } = useDates();
  const load = useServerFn(getMyAssignments);
  const { data } = useSuspenseQuery({ queryKey: ["doctor", "work"], queryFn: () => load() });
  const [day, setDay] = useState<Date | undefined>(undefined);
  const dated = data.items
    .filter((i) => i.due_at)
    .sort((a, b) => (a.due_at ?? "").localeCompare(b.due_at ?? ""));
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const shown = day ? dated.filter((i) => key(new Date(i.due_at!)) === key(day)) : dated;
  return (
    <div className="grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)]">
      <div className="card w-fit" dir="ltr">
        <Calendar
          mode="single"
          selected={day}
          onSelect={setDay}
          modifiers={{ due: dated.map((i) => new Date(i.due_at!)) }}
          modifiersClassNames={{ due: "font-bold text-primary underline" }}
        />
      </div>
      <Section
        title={
          day
            ? tr(`Due on ${date(day.toISOString())}`, `التسليم في ${date(day.toISOString())}`)
            : tr("All due dates", "كل مواعيد التسليم")
        }
      >
        {shown.length ? (
          <ul className="grid gap-3 text-sm">
            {shown.map((i) => (
              <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                <span className="min-w-0">
                  <strong className="block truncate">{i.title}</strong>
                  <span className="muted text-xs">
                    {[
                      i.kind === "challenge" ? tr("Challenge", "تحدٍّ") : tr("Assignment", "واجب"),
                      i.audience,
                    ].join(" · ")}
                  </span>
                </span>
                <span className="muted">{date(i.due_at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted text-sm">{tr("Nothing is due.", "لا شيء مستحق.")}</p>
        )}
      </Section>
    </div>
  );
}
