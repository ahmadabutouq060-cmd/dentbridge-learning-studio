import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { z } from "zod";
import { EmptyState, Loading, PageHeading } from "@/components/clinical-shell";
import { InviteForm } from "@/components/invite-form";
import {
  AccountStatus,
  DataTable,
  Pager,
  RoleBadges,
  RolePage,
  privateHead,
  useAct,
  useDates,
  useRoleName,
} from "@/components/role-ui";
import { USER_TABS, type UserTab } from "@/lib/clinical";
import {
  listInvitations,
  listUsers,
  resendInvitation,
  revokeUserInvitation,
} from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/admin/users/")({
  validateSearch: z.object({
    tab: z.string().optional(),
    q: z.string().optional(),
    page: z.number().optional(),
  }),
  component: Page,
  head: privateHead(
    "User management",
    "Search, filter and manage every DENTBRIDGE account, role and invitation.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("User management", "إدارة المستخدمين")} need="super_admin">
      <Users />
    </RolePage>
  );
}

function Users() {
  const { tr } = useI18n();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab =
    search.tab === "invitations"
      ? "invitations"
      : (USER_TABS.find((t) => t === search.tab) ?? "all");
  const [q, setQ] = useState(search.q ?? "");
  useEffect(() => {
    const t = setTimeout(() => {
      if (q !== (search.q ?? ""))
        navigate({ to: ".", search: (prev) => ({ ...prev, q: q || undefined, page: undefined }) });
    }, 350);
    return () => clearTimeout(t);
  }, [q, search.q, navigate]);
  const tabs: [string, string][] = [
    ["all", tr("All users", "كل المستخدمين")],
    ["students", tr("Students", "الطلاب")],
    ["doctors", tr("Doctors", "الأطباء")],
    ["admins", tr("Administrators", "المديرون")],
    ["invitations", tr("Pending invitations", "الدعوات المعلّقة")],
    ["suspended", tr("Suspended accounts", "الحسابات الموقوفة")],
  ];
  return (
    <>
      <PageHeading
        eyebrow={tr("ACCOUNTS", "الحسابات")}
        title={tr("User management", "إدارة المستخدمين")}
        description={tr(
          "Roles are changed only here, on the server, and every change is logged. Suspending an account never deletes its clinical records.",
          "تُغيَّر الأدوار هنا فقط، على الخادم، ويُسجَّل كل تغيير. إيقاف الحساب لا يحذف سجلاته السريرية أبدًا.",
        )}
      />
      <div className="segmented-control mb-4 flex-wrap" role="tablist">
        {tabs.map(([key, label]) => (
          <Link
            key={key}
            from={Route.fullPath}
            to="."
            search={{ tab: key }}
            activeProps={{}}
            role="tab"
            aria-selected={tab === key}
            className={tab === key ? "active" : ""}
          >
            {label}
          </Link>
        ))}
      </div>
      {tab === "invitations" ? (
        <Suspense fallback={<Loading />}>
          <Invitations />
        </Suspense>
      ) : (
        <>
          <div className="field mb-4 max-w-md">
            <label htmlFor="user-search" className="sr-only">
              {tr("Search by name or email", "ابحث بالاسم أو البريد")}
            </label>
            <div className="relative">
              <Search
                size={16}
                className="muted pointer-events-none absolute start-3 top-1/2 -translate-y-1/2"
              />
              <input
                id="user-search"
                className="!ps-9"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={tr("Search by name or email", "ابحث بالاسم أو البريد")}
                maxLength={100}
              />
            </div>
          </div>
          <Suspense fallback={<Loading />}>
            <UserList
              tab={tab}
              q={search.q ?? ""}
              page={Math.max(1, search.page ?? 1)}
              onPage={(page) => navigate({ to: ".", search: (prev) => ({ ...prev, page }) })}
            />
          </Suspense>
        </>
      )}
      <div className="mt-6">
        <Suspense fallback={<Loading />}>
          <InviteForm
            roles={["doctor", "student", "admin"]}
            title={tr("Invite a doctor, student or administrator", "دعوة طبيب أو طالب أو مدير")}
          />
        </Suspense>
      </div>
    </>
  );
}

