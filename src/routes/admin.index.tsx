import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeading, Stat } from "@/components/clinical-shell";
import { RolePage, Section, privateHead, useDates } from "@/components/role-ui";
import { getAdminHome } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/admin/")({
  component: Page,
  head: privateHead(
    "Super Admin overview",
    "Platform totals for DENTBRIDGE: students, doctors, clinical cases, reviews and encounters.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Super Admin", "المدير العام")} need="super_admin">
      <Overview />
    </RolePage>
  );
}

function Overview() {
  const { tr } = useI18n();
  const { dateTime } = useDates();
  const load = useServerFn(getAdminHome);
  const { data } = useSuspenseQuery({ queryKey: ["sa", "home"], queryFn: () => load() });
  return (
    <>
      <PageHeading
        eyebrow={tr("PLATFORM OWNER", "مالك المنصة")}
        title={tr("Platform overview", "نظرة عامة على المنصة")}
        description={tr(
          "Everything on DENTBRIDGE at a glance. Every change you make here is recorded in the audit log.",
          "كل ما في DENTBRIDGE في لمحة. كل تغيير تجريه هنا يُسجَّل في سجل التدقيق.",
        )}
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={tr("REGISTERED STUDENTS", "الطلاب المسجّلون")} value={data.students} />
        <Stat
          label={tr("DOCTORS", "الأطباء")}
          value={data.doctors}
          hint={tr(
            `${data.pendingInvitations} invitations pending`,
            `${data.pendingInvitations} دعوات معلّقة`,
          )}
        />
        <Stat
          label={tr("CLINICAL CASES", "الحالات السريرية")}
          value={data.cases}
          hint={tr(`${data.published} published`, `${data.published} منشورة`)}
        />
        <Stat
          label={tr("PENDING CASE REVIEWS", "حالات بانتظار المراجعة")}
          value={data.pendingReviews}
        />
        <Stat label={tr("CLINICAL ENCOUNTERS", "المقابلات السريرية")} value={data.encounters} />
        <Stat label={tr("COMPLETED ENCOUNTERS", "مقابلات مكتملة")} value={data.completed} />
        <Stat label={tr("ADMINISTRATORS", "المديرون")} value={data.admins} />
        <Stat label={tr("SUSPENDED ACCOUNTS", "حسابات موقوفة")} value={data.suspended} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Section
          title={tr("Platform activity", "نشاط المنصة")}
          description={tr(
            "Encounters started each day over the last two weeks.",
            "المقابلات التي بدأت كل يوم خلال الأسبوعين الماضيين.",
          )}
        >
          <div className="h-56" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.activity}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="day"
                  tickFormatter={(d: string) => d.slice(5)}
                  tick={{ fontSize: 11 }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={28} />
                <Tooltip />
                <Bar dataKey="encounters" fill="var(--primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
        <Section
          title={tr("Recent administrative activity", "أحدث النشاط الإداري")}
          action={
            <Link to="/admin/audit" className="text-button">
              {tr("Open audit log", "فتح سجل التدقيق")}
            </Link>
          }
        >
          {data.recent.length ? (
            <ul className="grid gap-3 text-sm">
              {data.recent.map((r) => (
                <li key={r.id} className="min-w-0">
                  <strong className="block truncate">
                    {r.action} · {r.target_label || "—"}
                  </strong>
                  <span className="muted block truncate text-xs">
                    {r.actor} · {dateTime(r.created_at)}
                    {r.notes ? ` · ${r.notes}` : ""}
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
