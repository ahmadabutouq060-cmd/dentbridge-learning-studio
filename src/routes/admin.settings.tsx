import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PageHeading } from "@/components/clinical-shell";
import { RolePage, Section, privateHead, useAct } from "@/components/role-ui";
import { Switch } from "@/components/ui/switch";
import { getPlatformSettings, savePlatformSettings } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/admin/settings")({
  component: Page,
  head: privateHead(
    "Platform settings",
    "Control student registration and how long invitations stay valid.",
  ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <RolePage title={tr("Platform settings", "إعدادات المنصة")} need="super_admin">
      <Settings />
    </RolePage>
  );
}

function Settings() {
  const { tr } = useI18n();
  const load = useServerFn(getPlatformSettings);
  const { data } = useSuspenseQuery({ queryKey: ["sa", "settings"], queryFn: () => load() });
  const [open, setOpen] = useState(data.student_signup_open);
  const [days, setDays] = useState(data.invitation_expiry_days);
  const save = useAct(
    useServerFn(savePlatformSettings),
    [["sa"]],
    tr("Settings saved.", "تم حفظ الإعدادات."),
  );
  return (
    <>
      <PageHeading
        eyebrow={tr("PLATFORM", "المنصة")}
        title={tr("Platform settings", "إعدادات المنصة")}
        description={tr(
          "Only the Super Admin can see or change these.",
          "المدير العام وحده يرى هذه الإعدادات ويغيّرها.",
        )}
      />
      <div className="max-w-2xl">
        <Section title={tr("Registration and invitations", "التسجيل والدعوات")}>
          <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 text-sm">
            <span>
              <strong className="block">
                {tr("Open student registration", "فتح تسجيل الطلاب")}
              </strong>
              <span className="muted">
                {tr(
                  "When off, only invited people can create an account. New accounts always start as students.",
                  "عند الإيقاف، المدعوّون فقط ينشئون حسابًا. الحسابات الجديدة تبدأ دائمًا كطلاب.",
                )}
              </span>
            </span>
            <Switch
              checked={open}
              onCheckedChange={setOpen}
              aria-label={tr("Open student registration", "فتح تسجيل الطلاب")}
            />
          </label>
          <div className="field mt-5 max-w-xs">
            <label htmlFor="expiry">
              {tr("Invitations expire after (days)", "تنتهي الدعوات بعد (أيام)")}
            </label>
            <input
              id="expiry"
              type="number"
              min={1}
              max={90}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            />
          </div>
          <button
            className="primary-button mt-5"
            disabled={save.isPending || !(days >= 1 && days <= 90)}
            onClick={() =>
              save.mutate({ student_signup_open: open, invitation_expiry_days: Math.round(days) })
            }
          >
            {tr("Save settings", "حفظ الإعدادات")}
          </button>
        </Section>
      </div>
    </>
  );
}
