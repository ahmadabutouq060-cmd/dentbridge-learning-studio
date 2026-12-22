import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useAct } from "@/components/role-ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { inviteUser, listUniversities } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

type InviteRole = "student" | "doctor" | "admin";

/** Invites a person by email. An address that already has an account is never invited twice: the role is assigned on that account instead. */
export function InviteForm({ roles, title }: { roles: InviteRole[]; title: string }) {
  const { tr } = useI18n();
  const loadUnis = useServerFn(listUniversities);
  const { data: unis } = useSuspenseQuery({
    queryKey: ["sa", "universities"],
    queryFn: () => loadUnis(),
  });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>(roles[0] ?? "doctor");
  const [uni, setUni] = useState(unis[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [existing, setExisting] = useState<{ userId: string; name: string } | null>(null);
  const roleName = (r: InviteRole) =>
    r === "doctor"
      ? tr("Doctor", "طبيب")
      : r === "admin"
        ? tr("Administrator", "مدير")
        : tr("Student", "طالب");
  const invite = useAct(useServerFn(inviteUser), [["sa"]], (r) => {
    if (!r.saved) {
      setExisting(r.existing);
      return;
    }
    setExisting(null);
    setEmail("");
    setNote("");
    toast.success(
      r.mail.sent
        ? tr("Invitation saved and emailed.", "تم حفظ الدعوة وإرسالها بالبريد.")
        : tr(
            "Invitation saved, but the email could not be sent. Ask the person to sign up with this exact address.",
            "تم حفظ الدعوة لكن تعذّر إرسال البريد. اطلب من الشخص التسجيل بهذا البريد نفسه.",
          ),
    );
  });
  return (
    <section className="card">
      <h2 className="card-title">{title}</h2>
      <p className="muted mt-1 text-sm">
        {tr(
          "The role is granted only after the person signs in with this exact email address and proves they own it. Until then the invitation stays pending.",
          "يُمنح الدور فقط بعد أن يسجّل الشخص الدخول بهذا البريد نفسه ويثبت ملكيته له. حتى ذلك الحين تبقى الدعوة معلّقة.",
        )}
      </p>
      <form
        className="mt-4 grid gap-3 md:grid-cols-2 md:items-end"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          invite.mutate({ email, role, universityId: uni, note });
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
        <div className="field">
          <label>{tr("University", "الجامعة")}</label>
          <Select value={uni} onValueChange={setUni}>
            <SelectTrigger aria-label={tr("University", "الجامعة")}>
              <SelectValue />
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
        {roles.length > 1 && (
          <div className="field">
            <label>{tr("Role", "الدور")}</label>
            <Select value={role} onValueChange={(v) => setRole(roles.find((r) => r === v) ?? role)}>
              <SelectTrigger aria-label={tr("Role", "الدور")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r} value={r}>
                    {roleName(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="field">
          <label htmlFor="invite-note">{tr("Note (optional)", "ملاحظة (اختياري)")}</label>
          <input
            id="invite-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
          />
        </div>
        <button
          className="primary-button md:col-span-2 md:justify-self-start"
          disabled={invite.isPending || !uni}
        >
          <UserPlus size={15} />
          {tr("Send invitation", "إرسال الدعوة")}
        </button>
      </form>
      {existing && (
        <div className="info-banner mt-4">
          {tr(
            `${existing.name} already has an account, so no invitation was created.`,
            `${existing.name} لديه حساب بالفعل، لذا لم تُنشأ دعوة.`,
          )}{" "}
          <Link
            to="/admin/users/$id"
            params={{ id: existing.userId }}
            className="text-button !inline-flex"
          >
            {tr("Open the account to assign the role", "افتح الحساب لمنح الدور")}
          </Link>
        </div>
      )}
    </section>
  );
}
