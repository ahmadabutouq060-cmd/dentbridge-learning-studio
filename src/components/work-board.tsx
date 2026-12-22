import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { EmptyState } from "@/components/clinical-shell";
import { Pick } from "@/components/pick";
import { Section, useAct, useDates } from "@/components/role-ui";
import type { WorkKind } from "@/lib/clinical";
import { archiveAssignment, createAssignment, getMyAssignments } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

/** Assignments and challenges a doctor sets for a group or one student. */
export function WorkBoard({ kind }: { kind: WorkKind }) {
  const { tr } = useI18n();
  const { date } = useDates();
  const load = useServerFn(getMyAssignments);
  const { data } = useSuspenseQuery({ queryKey: ["doctor", "work"], queryFn: () => load() });
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [caseId, setCaseId] = useState("");
  const [audience, setAudience] = useState("");
  const [due, setDue] = useState("");
  const create = useAct(useServerFn(createAssignment), [["doctor", "work"]], () => {
    setTitle("");
    setInstructions("");
    setDue("");
  });
  const remove = useAct(useServerFn(archiveAssignment), [["doctor", "work"]]);
  const audiences = [
    ...data.groups.map((g) => ({ id: `g:${g.id}`, name: `${tr("Group", "مجموعة")}: ${g.name}` })),
    ...data.students.map((s) => ({ id: `s:${s.id}`, name: s.name })),
  ];
  const items = data.items.filter((i) => i.kind === kind);
  const word = kind === "challenge" ? tr("challenge", "تحدٍّ") : tr("assignment", "واجب");
  return (
    <>
      <Section
        title={
          kind === "challenge"
            ? tr("Create a clinical challenge", "إنشاء تحدٍّ سريري")
            : tr("Create an assignment", "إنشاء واجب")
        }
      >
        {audiences.length ? (
          <form
            className="grid gap-3 md:grid-cols-2"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              create.mutate({
                kind,
                title,
                instructions,
                caseId: caseId || null,
                groupId: audience.startsWith("g:") ? audience.slice(2) : null,
                studentId: audience.startsWith("s:") ? audience.slice(2) : null,
                dueAt: due ? new Date(`${due}T23:59:00`).toISOString() : null,
              });
            }}
          >
            <div className="field">
              <label htmlFor="work-title">{tr("Title", "العنوان")}</label>
              <input
                id="work-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                minLength={3}
                maxLength={160}
                required
              />
            </div>
            <Pick
              label={tr("For", "إلى")}
              value={audience}
              onChange={setAudience}
              options={audiences}
              placeholder={tr("Choose a group or a student", "اختر مجموعة أو طالبًا")}
            />
            <Pick
              label={tr("Published case (optional)", "حالة منشورة (اختياري)")}
              value={caseId}
              onChange={setCaseId}
              options={data.cases.map((c) => ({ id: c.id, name: c.title }))}
              placeholder={tr("No specific case", "بلا حالة محدّدة")}
            />
            <div className="field">
              <label htmlFor="work-due">
                {tr("Due date (optional)", "تاريخ التسليم (اختياري)")}
              </label>
              <input
                id="work-due"
                type="date"
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </div>
            <div className="field md:col-span-2">
              <label htmlFor="work-notes">{tr("Instructions", "التعليمات")}</label>
              <textarea
                id="work-notes"
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                maxLength={4000}
              />
            </div>
            <button
              className="primary-button md:justify-self-start"
              disabled={create.isPending || !audience}
            >
              {tr("Create", "إنشاء")}
            </button>
          </form>
        ) : (
          <p className="muted text-sm">
            {tr(
              "You need at least one assigned student or group first.",
              "تحتاج أولًا إلى طالب معيَّن أو مجموعة واحدة على الأقل.",
            )}
          </p>
        )}
      </Section>
      <div className="mt-6 grid gap-3">
        {items.map((i) => (
          <div key={i.id} className="card grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
            <div className="min-w-0">
              <strong className="block truncate">{i.title}</strong>
              <span className="muted block text-xs">
                {[
                  i.audience,
                  i.caseTitle,
                  i.due_at ? tr(`Due ${date(i.due_at)}`, `التسليم ${date(i.due_at)}`) : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              {i.instructions && (
                <p className="mt-2 whitespace-pre-wrap text-sm">{i.instructions}</p>
              )}
            </div>
            <button
              className="text-button"
              disabled={remove.isPending}
              onClick={() => remove.mutate({ id: i.id })}
            >
              {tr("Remove", "إزالة")}
            </button>
          </div>
        ))}
        {!items.length && (
          <EmptyState
            title={tr(`No ${word} yet`, `لا ${word} بعد`)}
            description={tr(
              "What you create appears here and in your students' My groups page.",
              "ما تنشئه يظهر هنا وفي صفحة مجموعاتي لدى طلابك.",
            )}
          />
        )}
      </div>
    </>
  );
}