function UserList({
  tab,
  q,
  page,
  onPage,
}: {
  tab: UserTab;
  q: string;
  page: number;
  onPage: (p: number) => void;
}) {
  const { tr } = useI18n();
  const { date, dateTime } = useDates();
  const load = useServerFn(listUsers);
  const { data } = useSuspenseQuery({
    queryKey: ["sa", "users", tab, q, page],
    queryFn: () => load({ data: { tab, q, page } }),
  });
  if (!data.users.length)
    return (
      <EmptyState
        title={tr("No accounts found", "لا توجد حسابات")}
        description={tr("Try another tab or a different search.", "جرّب تبويبًا آخر أو بحثًا مختلفًا.")}
      />
    );
  return (
    <>
      <DataTable
        head={[
          tr("Name", "الاسم"),
          tr("Email", "البريد الإلكتروني"),
          tr("Role", "الدور"),
          tr("Status", "الحالة"),
          tr("Registered", "تاريخ التسجيل"),
          tr("Last sign-in", "آخر دخول"),
          "",
        ]}
        min={860}
      >
        {data.users.map((u) => (
          <tr key={u.id}>
            <td className="font-semibold">
              {u.display_name || "—"}
              {u.self && <span className="muted ms-1 text-xs">({tr("you", "أنت")})</span>}
              {u.university && (
                <span className="muted block text-xs font-normal">{u.university}</span>
              )}
            </td>
            <td dir="ltr">{u.email}</td>
            <td>
              <RoleBadges roles={u.roles} />
            </td>
            <td>
              <AccountStatus status={u.status} />
            </td>
            <td>{date(u.created_at)}</td>
            <td>{u.last_login_at ? dateTime(u.last_login_at) : tr("Not yet", "لم يدخل بعد")}</td>
            <td className="text-end">
              <Link to="/admin/users/$id" params={{ id: u.id }} className="text-button">
                {tr("View profile", "عرض الملف")}
              </Link>
            </td>
          </tr>
        ))}
      </DataTable>
      <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={onPage} />
    </>
  );
}

function Invitations() {
  const { tr } = useI18n();
  const { date } = useDates();
  const roleName = useRoleName();
  const load = useServerFn(listInvitations);
  const { data } = useSuspenseQuery({ queryKey: ["sa", "invitations"], queryFn: () => load() });
  const resend = useAct(useServerFn(resendInvitation), [["sa"]], (r) => {
    import("sonner").then(({ toast }) =>
      toast.success(
        r.mail.sent
          ? tr("Invitation renewed and emailed.", "تم تجديد الدعوة وإرسالها.")
          : tr(
              "Invitation renewed. The email could not be sent from here; it works from the published app.",
              "تم تجديد الدعوة. تعذّر إرسال البريد من هنا؛ يعمل من التطبيق المنشور.",
            ),
      ),
    );
  });
  const revoke = useAct(
    useServerFn(revokeUserInvitation),
    [["sa"]],
    tr("Invitation revoked.", "تم إلغاء الدعوة."),
  );
  const open = data.filter((i) => i.status === "pending" || i.status === "expired");
  if (!open.length)
    return (
      <EmptyState
        title={tr("No pending invitations", "لا توجد دعوات معلّقة")}
        description={tr(
          "Invitations you send appear here until the person signs in.",
          "تظهر الدعوات هنا حتى يسجّل الشخص الدخول.",
        )}
      />
    );
  return (
    <DataTable
      head={[
        tr("Email", "البريد الإلكتروني"),
        tr("Role", "الدور"),
        tr("Status", "الحالة"),
        tr("Invited by", "الداعي"),
        tr("Expires", "تنتهي"),
        tr("Email sent", "أُرسل البريد"),
        "",
      ]}
      min={860}
    >
      {open.map((i) => (
        <tr key={i.id}>
          <td dir="ltr" className="font-semibold">
            {i.email}
          </td>
          <td>{roleName(i.role)}</td>
          <td>
            <AccountStatus status={i.status} />
          </td>
          <td>{i.inviter}</td>
          <td>{date(i.expires_at)}</td>
          <td>{i.email_sent_at ? date(i.email_sent_at) : tr("Not sent", "لم يُرسل")}</td>
          <td>
            <div className="flex justify-end gap-3">
              <button
                className="text-button"
                disabled={resend.isPending}
                onClick={() => resend.mutate({ id: i.id })}
              >
                {tr("Resend", "إعادة الإرسال")}
              </button>
              <button
                className="text-button"
                disabled={revoke.isPending}
                onClick={() => revoke.mutate({ id: i.id })}
              >
                {tr("Revoke", "إلغاء")}
              </button>
            </div>
          </td>
        </tr>
      ))}
    </DataTable>
  );
}
