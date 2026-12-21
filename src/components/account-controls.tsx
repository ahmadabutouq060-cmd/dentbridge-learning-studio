import { Link, useRouter } from "@tanstack/react-router";
import { LogOut, Settings2 } from "lucide-react";
import { toast } from "sonner";

import { useClinicalAuth } from "@/hooks/use-clinical-auth";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";

/** Manage account and Sign out for the sidebar. Renders nothing while signed out. */
export function AccountControls() {
  const { tr } = useI18n();
  const { user } = useClinicalAuth();
  const router = useRouter();
  if (!user) return null;

  return (
    <>
      <Link to="/profile" aria-label={tr("Manage account", "إدارة الحساب")} title={tr("Manage account", "إدارة الحساب")}>
        <Settings2 size={17} />
      </Link>
      <button
        type="button"
        aria-label={tr("Sign out", "تسجيل الخروج")}
        title={tr("Sign out", "تسجيل الخروج")}
        onClick={() => {
          void supabase.auth.signOut().then(async (result) => {
            if (result.error) {
              toast.error(tr("Could not sign out. Please try again.", "تعذّر تسجيل الخروج. حاول مرة أخرى."));
              return;
            }
            await router.invalidate();
            await router.navigate({ to: "/" });
          });
        }}
      >
        <LogOut size={17} className="flip-rtl" />
      </button>
    </>
  );
}
