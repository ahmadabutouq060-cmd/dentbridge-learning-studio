import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { EmptyState, PageHeading } from "@/components/clinical-shell";
import { Pick } from "@/components/pick";
import { DataTable, RolePage, Section, privateHead, useAct, useDates } from "@/components/role-ui";
import {
  assignStudent,
  endStudentAssignment,
  getAssignmentBoard,
  transferStudent,
} from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/admin/students")({
  component: Page,
  head: privateHead(
    "Students",
    "Assign students to doctors, transfer them and review every assignment.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Students", "الطلاب")} need="super_admin">
      <Board />
    </RolePage>
  );
}

function Board() {
  const { tr } = useI18n();
  const { date } = useDates();
  const load = useServerFn(getAssignmentBoard);
  const { data } = useSuspenseQuery({ queryKey: ["sa", "board"], queryFn: () => load() });
  const [doctor, setDoctor] = useState("");
  const [student, setStudent] = useState("");
  const [moving, setMoving] = useState<Record<string, string>>({});
  const assign = useAct(
    useServerFn(assignStudent),
    [["sa"]],
    tr("Student assigned.", "تم تعيين الطالب."),
  );
  const end = useAct(
    useServerFn(endStudentAssignment),
    [["sa"]],
    tr("Assignment removed. The student's history is kept.", "أُزيل التعيين. سجل الطالب محفوظ."),
  );
  const transfer = useAct(
    useServerFn(transferStudent),
    [["sa"]],
    tr("Student transferred.", "تم نقل الطالب."),
  );
  const assignedIds = new Set(data.links.map((l) => l.student.id));
  return (
    <>
      <PageHeading
        eyebrow={tr("STUDENT–DOCTOR ASSIGNMENTS", "تعيين الطلاب للأطباء")}
        title={tr("Students", "الطلاب")}
        description={tr(
          "Doctors see only the students assigned to them or in their groups. Removing or transferring an assignment keeps every past record.",
          "يرى الأطباء فقط الطلاب المعيَّنين لهم أو في مجموعاتهم. إزالة التعيين أو نقله يُبقي كل السجلات السابقة.",
        )}
      />
      <Section title={tr("Assign a student to a doctor", "تعيين طالب لطبيب")}>
        {data.doctors.length && data.students.length ? (
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
            <Pick
              label={tr("Student", "الطالب")}
              value={student}
              onChange={setStudent}
              options={data.students}
              placeholder={tr("Choose a student", "اختر طالبًا")}
            />
            <Pick
              label={tr("Doctor", "الطبيب")}
              value={doctor}
              onChange={setDoctor}
              options={data.doctors}
              placeholder={tr("Choose a doctor", "اختر طبيبًا")}
            />
            <button
              className="primary-button"
              disabled={!doctor || !student || assign.isPending}
              onClick={() => assign.mutate({ doctorId: doctor, studentId: student, note: "" })}
            >
              {tr("Assign", "تعيين")}
            </button>
          </div>
        ) : (
          <p className="muted text-sm">
            {tr(
              "Assignments become possible once at least one doctor and one student have signed in.",
              "يصبح التعيين ممكنًا عندما يسجّل طبيب واحد وطالب واحد على الأقل الدخول.",
            )}
          </p>
        )}
      </Section>
      <h2 className="card-title mb-3 mt-8">
        {tr(`All assignments (${data.links.length})`, `كل التعيينات (${data.links.length})`)}
      </h2>
      {data.links.length ? (
        <DataTable
          head={[
            tr("Student", "الطالب"),
            tr("Doctor", "الطبيب"),
            tr("Since", "منذ"),
            tr("Transfer to", "نقل إلى"),
            "",
          ]}
          min={820}
        >
          {data.links.map((l) => (
            <tr key={l.id}>
              <td>
                <Link to="/admin/users/$id" params={{ id: l.student.id }} className="font-semibold">
                  {l.student.name}
                </Link>
              </td>
              <td>{l.doctor.name}</td>
              <td>{date(l.since)}</td>
              <td>
                <div className="flex items-end gap-2">
                  <Pick
                    label=""
                    value={moving[l.id] ?? ""}
                    onChange={(v) => setMoving({ ...moving, [l.id]: v })}
                    options={data.doctors.filter((d) => d.id !== l.doctor.id)}
                    placeholder={tr("Another doctor", "طبيب آخر")}
                  />
                  <button
                    className="outlined-button"
                    disabled={!moving[l.id] || transfer.isPending}
                    onClick={() =>
                      transfer.mutate({ assignmentId: l.id, toDoctorId: moving[l.id]! })
                    }
                  >
                    {tr("Transfer", "نقل")}
                  </button>
                </div>
              </td>
              <td className="text-end">
                <button
                  className="text-button ms-auto"
                  disabled={end.isPending}
                  onClick={() => end.mutate({ id: l.id })}
                >
                  {tr("Remove", "إزالة")}
                </button>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <EmptyState
          title={tr("No assignments yet", "لا تعيينات بعد")}
          description={tr("Assign a student to a doctor above.", "عيّن طالبًا لطبيب أعلاه.")}
        />
      )}
      <h2 className="card-title mb-3 mt-8">
        {tr(`All students (${data.students.length})`, `كل الطلاب (${data.students.length})`)}
      </h2>
      {data.students.length ? (
        <DataTable
          head={[
            tr("Student", "الطالب"),
            tr("Email", "البريد الإلكتروني"),
            tr("Doctor", "الطبيب"),
            "",
          ]}
        >
          {data.students.map((s) => (
            <tr key={s.id}>
              <td className="font-semibold">{s.name}</td>
              <td dir="ltr">{s.email}</td>
              <td>
                {assignedIds.has(s.id) ? (
                  data.links
                    .filter((l) => l.student.id === s.id)
                    .map((l) => l.doctor.name)
                    .join(" · ")
                ) : (
                  <span className="muted">{tr("Unassigned", "غير معيَّن")}</span>
                )}
              </td>
              <td className="text-end">
                <Link to="/admin/users/$id" params={{ id: s.id }} className="text-button">
                  {tr("View profile", "عرض الملف")}
                </Link>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <EmptyState
          title={tr("No students yet", "لا طلاب بعد")}
          description={tr(
            "Students appear here as soon as they register.",
            "يظهر الطلاب هنا فور تسجيلهم.",
          )}
        />
      )}
    </>
  );
}
