import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { PageHeading, Stat } from "@/components/clinical-shell";
import {
  AccountStatus,
  ReasonDialog,
  RoleBadges,
  RolePage,
  Section,
  privateHead,
  useAct,
  useDates,
  useRoleName,
} from "@/components/role-ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ROLES, type AppRole } from "@/lib/clinical";
import {
  changeUserRole,
  getUserDetail,
  listUniversities,
  moveUserUniversity,
  saveDoctorSettings,
  setAccountStatus,
} from "@/lib/dentbridge.functions";
import { useI18n, useLabel } from "@/lib/i18n";

export const Route = createFileRoute("/admin/users/$id")({
  component: Page,
  head: privateHead(
    "Account",
    "Review one DENTBRIDGE account: roles, status, assignments, activity and history.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Account", "الحساب")} need="super_admin">
      <Detail />
    </RolePage>
  );
}

function Detail() {
  const { id } = Route.useParams();
  const { tr } = useI18n();
  const label = useLabel();
  const roleName = useRoleName();
  const { date, dateTime } = useDates();
  const load = useServerFn(getUserDetail);
  const loadUnis = useServerFn(listUniversities);
  const { data } = useSuspenseQuery({
    queryKey: ["sa", "user", id],
    queryFn: () => load({ data: { id } }),
  });
  const { data: unis } = useSuspenseQuery({
    queryKey: ["sa", "universities"],
    queryFn: () => loadUnis(),
  });
  const status = useAct(
    useServerFn(setAccountStatus),
    [["sa"]],
    tr("Account status updated.", "تم تحديث حالة الحساب."),
  );
  const role = useAct(
    useServerFn(changeUserRole),
    [["sa"]],
    tr("Roles updated.", "تم تحديث الأدوار."),
  );
  const move = useAct(
    useServerFn(moveUserUniversity),
    [["sa"]],
    tr("University updated.", "تم تحديث الجامعة."),
  );
  const perms = useAct(
    useServerFn(saveDoctorSettings),
    [["sa"]],
    tr("Doctor permissions saved.", "تم حفظ صلاحيات الطبيب."),
  );
  const [grant, setGrant] = useState<AppRole>("doctor");
  const p = data.profile;
  const suspended = p.status === "suspended";
  const isDoctor = data.roles.includes("doctor");
  const [form, setForm] = useState({
    specialties: data.settings?.specialties ?? "",
    can_view_all_students: data.settings?.can_view_all_students ?? false,
    can_publish_cases: data.settings?.can_publish_cases ?? true,
    can_review_assessments: data.settings?.can_review_assessments ?? true,
  });
  const grantable = ROLES.filter((r) => !data.roles.includes(r));
  return (
    <>
      <Link to="/admin/users" className="text-button mb-3">
        <ArrowLeft size={15} className="flip-rtl" />
        {tr("All users", "كل المستخدمين")}
      </Link>
      <PageHeading
        eyebrow={tr("ACCOUNT", "الحساب")}
        title={p.display_name || p.email}
        description={`${p.email}${p.university ? ` · ${p.university}` : ""}`}
        action={
          data.self ? undefined : (
            <ReasonDialog
              trigger={
                <button className={suspended ? "primary-button" : "danger-button"}>
                  {suspended
                    ? tr("Reactivate account", "إعادة تفعيل الحساب")
                    : tr("Suspend account", "إيقاف الحساب")}
                </button>
              }
              title={
                suspended
                  ? tr("Reactivate this account?", "إعادة تفعيل هذا الحساب؟")
                  : tr("Suspend this account?", "إيقاف هذا الحساب؟")
              }
              description={
                suspended
                  ? tr(
                      "The person can sign in again and gets their roles back.",
                      "يستطيع الشخص الدخول مجددًا ويستعيد أدواره.",
                    )
                  : tr(
                      "The person is signed out and cannot sign in. Cases, encounters and assessments are kept.",
                      "يُسجَّل خروج الشخص ولا يستطيع الدخول. تُحفظ الحالات والمقابلات والتقييمات.",
                    )
              }
              confirm={suspended ? tr("Reactivate", "إعادة التفعيل") : tr("Suspend", "إيقاف")}
              danger={!suspended}
              onConfirm={(reason) =>
                status.mutate({ userId: id, status: suspended ? "active" : "suspended", reason })
              }
            />
          )
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card">
          <span className="eyebrow">{tr("STATUS", "الحالة")}</span>
          <div className="mt-2">
            <AccountStatus status={p.status} />
          </div>
          {suspended && p.status_reason && <p className="muted mt-2 text-xs">{p.status_reason}</p>}
        </div>
        <Stat
          label={tr("REGISTERED", "تاريخ التسجيل")}
          value={<span className="text-lg">{date(p.created_at)}</span>}
        />
        <Stat
          label={tr("LAST SIGN-IN", "آخر دخول")}
          value={
            <span className="text-lg">
              {p.last_login_at ? dateTime(p.last_login_at) : tr("Not yet", "لم يدخل بعد")}
            </span>
          }
        />
        <Stat
          label={tr("ENCOUNTERS", "المقابلات")}
          value={data.activity.encounters}
          hint={
            data.activity.average != null
              ? tr(
                  `${data.activity.completed} completed · average ${data.activity.average}`,
                  `${data.activity.completed} مكتملة · المتوسط ${data.activity.average}`,
                )
              : tr(`${data.activity.completed} completed`, `${data.activity.completed} مكتملة`)
          }
        />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Section
          title={tr("Roles", "الأدوار")}
          description={tr(
            "Only the Super Admin can change roles. The person cannot change their own.",
            "المدير العام وحده يغيّر الأدوار. لا يستطيع الشخص تغيير دوره.",
          )}
        >
          <ul className="grid gap-2">
            {data.roles.map((r) => (
              <li key={r} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <RoleBadges roles={[r]} />
                {r !== "student" && !(data.self && r === "super_admin") && (
                  <ReasonDialog
                    trigger={<button className="text-button">{tr("Remove", "إزالة")}</button>}
                    title={tr(`Remove the ${roleName(r)} role?`, `إزالة دور ${roleName(r)}؟`)}
                    description={tr(
                      "Their records stay. With no other role they become a student.",
                      "تبقى سجلاته. بلا دور آخر يصبح طالبًا.",
                    )}
                    confirm={tr("Remove role", "إزالة الدور")}
                    danger
                    onConfirm={(reason) =>
                      role.mutate({ userId: id, role: r, grant: false, reason })
                    }
                  />
                )}
              </li>
            ))}
          </ul>
          {grantable.length > 0 && !suspended && (
            <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-border pt-4">
              <div className="field min-w-40 flex-1">
                <label>{tr("Assign a role", "منح دور")}</label>
                <Select
                  value={grantable.includes(grant) ? grant : grantable[0]!}
                  onValueChange={(v) => setGrant(ROLES.find((r) => r === v) ?? "doctor")}
                >
                  <SelectTrigger aria-label={tr("Assign a role", "منح دور")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {grantable.map((r) => (
                      <SelectItem key={r} value={r}>
                        {roleName(r)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <ReasonDialog
                trigger={<button className="primary-button">{tr("Assign", "منح")}</button>}
                title={tr("Assign this role?", "منح هذا الدور؟")}
                description={tr(
                  "This account already signed in with a verified email address. The role takes effect immediately and is recorded.",
                  "سجّل هذا الحساب الدخول ببريد موثَّق. يسري الدور فورًا ويُسجَّل.",
                )}
                confirm={tr("Assign role", "منح الدور")}
                onConfirm={(reason) =>
                  role.mutate({
                    userId: id,
                    role: grantable.includes(grant) ? grant : grantable[0]!,
                    grant: true,
                    reason,
                  })
                }
              />
            </div>
          )}
        </Section>
        <Section
          title={tr("University", "الجامعة")}
          description={tr(
            "Cases and results are kept separate for each university.",
            "الحالات والنتائج محفوظة بشكل منفصل لكل جامعة.",
          )}
        >
          <div className="field">
            <label>{tr("Belongs to", "ينتمي إلى")}</label>
            <Select
              value={p.university_id ?? ""}
              onValueChange={(v) => move.mutate({ userId: id, universityId: v })}
            >
              <SelectTrigger aria-label={tr("University", "الجامعة")}>
                <SelectValue placeholder={tr("No university yet", "لا جامعة بعد")} />
              </SelectTrigger>
              <SelectContent>
                {unis.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {data.groups.length > 0 && (
            <p className="mt-4 text-sm">
              <span className="muted">{tr("Clinical groups: ", "المجموعات السريرية: ")}</span>
              {data.groups.map((g) => g.name).join(" · ")}
            </p>
          )}
        </Section>
        {isDoctor && (
          <Section
            title={tr("Doctor permissions", "صلاحيات الطبيب")}
            description={tr(
              "Specialties and what this doctor may do.",
              "التخصصات وما يُسمح لهذا الطبيب بفعله.",
            )}
          >
            <div className="field">
              <label htmlFor="specialties">{tr("Specialties", "التخصصات")}</label>
              <input
                id="specialties"
                value={form.specialties}
                onChange={(e) => setForm({ ...form, specialties: e.target.value })}
                maxLength={500}
                placeholder={tr("e.g. Endodontics, Oral Surgery", "مثال: علاج اللب، جراحة الفم")}
              />
            </div>
            <div className="mt-4 grid gap-3 text-sm">
              {(
                [
                  [
                    "can_view_all_students",
                    tr(
                      "See every student in the university (not only assigned ones)",
                      "رؤية كل طلاب الجامعة (وليس المعيَّنين فقط)",
                    ),
                  ],
                  [
                    "can_publish_cases",
                    tr("Approve and publish clinical cases", "اعتماد ونشر الحالات السريرية"),
                  ],
                  [
                    "can_review_assessments",
                    tr("Review and adjust student assessments", "مراجعة وتعديل تقييمات الطلاب"),
                  ],
                ] as const
              ).map(([key, text]) => (
                <label key={key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <span>{text}</span>
                  <Switch
                    checked={form[key]}
                    onCheckedChange={(v) => setForm({ ...form, [key]: v })}
                  />
                </label>
              ))}
            </div>
            <button
              className="primary-button mt-4"
              disabled={perms.isPending}
              onClick={() => perms.mutate({ doctorId: id, ...form })}
            >
              {tr("Save permissions", "حفظ الصلاحيات")}
            </button>
          </Section>
        )}
        {isDoctor && (
          <Section
            title={tr(
              `Assigned students (${data.students.length})`,
              `الطلاب المعيَّنون (${data.students.length})`,
            )}
            action={
              <Link to="/admin/students" className="text-button">
                {tr("Manage assignments", "إدارة التعيينات")}
              </Link>
            }
          >
            {data.students.length ? (
              <ul className="grid gap-2 text-sm">
                {data.students.map((s) => (
                  <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                    <Link
                      to="/admin/users/$id"
                      params={{ id: s.userId }}
                      className="truncate font-semibold"
                    >
                      {s.name}
                    </Link>
                    <span className="muted text-xs">{date(s.since)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted text-sm">
                {tr("No students assigned yet.", "لا طلاب معيَّنون بعد.")}
              </p>
            )}
          </Section>
        )}
        {data.doctors.length > 0 && (
          <Section
            title={tr("Doctors (current and past)", "الأطباء (الحاليون والسابقون)")}
            description={tr(
              "Reassignment never deletes earlier clinical history.",
              "إعادة التعيين لا تحذف السجل السريري السابق.",
            )}
          >
            <ul className="grid gap-2 text-sm">
              {data.doctors.map((d) => (
                <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                  <span className="truncate font-semibold">{d.name}</span>
                  <span className="muted text-xs">
                    {date(d.since)} – {d.ended_at ? date(d.ended_at) : tr("now", "الآن")}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}
        {data.cases.length > 0 && (
          <Section
            title={tr(
              `Cases created (${data.cases.length})`,
              `الحالات المُنشأة (${data.cases.length})`,
            )}
            description={tr(
              `${data.cases.filter((c) => c.status === "Under Review").length} awaiting review · ${data.cases.filter((c) => c.status === "Published").length} published`,
              `${data.cases.filter((c) => c.status === "Under Review").length} بانتظار المراجعة · ${data.cases.filter((c) => c.status === "Published").length} منشورة`,
            )}
          >
            <ul className="grid gap-2 text-sm">
              {data.cases.slice(0, 12).map((c) => (
                <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <Link to="/review/$id" params={{ id: c.id }} className="truncate font-semibold">
                    {c.title}
                  </Link>
                  <span className="status-badge neutral">{label(c.status)}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}
        <Section title={tr("Role history", "سجل الأدوار")}>
          {data.history.length ? (
            <ul className="grid gap-3 text-sm">
              {data.history.map((h) => (
                <li key={h.id}>
                  <strong>
                    {h.change === "granted" ? tr("Granted", "مُنح") : tr("Removed", "أُزيل")} ·{" "}
                    {roleName(h.role)}
                  </strong>
                  <span className="muted block text-xs">
                    {h.actor} · {dateTime(h.created_at)}
                    {h.reason ? ` · ${h.reason}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted text-sm">{tr("No role changes recorded.", "لا تغييرات مسجّلة.")}</p>
          )}
        </Section>
        <Section title={tr("Activity", "النشاط")}>
          {data.logs.length || data.activity.latest.length ? (
            <ul className="grid gap-3 text-sm">
              {data.activity.latest.map((e) => (
                <li key={e.id}>
                  <strong className="block truncate">{e.title}</strong>
                  <span className="muted text-xs">
                    {label(e.status)} · {dateTime(e.created_at)}
                  </span>
                </li>
              ))}
              {data.logs.map((l) => (
                <li key={l.id}>
                  <strong className="block truncate">
                    {l.action} · {l.target_label || "—"}
                  </strong>
                  <span className="muted block truncate text-xs">
                    {l.actor} · {dateTime(l.created_at)}
                    {l.notes ? ` · ${l.notes}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted text-sm">{tr("No activity yet.", "لا يوجد نشاط بعد.")}</p>
          )}
        </Section>
      </div>
    </>
  );
}
