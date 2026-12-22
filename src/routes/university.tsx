import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Copy, Trash2, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AccountGate, ClinicalShell, PageHeading } from "@/components/clinical-shell";
import { useClinicalAuth } from "@/hooks/use-clinical-auth";
import { meta } from "@/lib/clinical";
import {
  getAdminOverview,
  inviteMember,
  removeRole,
  renameUniversity,
  resendMemberInvitation,
  revokeInvitation,
} from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/university")({
  component: Page,
  head: () => ({
    meta: [
      ...meta(
        "University administration",
        "Invite doctors and administrators, share the student join code and manage your university's members.",
      ).meta,
      { name: "robots", content: "noindex" },
    ],
  }),
});

function Page() {
  const { tr } = useI18n();
  return (
    <ClinicalShell title={tr("University", "الجامعة")}>
      <AccountGate need="admin">
        <Admin />
      </AccountGate>
    </ClinicalShell>
  );
}

function Admin() {
  const { tr, lang } = useI18n();
  const qc = useQueryClient();
  const { refreshAccount } = useClinicalAuth();
  const load = useServerFn(getAdminOverview);
  const { data } = useSuspenseQuery({ queryKey: ["admin"], queryFn: () => load() });
  const [email, setEmail] = useState("");
  const role = "doctor" as const;
  const [name, setName] = useState(data.university.name);
  const done = async () => {
    await qc.invalidateQueries({ queryKey: ["admin"] });
  };
  const fail = (e: Error) => toast.error(e.message);
  const inviteFn = useServerFn(inviteMember);
  const invite = useMutation({
    mutationFn: inviteFn,
    onSuccess: async (r) => {
      setEmail("");
      toast.success(
        r.hasAccount
          ? tr(
              "Invitation saved. The role applies the next time they open DENTBRIDGE.",
              "تم حفظ الدعوة. يُطبَّق الدور عند فتحهم DENTBRIDGE في المرة القادمة.",
            )
          : r.mail.sent
            ? tr("Invitation saved and emailed.", "تم حفظ الدعوة وإرسالها بالبريد.")
            : tr(
                "Invitation saved, but the email could not be sent. Use Resend or ask them to sign up with this exact address.",
                "تم حفظ الدعوة لكن تعذّر إرسال البريد. استخدم إعادة الإرسال أو اطلب منهم التسجيل بهذا البريد نفسه.",
              ),
      );
      await done();
    },
    onError: fail,
  });
  const resend = useMutation({
    mutationFn: useServerFn(resendMemberInvitation),
    onSuccess: async (r: { mail: { sent: boolean } }) => {
      toast.success(
        r.mail.sent
          ? tr("Invitation emailed.", "تم إرسال الدعوة.")
          : tr(
              "Invitation renewed, but the email could not be sent. Try again in a few minutes.",
              "تم تجديد الدعوة لكن تعذّر إرسال البريد. حاول بعد بضع دقائق.",
            ),
      );
      await done();
    },
    onError: fail,
  });
  const revoke = useMutation({
    mutationFn: useServerFn(revokeInvitation),
    onSuccess: done,
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: useServerFn(removeRole),
    onSuccess: done,
    onError: fail,
  });
  const rename = useMutation({
    mutationFn: useServerFn(renameUniversity),
    onSuccess: async () => {
      toast.success(tr("University name saved.", "تم حفظ اسم الجامعة."));
      await done();
      await refreshAccount();
    },
    onError: fail,
  });
  const roleName = (r: string) =>
    r === "super_admin"
      ? tr("Super Admin", "المدير العام")
      : r === "admin"
        ? tr("Administrator", "مدير")
        : r === "doctor"
          ? tr("Doctor", "طبيب")
          : tr("Student", "طالب");
  const open = data.invitations.filter((i) => !i.accepted_at && !i.revoked_at);
  return (
    <>
      <PageHeading
        eyebrow={tr("UNIVERSITY ADMINISTRATION", "إدارة الجامعة")}
        title={data.university.name}
        description={tr(
          "Only administrators can give someone doctor or administrator access. Everything here is limited to your university.",
          "المديرون فقط يمنحون صلاحية الطبيب أو المدير. كل ما هنا يخصّ جامعتك وحدها.",
        )}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="card-title">{tr("Student join code", "رمز انضمام الطلاب")}</h2>
          <p className="muted mt-1 text-sm">
            {tr(
              "Students enter this code after creating their account to join your university.",
              "يُدخل الطلاب هذا الرمز بعد إنشاء حسابهم للانضمام إلى جامعتك.",
            )}
          </p>
          <div className="mt-4 flex items-center gap-3">
            <code
              className="rounded-lg bg-accent px-4 py-2.5 font-heading text-2xl font-bold tracking-widest text-primary"
              dir="ltr"
            >
              {data.university.join_code}
            </code>
            <button
              className="outlined-button"
              onClick={async () => {
                await navigator.clipboard.writeText(data.university.join_code);
                toast.success(tr("Copied.", "تم النسخ."));
              }}
            >
              <Copy size={15} />
              {tr("Copy", "نسخ")}
            </button>
          </div>
          <form
            className="mt-6 flex flex-wrap items-end gap-3 border-t border-border pt-5"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              rename.mutate({ data: { name } });
            }}
          >
            <div className="field min-w-0 flex-1">
              <label htmlFor="uni-name">{tr("University name", "اسم الجامعة")}</label>
              <input
                id="uni-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={2}
                maxLength={120}
                required
              />
            </div>
            <button
              className="outlined-button"
              disabled={rename.isPending || name.trim() === data.university.name}
            >
              {tr("Rename", "إعادة تسمية")}
            </button>
          </form>
        </section>
        <section className="card">
          <h2 className="card-title">{tr("Invite a doctor", "دعوة طبيب")}</h2>
          <p className="muted mt-1 text-sm">
            {tr(
              "The role is granted when someone signs in with this exact, verified email address. New invitations are emailed with a link to choose a password.",
              "يُمنح الدور عند تسجيل الدخول بهذا البريد الموثَّق نفسه. تُرسل الدعوات الجديدة بالبريد مع رابط لاختيار كلمة المرور.",
            )}
          </p>
          <form
            className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              invite.mutate({ data: { email, role } });
            }}
          >
            <div className="field">
              <label htmlFor="invite-email">{tr("Email address", "البريد الإلكتروني")}</label>
              <input
                id="invite-email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                maxLength={255}
              />
            </div>
            <button className="primary-button" disabled={invite.isPending}>
              <UserPlus size={15} />
              {tr("Invite", "دعوة")}
            </button>
          </form>
          {open.length > 0 && (
            <ul className="mt-5 grid gap-2 border-t border-border pt-4 text-sm">
              {open.map((i) => (
                <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <span className="truncate" dir="ltr">
                    {i.email}{" "}
                    <span className="muted">
                      · {roleName(i.role)} ·{" "}
                      {new Date(i.created_at).toLocaleDateString(lang === "ar" ? "ar" : "en-GB")}
                    </span>
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      className="text-button"
                      disabled={resend.isPending}
                      onClick={() => resend.mutate({ data: { id: i.id } })}
                    >
                      {tr("Resend", "إعادة الإرسال")}
                    </button>
                    <button
                      className="text-button"
                      disabled={revoke.isPending}
                      onClick={() => revoke.mutate({ data: { id: i.id } })}
                    >
                      {tr("Revoke", "إلغاء")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="card mt-6 overflow-x-auto p-0">
        <h2 className="card-title px-5 pt-5">
          {tr(`Members (${data.members.length})`, `الأعضاء (${data.members.length})`)}
        </h2>
        <table className="mt-3 w-full min-w-[560px] text-sm">
          <thead>
            <tr className="muted border-b border-border text-xs">
              {[tr("Name", "الاسم"), tr("Email", "البريد الإلكتروني"), tr("Role", "الدور"), ""].map(
                (h, i) => (
                  <th key={i} className="px-5 py-3 text-start font-semibold">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {data.members.map((m) => (
              <tr key={m.id} className="border-b border-border last:border-0">
                <td className="px-5 py-3 font-semibold">{m.display_name || "—"}</td>
                <td className="px-5 py-3" dir="ltr">
                  {m.email}
                </td>
                <td className="px-5 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {m.roles.map((r) => (
                      <span
                        key={r}
                        className={`status-badge ${r === "student" ? "neutral" : "approved"}`}
                      >
                        {roleName(r)}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-5 py-3 text-end">
                  {m.roles.map((r) =>
                    r !== "doctor" ? null : (
                      <button
                        key={r}
                        className="text-button ms-auto"
                        disabled={remove.isPending}
                        onClick={() => remove.mutate({ data: { userId: m.id, role: r } })}
                      >
                        <Trash2 size={14} />
                        {tr(`Remove ${roleName(r)}`, `إزالة ${roleName(r)}`)}
                      </button>
                    ),
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
