import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { Loading, PageHeading } from "@/components/clinical-shell";
import { InviteForm } from "@/components/invite-form";
import {
  AccountStatus,
  DataTable,
  RolePage,
  privateHead,
  useAct,
  useDates,
} from "@/components/role-ui";
import { listDoctors, resendInvitation, revokeUserInvitation } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/admin/doctors")({
  component: Page,
  head: privateHead(
    "Doctors",
    "Invite doctors and manage their status, specialties, students and cases.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Doctors", "الأطباء")} need="super_admin">
      <Doctors />
    </RolePage>
  );
}

function Doctors() {
  const { tr } = useI18n();
  const { date, dateTime } = useDates();
  const load = useServerFn(listDoctors);
  const { data } = useSuspenseQuery({ queryKey: ["sa", "doctors"], queryFn: () => load() });
  const resend = useAct(
    useServerFn(resendInvitation),
    [["sa"]],
    tr("Invitation renewed.", "تم تجديد الدعوة."),
  );
  const revoke = useAct(
    useServerFn(revokeUserInvitation),
    [["sa"]],
    tr("Invitation revoked.", "تم إلغاء الدعوة."),
  );
  return (
    <>
      <PageHeading
        eyebrow={tr("CLINICAL DOCTORS", "الأطباء السريريون")}
        title={tr("Doctors", "الأطباء")}
        description={tr(
          "A doctor is shown as active only after signing in with the invited, verified email address. Until then the invitation is pending.",
          "يظهر الطبيب نشطًا فقط بعد تسجيل الدخول بالبريد المدعوّ الموثَّق. حتى ذلك الحين تبقى الدعوة معلّقة.",
        )}
      />
      <DataTable
        head={[
          tr("Doctor", "الطبيب"),
          tr("Status", "الحالة"),
          tr("Specialties", "التخصصات"),
          tr("Students", "الطلاب"),
          tr("Cases", "الحالات"),
          tr("Last sign-in", "آخر دخول"),
          "",
        ]}
        min={900}
      >
        {data.map((d) => (
          <tr key={d.key}>
            <td>
              <strong className="block">{d.name || tr("Not registered yet", "لم يسجّل بعد")}</strong>
              <span className="muted text-xs" dir="ltr">
                {d.email}
              </span>
              {d.university && <span className="muted block text-xs">{d.university}</span>}
            </td>
            <td>
              <AccountStatus status={d.status} />
              {!d.userId && (
                <span className="muted mt-1 block text-xs">
                  {d.emailSent
                    ? tr("Email sent", "أُرسل البريد")
                    : tr("Email not sent yet", "لم يُرسل البريد بعد")}
                </span>
              )}
            </td>
            <td>{d.specialties || "—"}</td>
            <td>{d.userId ? d.students : "—"}</td>
            <td>
              {d.userId
                ? tr(
                    `${d.cases} · ${d.awaiting} awaiting review · ${d.published} published`,
                    `${d.cases} · ${d.awaiting} بانتظار المراجعة · ${d.published} منشورة`,
                  )
                : "—"}
            </td>
            <td>
              {d.userId
                ? d.last_login_at
                  ? dateTime(d.last_login_at)
                  : "—"
                : tr(`Invited ${date(d.since)}`, `دُعي ${date(d.since)}`)}
            </td>
            <td>
              <div className="flex justify-end gap-3">
                {d.userId ? (
                  <Link to="/admin/users/$id" params={{ id: d.userId }} className="text-button">
                    {tr("Manage", "إدارة")}
                  </Link>
                ) : (
                  d.invitationId && (
                    <>
                      <button
                        className="text-button"
                        disabled={resend.isPending}
                        onClick={() => resend.mutate({ id: d.invitationId! })}
                      >
                        {tr("Resend", "إعادة الإرسال")}
                      </button>
                      <button
                        className="text-button"
                        disabled={revoke.isPending}
                        onClick={() => revoke.mutate({ id: d.invitationId! })}
                      >
                        {tr("Revoke", "إلغاء")}
                      </button>
                    </>
                  )
                )}
              </div>
            </td>
          </tr>
        ))}
      </DataTable>
      {!data.length && (
        <p className="muted mt-4 text-sm">
          {tr("No doctors yet. Nominate one below.", "لا أطباء بعد. رشّح طبيبًا أدناه.")}
        </p>
      )}
      <div className="mt-6">
        <Suspense fallback={<Loading />}>
          <InviteForm roles={["doctor"]} title={tr("Nominate another doctor", "ترشيح طبيب آخر")} />
        </Suspense>
      </div>
    </>
  );
}
