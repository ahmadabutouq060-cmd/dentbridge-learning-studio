import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { EmptyState, PageHeading } from "@/components/clinical-shell";
import { RolePage, Section, privateHead } from "@/components/role-ui";
import { getMyGroups } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/doctor/groups")({
  component: Page,
  head: privateHead("My clinical groups", "The clinical groups you teach and their students."),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("My clinical groups", "مجموعاتي السريرية")} need="doctor">
      <PageHeading
        eyebrow={tr("CLINICAL GROUPS", "المجموعات السريرية")}
        title={tr("My clinical groups", "مجموعاتي السريرية")}
        description={tr(
          "Groups are created and filled by the Super Admin.",
          "المدير العام ينشئ المجموعات ويضيف أعضاءها.",
        )}
      />
      <Groups />
    </RolePage>
  );
}

function Groups() {
  const { tr } = useI18n();
  const load = useServerFn(getMyGroups);
  const { data } = useSuspenseQuery({ queryKey: ["doctor", "groups"], queryFn: () => load() });
  if (!data.length)
    return (
      <EmptyState
        title={tr("You are not in a group yet", "لست في مجموعة بعد")}
        description={tr(
          "Ask the Super Admin to add you to a clinical group.",
          "اطلب من المدير العام إضافتك إلى مجموعة سريرية.",
        )}
      />
    );
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {data.map((g) => (
        <Section key={g.id} title={g.name} description={g.description}>
          <span className="eyebrow">{tr("STUDENTS", "الطلاب")}</span>
          <ul className="mt-2 grid gap-1.5 text-sm">
            {g.members
              .filter((m) => m.role === "student")
              .map((m) => (
                <li key={m.id}>
                  <Link
                    to="/doctor/students/$id"
                    params={{ id: m.id }}
                    className="font-semibold hover:underline"
                  >
                    {m.name}
                  </Link>
                </li>
              ))}
            {!g.members.some((m) => m.role === "student") && (
              <li className="muted">{tr("No students yet", "لا طلاب بعد")}</li>
            )}
          </ul>
          <p className="muted mt-4 text-xs">
            {tr("Doctors: ", "الأطباء: ")}
            {g.members
              .filter((m) => m.role === "doctor")
              .map((m) => m.name)
              .join(" · ")}
          </p>
        </Section>
      ))}
    </div>
  );
}
