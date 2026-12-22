import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState, type FormEvent } from "react";
import { EmptyState, PageHeading } from "@/components/clinical-shell";
import { RolePage, Section, privateHead, useAct, useDates } from "@/components/role-ui";
import { addStudentFeedback, getStudentDetail } from "@/lib/dentbridge.functions";
import { useI18n, useLabel } from "@/lib/i18n";

export const Route = createFileRoute("/doctor/students/$id")({
  component: Page,
  head: privateHead("Student", "One student's encounters, scores and your feedback."),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Student", "الطالب")} need="doctor">
      <Detail />
    </RolePage>
  );
}

function Detail() {
  const { id } = Route.useParams();
  const { tr } = useI18n();
  const label = useLabel();
  const { date, dateTime } = useDates();
  const load = useServerFn(getStudentDetail);
  const { data } = useSuspenseQuery({
    queryKey: ["doctor", "student", id],
    queryFn: () => load({ data: { id } }),
  });
  const [body, setBody] = useState("");
  const send = useAct(useServerFn(addStudentFeedback), [["doctor", "student", id]], () =>
    setBody(""),
  );
  return (
    <>
      <Link to="/doctor/students" className="text-button mb-3">
        <ArrowLeft size={15} className="flip-rtl" />
        {tr("My students", "طلابي")}
      </Link>
      <PageHeading
        eyebrow={tr("STUDENT", "الطالب")}
        title={data.student.name}
        description={[data.student.email, data.student.academic_year].filter(Boolean).join(" · ")}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={tr("Encounters and assessments", "المقابلات والتقييمات")}>
          {data.encounters.length ? (
            <ul className="grid gap-2 text-sm">
              {data.encounters.map((e) => (
                <li key={e.id}>
                  <Link
                    to="/encounters/$id"
                    params={{ id: e.id }}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border p-3 hover:bg-accent"
                  >
                    <span className="min-w-0">
                      <strong className="block truncate">{e.title}</strong>
                      <span className="muted text-xs">
                        {tr(`Attempt ${e.attempt}`, `المحاولة ${e.attempt}`)} · {label(e.status)} ·{" "}
                        {date(e.created_at)}
                      </span>
                    </span>
                    <strong className="font-heading text-lg text-primary">{e.score ?? "—"}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title={tr("No encounters yet", "لا مقابلات بعد")}
              description={tr(
                "This student has not started a case.",
                "لم يبدأ هذا الطالب أي حالة.",
              )}
            />
          )}
        </Section>
        <Section
          title={tr("Feedback", "الملاحظات")}
          description={tr(
            "The student sees your feedback in My groups.",
            "يرى الطالب ملاحظاتك في مجموعاتي.",
          )}
        >
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              send.mutate({ studentId: id, encounterId: null, body });
            }}
          >
            <div className="field">
              <label htmlFor="feedback">{tr("Write feedback", "اكتب ملاحظة")}</label>
              <textarea
                id="feedback"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                minLength={3}
                maxLength={4000}
                required
              />
            </div>
            <button className="primary-button mt-3" disabled={send.isPending}>
              {tr("Send feedback", "إرسال الملاحظة")}
            </button>
          </form>
          <ul className="mt-5 grid gap-3 border-t border-border pt-4 text-sm">
            {data.feedback.map((f) => (
              <li key={f.id}>
                <p className="whitespace-pre-wrap">{f.body}</p>
                <span className="muted text-xs">
                  {f.mine ? tr("You", "أنت") : tr("Another doctor", "طبيب آخر")} ·{" "}
                  {dateTime(f.created_at)}
                </span>
              </li>
            ))}
            {!data.feedback.length && (
              <li className="muted">{tr("No feedback yet.", "لا ملاحظات بعد.")}</li>
            )}
          </ul>
        </Section>
      </div>
    </>
  );
}
