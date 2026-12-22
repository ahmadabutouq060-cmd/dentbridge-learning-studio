import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { EmptyState, PageHeading } from "@/components/clinical-shell";
import { Pick } from "@/components/pick";
import { RolePage, Section, privateHead, useAct } from "@/components/role-ui";
import {
  getAssignmentBoard,
  listGroups,
  saveGroup,
  setGroupMember,
} from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/admin/groups")({
  component: Page,
  head: privateHead(
    "Clinical groups",
    "Create clinical groups and place doctors and students in them.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Clinical groups", "المجموعات السريرية")} need="super_admin">
      <Groups />
    </RolePage>
  );
}

function Groups() {
  const { tr } = useI18n();
  const load = useServerFn(listGroups);
  const loadPeople = useServerFn(getAssignmentBoard);
  const { data } = useSuspenseQuery({ queryKey: ["sa", "groups"], queryFn: () => load() });
  const { data: people } = useSuspenseQuery({
    queryKey: ["sa", "board"],
    queryFn: () => loadPeople(),
  });
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [uni, setUni] = useState(data.universities[0]?.id ?? "");
  const [adding, setAdding] = useState<Record<string, string>>({});
  const save = useAct(useServerFn(saveGroup), [["sa"]], () => {
    setName("");
    setDescription("");
  });
  const member = useAct(useServerFn(setGroupMember), [["sa"]]);
  const everyone = [
    ...people.doctors.map((d) => ({ id: d.id, name: `${d.name} · ${tr("Doctor", "طبيب")}` })),
    ...people.students.map((s) => ({ id: s.id, name: `${s.name} · ${tr("Student", "طالب")}` })),
  ];
  return (
    <>
      <PageHeading
        eyebrow={tr("CLINICAL GROUPS", "المجموعات السريرية")}
        title={tr("Clinical groups", "المجموعات السريرية")}
        description={tr(
          "A doctor sees the students in the groups they teach. A student can belong to more than one group.",
          "يرى الطبيب طلاب المجموعات التي يدرّسها. يمكن للطالب الانتماء إلى أكثر من مجموعة.",
        )}
      />
      <Section title={tr("Create a group", "إنشاء مجموعة")}>
        <form
          className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            save.mutate({ id: null, name, description, universityId: uni });
          }}
        >
          <div className="field">
            <label htmlFor="group-name">{tr("Group name", "اسم المجموعة")}</label>
            <input
              id="group-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              minLength={2}
              maxLength={120}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="group-desc">{tr("Description", "الوصف")}</label>
            <input
              id="group-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
            />
          </div>
          <Pick
            label={tr("University", "الجامعة")}
            value={uni}
            onChange={setUni}
            options={data.universities}
            placeholder={tr("Choose", "اختر")}
          />
          <button className="primary-button" disabled={save.isPending || !uni}>
            {tr("Create", "إنشاء")}
          </button>
        </form>
      </Section>
      {data.groups.length ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {data.groups.map((g) => (
            <Section
              key={g.id}
              title={g.name}
              description={[g.university, g.description].filter(Boolean).join(" · ")}
            >
              {(["doctor", "student"] as const).map((r) => (
                <div key={r} className="mb-4">
                  <span className="eyebrow">
                    {r === "doctor" ? tr("DOCTORS", "الأطباء") : tr("STUDENTS", "الطلاب")}
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {g.members
                      .filter((m) => m.role === r)
                      .map((m) => (
                        <span key={m.userId} className="status-badge neutral">
                          {m.name}
                          <button
                            aria-label={tr(`Remove ${m.name}`, `إزالة ${m.name}`)}
                            onClick={() =>
                              member.mutate({ groupId: g.id, userId: m.userId, add: false })
                            }
                          >
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    {!g.members.some((m) => m.role === r) && (
                      <span className="muted text-sm">{tr("None yet", "لا أحد بعد")}</span>
                    )}
                  </div>
                </div>
              ))}
              <div className="flex items-end gap-2 border-t border-border pt-4">
                <Pick
                  label={tr("Add a doctor or student", "إضافة طبيب أو طالب")}
                  value={adding[g.id] ?? ""}
                  onChange={(v) => setAdding({ ...adding, [g.id]: v })}
                  options={everyone.filter((p) => !g.members.some((m) => m.userId === p.id))}
                  placeholder={tr("Choose a person", "اختر شخصًا")}
                />
                <button
                  className="outlined-button"
                  disabled={!adding[g.id] || member.isPending}
                  onClick={() => {
                    member.mutate({ groupId: g.id, userId: adding[g.id]!, add: true });
                    setAdding({ ...adding, [g.id]: "" });
                  }}
                >
                  {tr("Add", "إضافة")}
                </button>
              </div>
            </Section>
          ))}
        </div>
      ) : (
        <div className="mt-6">
          <EmptyState
            title={tr("No groups yet", "لا مجموعات بعد")}
            description={tr(
              "Create the first clinical group above.",
              "أنشئ أول مجموعة سريرية أعلاه.",
            )}
          />
        </div>
      )}
    </>
  );
}
