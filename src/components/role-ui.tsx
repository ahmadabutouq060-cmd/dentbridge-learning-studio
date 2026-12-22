import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { AccountGate, ClinicalShell } from "@/components/clinical-shell";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { meta } from "@/lib/clinical";
import { useI18n } from "@/lib/i18n";

/** Private pages are kept out of search results. */
export const privateHead = (title: string, description: string) => () => ({
  meta: [...meta(title, description).meta, { name: "robots", content: "noindex" }],
});

export function RolePage({
  title,
  need,
  children,
}: {
  title: string;
  need?: "doctor" | "admin" | "super_admin";
  children: ReactNode;
}) {
  return (
    <ClinicalShell title={title}>
      {need ? (
        <AccountGate need={need}>{children}</AccountGate>
      ) : (
        <AccountGate>{children}</AccountGate>
      )}
    </ClinicalShell>
  );
}

export function useDates() {
  const { lang } = useI18n();
  const locale = lang === "ar" ? "ar" : "en-GB";
  return {
    date: (iso: string | null | undefined) =>
      iso ? new Date(iso).toLocaleDateString(locale, { dateStyle: "medium" }) : "—",
    dateTime: (iso: string | null | undefined) =>
      iso ? new Date(iso).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : "—",
  };
}

export function useRoleName() {
  const { tr } = useI18n();
  return (r: string) =>
    r === "super_admin"
      ? tr("Super Admin", "المدير العام")
      : r === "admin"
        ? tr("Administrator", "مدير")
        : r === "doctor"
          ? tr("Doctor", "طبيب")
          : tr("Student", "طالب");
}

export function RoleBadges({ roles }: { roles: readonly string[] }) {
  const name = useRoleName();
  return (
    <div className="flex flex-wrap gap-1.5">
      {(roles.length ? roles : ["student"]).map((r) => (
        <span key={r} className={`status-badge ${r === "student" ? "neutral" : "approved"}`}>
          {name(r)}
        </span>
      ))}
    </div>
  );
}

export function AccountStatus({ status }: { status: string }) {
  const { tr } = useI18n();
  const map: Record<string, [string, string]> = {
    active: ["approved", tr("Active", "نشط")],
    suspended: ["danger", tr("Suspended", "موقوف")],
    invitation_pending: ["pending", tr("Invitation pending", "دعوة معلّقة")],
    pending: ["pending", tr("Invitation pending", "دعوة معلّقة")],
    invitation_expired: ["neutral", tr("Invitation expired", "دعوة منتهية")],
    expired: ["neutral", tr("Invitation expired", "دعوة منتهية")],
    accepted: ["approved", tr("Accepted", "مقبولة")],
    revoked: ["neutral", tr("Revoked", "ملغاة")],
  };
  const [cls, label] = map[status] ?? ["neutral", status];
  return <span className={`status-badge ${cls}`}>{label}</span>;
}

export function DataTable({
  head,
  children,
  min = 640,
}: {
  head: string[];
  children: ReactNode;
  min?: number;
}) {
  return (
    <div className="card overflow-x-auto p-0">
      <table className="w-full text-sm" style={{ minWidth: min }}>
        <thead>
          <tr className="muted border-b border-border text-xs">
            {head.map((h, i) => (
              <th key={i} className="px-5 py-3 text-start font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:px-5 [&_td]:py-3 [&_tr]:border-b [&_tr]:border-border [&_tr:last-child]:border-0">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({
  page,
  total,
  pageSize,
  onPage,
}: {
  page: number;
  total: number;
  pageSize: number;
  onPage: (p: number) => void;
}) {
  const { tr } = useI18n();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-sm">
      <span className="muted">
        {tr(
          `Page ${page} of ${pages} · ${total} in total`,
          `الصفحة ${page} من ${pages} · المجموع ${total}`,
        )}
      </span>
      <div className="flex gap-2">
        <button className="outlined-button" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {tr("Previous", "السابق")}
        </button>
        <button
          className="outlined-button"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          {tr("Next", "التالي")}
        </button>
      </div>
    </div>
  );
}

/** A server action that refreshes the lists it changes and reports the outcome. */
export function useAct<I, O>(
  fn: (input: { data: I }) => Promise<O>,
  keys: string[][],
  done?: string | ((result: O) => void),
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: I) => fn({ data }),
    onSuccess: async (result) => {
      await Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey })));
      if (typeof done === "string") toast.success(done);
      else done?.(result);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Sensitive actions ask for a reason, which is stored in the audit log. */
export function ReasonDialog({
  trigger,
  title,
  description,
  confirm,
  danger,
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  confirm: string;
  danger?: boolean;
  onConfirm: (reason: string) => void;
}) {
  const { tr } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="field">
          <label htmlFor="reason">
            {tr("Reason (kept in the audit log)", "السبب (يُحفظ في سجل التدقيق)")}
          </label>
          <textarea
            id="reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={1000}
          />
        </div>
        <DialogFooter>
          <button className="outlined-button" onClick={() => setOpen(false)}>
            {tr("Cancel", "إلغاء")}
          </button>
          <button
            className={danger ? "danger-button" : "primary-button"}
            disabled={reason.trim().length < 3}
            onClick={() => {
              onConfirm(reason.trim());
              setOpen(false);
              setReason("");
            }}
          >
            {confirm}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function Section({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string | undefined;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h2 className="card-title">{title}</h2>
          {description && <p className="muted mt-1 text-sm">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}
