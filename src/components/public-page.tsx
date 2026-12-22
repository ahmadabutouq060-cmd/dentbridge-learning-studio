import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SiteLinks } from "./site-links";
import { Brand } from "./brand";
import { LanguageToggle } from "./clinical-shell";
import { useI18n } from "@/lib/i18n";

export function PublicPage({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const { tr } = useI18n();
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-b border-border px-5 py-3">
        <Brand />
        <div className="flex items-center gap-3">
          <LanguageToggle />
          <Link to="/login" className="primary-button">
            {tr("Sign in", "تسجيل الدخول")}
          </Link>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-4xl px-5 py-12">
        <Link to="/" className="text-button">
          {tr("Back to home", "العودة إلى الرئيسية")}
        </Link>
        <h1 className="mt-6 font-heading text-3xl font-bold">{title}</h1>
        <p className="muted mt-3 max-w-3xl">{description}</p>
        <div className="mt-8 grid gap-6">{children}</div>
      </main>
      <footer className="muted mx-auto max-w-6xl border-t border-border px-5 py-6 text-sm">
        <SiteLinks />
      </footer>
    </div>
  );
}
