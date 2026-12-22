import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useState } from "react";
import { z } from "zod";
import { EmptyState, Loading, PageHeading } from "@/components/clinical-shell";
import { DataTable, Pager, RolePage, privateHead, useDates } from "@/components/role-ui";
import { getAuditLog } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/admin/audit")({
  validateSearch: z.object({ q: z.string().optional(), page: z.number().optional() }),
  component: Page,
  head: privateHead(
    "Audit logs",
    "A permanent record of invitations, role changes, suspensions, assignments and case decisions.",
  ),
});

function Page() {
  const { tr } = useI18n();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [q, setQ] = useState(search.q ?? "");
  return (
    <RolePage title={tr("Audit logs", "سجل التدقيق")} need="super_admin">
      <PageHeading
        eyebrow={tr("ACCOUNTABILITY", "المساءلة")}
        title={tr("Audit logs", "سجل التدقيق")}
        description={tr(
          "Every sensitive action is recorded with who did it, to whom, when and why. Entries cannot be edited or deleted from the app.",
          "يُسجَّل كل إجراء حسّاس مع من نفّذه ولمن ومتى ولماذا. لا يمكن تعديل الإدخالات أو حذفها من التطبيق.",
        )}
      />
      <form
        className="mb-4 flex max-w-md items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ to: ".", search: q ? { q } : {} });
        }}
      >
        <div className="field flex-1">
          <label htmlFor="audit-q" className="sr-only">
            {tr("Search the log", "ابحث في السجل")}
          </label>
          <input
            id="audit-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tr("Search action, person or note", "ابحث عن إجراء أو شخص أو ملاحظة")}
            maxLength={100}
          />
        </div>
        <button className="outlined-button">{tr("Search", "بحث")}</button>
      </form>
      <Suspense fallback={<Loading />}>
        <Log
          q={search.q ?? ""}
          page={Math.max(1, search.page ?? 1)}
          onPage={(page) => navigate({ to: ".", search: (prev) => ({ ...prev, page }) })}
        />
      </Suspense>
    </RolePage>
  );
}

function Log({ q, page, onPage }: { q: string; page: number; onPage: (p: number) => void }) {
  const { tr } = useI18n();
  const { dateTime } = useDates();
  const load = useServerFn(getAuditLog);
  const { data } = useSuspenseQuery({
    queryKey: ["sa", "audit", q, page],
    queryFn: () => load({ data: { q, page } }),
  });
  if (!data.entries.length)
    return (
      <EmptyState
        title={tr("No entries", "لا إدخالات")}
        description={tr("Nothing matches this search.", "لا شيء يطابق هذا البحث.")}
      />
    );
  return (
    <>
      <DataTable
        head={[
          tr("When", "متى"),
          tr("Who", "من"),
          tr("Action", "الإجراء"),
          tr("Target", "الهدف"),
          tr("Reason or notes", "السبب أو الملاحظات"),
        ]}
        min={860}
      >
        {data.entries.map((l) => (
          <tr key={l.id}>
            <td className="whitespace-nowrap">{dateTime(l.created_at)}</td>
            <td>{l.actor}</td>
            <td>
              <code className="text-xs">{l.action}</code>
            </td>
            <td>{l.target_label || l.target_type || "—"}</td>
            <td className="muted">{l.notes || "—"}</td>
          </tr>
        ))}
      </DataTable>
      <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={onPage} />
    </>
  );
}
