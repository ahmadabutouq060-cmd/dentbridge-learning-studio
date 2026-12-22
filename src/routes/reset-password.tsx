import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { meta } from "@/lib/clinical";
import { useI18n } from "@/lib/i18n";
export const Route = createFileRoute("/reset-password")({
  component: ResetPassword,
  head: () =>
    meta(
      "Choose a new password",
      "Set a new DENTBRIDGE password from your verified recovery link.",
    ),
});
function ResetPassword() {
  const { tr } = useI18n();
  const [valid, setValid] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const type = new URLSearchParams(window.location.hash.slice(1)).get("type");
    const recovery = type === "recovery" || type === "invite";
    if (recovery)
      void supabase.auth.getSession().then(({ data }) => setValid(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && recovery)) && session)
        setValid(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setValid(false);
      setMessage(
        tr(
          "Password updated. You can now sign in.",
          "تم تحديث كلمة المرور. يمكنك الآن تسجيل الدخول.",
        ),
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : tr("Could not update password.", "تعذّر تحديث كلمة المرور."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout">
      <div className="auth-card">
        <h1>{tr("Choose a new password", "اختر كلمة مرور جديدة")}</h1>
        {valid ? (
          <form onSubmit={submit} className="mt-5 grid gap-3">
            <label className="grid gap-2">
              {tr("New password", "كلمة المرور الجديدة")}
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button className="primary-button" disabled={busy}>
              {busy
                ? tr("Saving…", "جارٍ الحفظ…")
                : tr("Save new password", "حفظ كلمة المرور الجديدة")}
            </button>
          </form>
        ) : (
          <p>
            {message ||
              tr(
                "Open the password reset link sent to your email. For an existing imported account, request this link from Sign in → Forgot password.",
                "افتح رابط إعادة تعيين كلمة المرور المرسل إلى بريدك. لحساب مستورد، اطلب الرابط من تسجيل الدخول ← نسيت كلمة المرور.",
              )}
          </p>
        )}
        {valid && message && <p role="alert">{message}</p>}
        <Link to="/login" className="auth-back">
          {tr("Back to sign in", "العودة لتسجيل الدخول")}
        </Link>
      </div>
    </div>
  );
}
