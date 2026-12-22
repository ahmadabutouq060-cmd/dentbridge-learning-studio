import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { authMessage } from "@/lib/auth-messages";
import { SiteLinks } from "@/components/site-links";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { LanguageToggle } from "@/components/clinical-shell";
import { useClinicalAuth } from "@/hooks/use-clinical-auth";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { homeFor, meta } from "@/lib/clinical";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({
    error: z.string().optional(),
    error_description: z.string().optional(),
  }),
  component: Login,
  head: () =>
    meta(
      "Sign in",
      "Sign in to DENTBRIDGE or create a student account to practise with AI virtual dental patients.",
    ),
});

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function Login() {
  const { tr, lang } = useI18n();
  const search = Route.useSearch();
  const { user, account, accountError } = useClinicalAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (user && account && !account.suspended) void nav({ to: homeFor(account.roles) });
  }, [user, account, nav]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (mode === "reset") {
        const result = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error) throw result.error;
        setMessage(
          tr(
            "Check your email for a link to choose a new password.",
            "تحقق من بريدك للحصول على رابط لاختيار كلمة مرور جديدة.",
          ),
        );
      } else if (mode === "signup") {
        const result = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (result.error) throw result.error;
        if (!result.data.session)
          setMessage(
            tr(
              "Check your email to verify your account before signing in.",
              "تحقق من بريدك لتأكيد حسابك قبل تسجيل الدخول.",
            ),
          );
      } else {
        const result = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (result.error) throw result.error;
      }
    } catch (failure) {
      setError(authMessage(failure, lang));
    } finally {
      setBusy(false);
    }
  }
  async function social(provider: "google" | "lovable") {
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: `${window.location.origin}/auth/callback`,
      });
      if (result.error) throw result.error;
    } catch {
      setError(
        tr("Sign-in did not complete. Please try again.", "لم يكتمل تسجيل الدخول. حاول مرة أخرى."),
      );
    }
  }
  return (
    <div className="auth-layout">
      <div className="auth-card">
        <div className="mb-2 flex justify-end">
          <LanguageToggle />
        </div>
        <Brand />
        <h1>{tr("Welcome to DENTBRIDGE", "أهلًا بك في DENTBRIDGE")}</h1>
        <p>
          {tr(
            "Sign in with your email and password or with Google. New students create an account with their university email.",
            "سجّل الدخول ببريدك وكلمة المرور أو عبر Google. الطلاب الجدد ينشئون حسابًا ببريدهم الجامعي.",
          )}
        </p>
        {(error || search.error || accountError) && (
          <div role="alert" className="error-message">
            {error ??
              accountError ??
              search.error_description ??
              tr("Sign-in did not complete.", "لم يكتمل تسجيل الدخول.")}
          </div>
        )}
        {account?.suspended && (
          <div role="alert" className="error-message">
            {tr(
              "This account has been suspended. Contact your administrator.",
              "تم تعليق هذا الحساب. تواصل مع المدير.",
            )}
          </div>
        )}
        {message && (
          <div role="status" className="card mt-4">
            {message}
          </div>
        )}
        <form onSubmit={submit} className="mt-5 grid gap-3">
          <label className="grid gap-1 text-sm">
            {tr("Email", "البريد الإلكتروني")}
            <input
              className="input"
              type="email"
              dir="ltr"
              autoCapitalize="none"
              spellCheck={false}
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {mode !== "reset" && (
            <label className="grid gap-1 text-sm">
              {tr("Password", "كلمة المرور")}
              <input
                className="input"
                type="password"
                minLength={8}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          <button type="submit" disabled={busy} className="primary-button justify-center">
            {busy
              ? tr("Please wait…", "يرجى الانتظار…")
              : mode === "signup"
                ? tr("Create student account", "إنشاء حساب طالب")
                : mode === "reset"
                  ? tr("Send password reset link", "إرسال رابط إعادة التعيين")
                  : tr("Sign in", "تسجيل الدخول")}
          </button>
          <button
            type="button"
            className="outlined-button justify-center"
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setMessage(null);
              setError(null);
            }}
          >
            {mode === "signin"
              ? tr("Create student account", "إنشاء حساب طالب")
              : tr("Back to sign in", "العودة لتسجيل الدخول")}
          </button>
          {mode === "signin" && (
            <button type="button" className="text-sm text-primary" onClick={() => setMode("reset")}>
              {tr("Forgot password?", "نسيت كلمة المرور؟")}
            </button>
          )}
        </form>
        {mode !== "reset" && (
          <div className="mt-5 grid gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full gap-2.5 px-3 font-medium"
              style={{ background: "#FFFFFF", borderColor: "#747775", color: "#1F1F1F" }}
              onClick={() => void social("google")}
            >
              <GoogleMark />
              {tr("Continue with Google", "المتابعة مع Google")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              onClick={() => void social("lovable")}
            >
              <LovableMark />
              {tr("Continue with Lovable", "المتابعة مع Lovable")}
            </Button>
          </div>
        )}
        <p className="muted mt-4 text-xs">
          {tr(
            "Signing in does not create an account. If this is your first visit, choose Create student account and verify your email.",
            "تسجيل الدخول لا ينشئ حسابًا. إذا كانت هذه زيارتك الأولى فاختر إنشاء حساب طالب ثم أكّد بريدك.",
          )}
        </p>
        <p className="muted mt-5 text-sm">
          {tr(
            "Every new account starts as a student. Doctors are invited by the Super Admin and receive their role after signing in with the invited email address.",
            "كل حساب جديد يبدأ كطالب. الأطباء يدعوهم المدير العام ويحصلون على دورهم بعد تسجيل الدخول بالبريد المدعوّ.",
          )}
        </p>
        <div className="muted mt-5 text-xs">
          <SiteLinks />
        </div>
        <Link to="/" className="auth-back">
          {tr("Back to home", "العودة إلى الرئيسية")}
        </Link>
      </div>
    </div>
  );
}
