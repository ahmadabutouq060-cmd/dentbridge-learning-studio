import { Link, linkOptions, useRouterState, type LinkProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  FileText,
  GraduationCap,
  History,
  Languages,
  LayoutDashboard,
  ListChecks,
  type LucideIcon,
  Menu,
  MessageSquare,
  Network,
  PenSquare,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TrendingUp,
  Trophy,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { Suspense, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Brand } from "@/components/brand";
import { SiteLinks } from "@/components/site-links";
import { useClinicalAuth } from "@/hooks/use-clinical-auth";
import { AccountControls } from "@/components/account-controls";
import { primaryRole } from "@/lib/clinical";
import { joinUniversity } from "@/lib/dentbridge.functions";
import { useI18n } from "@/lib/i18n";

export function LanguageToggle() {
  const { lang, setLang, tr } = useI18n();
  return (
    <button
      type="button"
      className="outlined-button"
      style={{ padding: "8px 12px", minHeight: 36 }}
      onClick={() => setLang(lang === "ar" ? "en" : "ar")}
      aria-label={tr("Switch to Arabic", "التبديل إلى الإنجليزية")}
    >
      <Languages size={16} />
      {lang === "ar" ? "English" : "العربية"}
    </button>
  );
}

type NavItem = { link: LinkProps; label: string; icon: LucideIcon; exact?: boolean };

export function ClinicalShell({ children, title }: { children: ReactNode; title: string }) {
  const { user, account, accountLoading, loading } = useClinicalAuth();
  const { tr } = useI18n();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const kind = account ? primaryRole(account.roles) : "student";
  const student: NavItem[] = [
    {
      link: linkOptions({ to: "/dashboard" }),
      label: tr("My dashboard", "لوحتي"),
      icon: LayoutDashboard,
      exact: true,
    },
    {
      link: linkOptions({ to: "/cases" }),
      label: tr("Clinical case library", "مكتبة الحالات السريرية"),
      icon: BookOpen,
    },
    {
      link: linkOptions({ to: "/patient" }),
      label: tr("Virtual patient", "المريض الافتراضي"),
      icon: MessageSquare,
    },
    {
      link: linkOptions({ to: "/history" }),
      label: tr("My encounters", "مقابلاتي"),
      icon: History,
    },
    {
      link: linkOptions({ to: "/assessments" }),
      label: tr("My assessments", "تقييماتي"),
      icon: ClipboardCheck,
    },
    { link: linkOptions({ to: "/progress" }), label: tr("My progress", "تقدّمي"), icon: TrendingUp },
    {
      link: linkOptions({ to: "/assistant" }),
      label: tr("AI study assistant", "مساعد الدراسة الذكي"),
      icon: Sparkles,
    },
    { link: linkOptions({ to: "/groups" }), label: tr("My groups", "مجموعاتي"), icon: Users },
    {
      link: linkOptions({ to: "/achievements" }),
      label: tr("Achievements", "الإنجازات"),
      icon: Award,
    },
  ];
  const doctor: NavItem[] = [
    {
      link: linkOptions({ to: "/doctor" }),
      label: tr("Overview", "نظرة عامة"),
      icon: LayoutDashboard,
      exact: true,
    },
    {
      link: linkOptions({ to: "/doctor/students" }),
      label: tr("My students", "طلابي"),
      icon: GraduationCap,
    },
    {
      link: linkOptions({ to: "/doctor/groups" }),
      label: tr("My clinical groups", "مجموعاتي السريرية"),
      icon: Users,
    },
    {
      link: linkOptions({ to: "/review" }),
      label: tr("Clinical cases", "الحالات السريرية"),
      icon: BookOpen,
      exact: true,
    },
    {
      link: linkOptions({ to: "/review/$id", params: { id: "new" } }),
      label: tr("Case builder", "منشئ الحالات"),
      icon: PenSquare,
      exact: true,
    },
    {
      link: linkOptions({ to: "/doctor/reviews" }),
      label: tr("Pending reviews", "مراجعات معلّقة"),
      icon: ShieldCheck,
    },
    {
      link: linkOptions({ to: "/doctor/assessments" }),
      label: tr("Assessments", "التقييمات"),
      icon: ClipboardCheck,
    },
    {
      link: linkOptions({ to: "/doctor/handover" }),
      label: tr("Handover summaries", "ملخصات التسليم"),
      icon: FileText,
    },
    {
      link: linkOptions({ to: "/doctor/assignments" }),
      label: tr("Assignments", "الواجبات"),
      icon: ListChecks,
    },
    {
      link: linkOptions({ to: "/doctor/challenges" }),
      label: tr("Challenges", "التحدّيات"),
      icon: Trophy,
    },
    {
      link: linkOptions({ to: "/doctor/calendar" }),
      label: tr("Calendar", "التقويم"),
      icon: CalendarDays,
    },
    ...(account?.isAdmin && kind !== "super_admin"
      ? [
          {
            link: linkOptions({ to: "/university" }),
            label: tr("University", "الجامعة"),
            icon: Building2,
          },
        ]
      : []),
  ];
  const superAdmin: NavItem[] = [
    {
      link: linkOptions({ to: "/admin" }),
      label: tr("Overview", "نظرة عامة"),
      icon: LayoutDashboard,
      exact: true,
    },
    {
      link: linkOptions({ to: "/admin/users" }),
      label: tr("User management", "إدارة المستخدمين"),
      icon: Users,
    },
    {
      link: linkOptions({ to: "/admin/doctors" }),
      label: tr("Doctors", "الأطباء"),
      icon: Stethoscope,
    },
    {
      link: linkOptions({ to: "/admin/students" }),
      label: tr("Students", "الطلاب"),
      icon: GraduationCap,
    },
    {
      link: linkOptions({ to: "/review" }),
      label: tr("Clinical cases", "الحالات السريرية"),
      icon: BookOpen,
    },
    {
      link: linkOptions({ to: "/admin/approvals" }),
      label: tr("Case approvals", "اعتماد الحالات"),
      icon: ShieldCheck,
    },
    {
      link: linkOptions({ to: "/admin/universities" }),
      label: tr("Universities", "الجامعات"),
      icon: Building2,
    },
    {
      link: linkOptions({ to: "/admin/groups" }),
      label: tr("Clinical groups", "المجموعات السريرية"),
      icon: Network,
    },
    {
      link: linkOptions({ to: "/admin/analytics" }),
      label: tr("Analytics", "التحليلات"),
      icon: BarChart3,
    },
    {
      link: linkOptions({ to: "/admin/audit" }),
      label: tr("Audit logs", "سجل التدقيق"),
      icon: ScrollText,
    },
    {
      link: linkOptions({ to: "/admin/settings" }),
      label: tr("Platform settings", "إعدادات المنصة"),
      icon: Settings,
    },
  ];
  // Only the items the signed-in role may use are shown; the pages and the server check the role again.
  const nav = kind === "super_admin" ? superAdmin : kind === "student" ? student : doctor;
  const target = (n: NavItem) => (n.link.to === "/review/$id" ? "/review/new" : String(n.link.to));
  const isActive = (n: NavItem) =>
    n.exact
      ? path === target(n) || path === `${target(n)}/`
      : path.startsWith(target(n)) && !(target(n) === "/review" && path === "/review/new");
  const role =
    kind === "super_admin"
      ? tr("Super Admin", "المدير العام")
      : kind === "admin"
        ? tr("University administrator", "مدير الجامعة")
        : kind === "doctor"
          ? tr("Doctor", "طبيب")
          : tr("Student", "طالب");
  const section =
    kind === "super_admin"
      ? tr("PLATFORM", "المنصة")
      : kind === "student"
        ? tr("LEARNING", "التعلّم")
        : tr("TEACHING", "التدريس");
  return (
    <div className="app-layout">
      {open && (
        <button
          aria-label={tr("Close navigation", "إغلاق القائمة")}
          className="fixed inset-0 z-20 bg-foreground/20 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={`side-panel ${open ? "is-open" : ""}`}>
        <Brand to="/dashboard" />
        <div className="workspace-label">{section}</div>
        <nav className="min-h-0 overflow-y-auto">
          {!(loading || accountLoading) &&
            nav.map((n) => (
              <Link
                key={target(n)}
                {...n.link}
                activeProps={{}}
                onClick={() => setOpen(false)}
                className={`nav-item ${isActive(n) ? "active" : ""}`}
              >
                <n.icon size={19} />
                {n.label}
                {isActive(n) && <span className="nav-dot" />}
              </Link>
            ))}
          <div className="nav-divider" />
          <Link
            to="/profile"
            activeProps={{}}
            onClick={() => setOpen(false)}
            className={`nav-item ${path === "/profile" ? "active" : ""}`}
          >
            <UserRound size={19} />
            {tr("My profile", "ملفي الشخصي")}
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <span className="avatar">
              {(account?.profile.display_name || user?.email || "S").slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <strong className="truncate">
                {user
                  ? account?.profile.display_name || user.name || user.email
                  : tr("Not signed in", "غير مسجّل")}
              </strong>
              <small className="truncate">
                {user
                  ? `${role}${account?.university ? ` · ${account.university.name}` : ""}`
                  : tr("Sign in to save your progress", "سجّل الدخول لحفظ تقدّمك")}
              </small>
            </div>
            {user ? (
              <AccountControls />
            ) : (
              <Link to="/login" aria-label={tr("Sign in", "تسجيل الدخول")}>
                <ChevronRight size={17} className="flip-rtl" />
              </Link>
            )}
          </div>
        </div>
      </aside>
      <div className="main-panel min-w-0">
        <header className="topbar">
          <div className="breadcrumbs min-w-0">
            <button
              className="mobile-menu"
              aria-label={tr("Open navigation", "فتح القائمة")}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
            <strong className="truncate">{title}</strong>
          </div>
          <div className="topbar-right">
            <span className="educational-tag">
              <span />
              {tr("Educational simulation", "محاكاة تعليمية")}
            </span>
            <LanguageToggle />
          </div>
        </header>
        <main className="page-content">
          <Suspense fallback={<Loading />}>{children}</Suspense>
        </main>
        <footer className="page-footer flex-wrap gap-3">
          <SiteLinks />
          <span>
            DENTBRIDGE · {tr("Learn. Practice. Diagnose. Improve.", "تعلّم. تدرّب. شخّص. تطوّر.")}
          </span>
          <span>
            {tr(
              "Simulated patients for learning. Not for clinical decision-making.",
              "مرضى افتراضيون للتعلّم، وليس لاتخاذ قرارات علاجية.",
            )}
          </span>
        </footer>
      </div>
    </div>
  );
}

export function Loading({ label }: { label?: string }) {
  const { tr } = useI18n();
  return (
    <div className="loading-state" role="status">
      <span className="spinner" />
      {label ?? tr("Loading…", "جارٍ التحميل…")}
    </div>
  );
}

function JoinUniversity() {
  const { tr } = useI18n();
  const { refreshAccount } = useClinicalAuth();
  const [code, setCode] = useState("");
  const join = useServerFn(joinUniversity);
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: join,
    onSuccess: async (uni) => {
      toast.success(tr(`You joined ${uni.name}.`, `انضممت إلى ${uni.name}.`));
      await refreshAccount();
      await qc.invalidateQueries();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <div className="account-prompt panel">
      <span className="round-icon">
        <Building2 />
      </span>
      <h2>{tr("Join your university", "انضم إلى جامعتك")}</h2>
      <p>
        {tr(
          "Enter the university code your instructor gave you. Cases, attempts and results are kept separate for each university.",
          "أدخل رمز الجامعة الذي أعطاك إياه مدرّسك. الحالات والمحاولات والنتائج محفوظة بشكل منفصل لكل جامعة.",
        )}
      </p>
      <form
        className="mx-auto flex max-w-sm flex-col gap-3 sm:flex-row"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          m.mutate({ data: { code } });
        }}
      >
        <div className="field flex-1">
          <label htmlFor="join-code" className="sr-only">
            {tr("University code", "رمز الجامعة")}
          </label>
          <input
            id="join-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ""))}
            placeholder={tr("University code", "رمز الجامعة")}
            minLength={4}
            maxLength={20}
            required
            dir="ltr"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            aria-describedby="join-code-help"
          />
          <span id="join-code-help" className="muted text-xs sm:hidden">
            {tr("Letters and numbers only; spaces are removed.", "أحرف وأرقام فقط؛ تُحذف المسافات.")}
          </span>
        </div>
        <button className="primary-button" disabled={m.isPending}>
          {m.isPending ? tr("Joining…", "جارٍ الانضمام…") : tr("Join", "انضمام")}
        </button>
      </form>
    </div>
  );
}

/** Shows children only to a signed-in, verified member of a university (and, optionally, a doctor or administrator). */
export function AccountGate({
  children,
  need,
}: {
  children: ReactNode;
  need?: "doctor" | "admin" | "super_admin";
}) {
  const { user, loading, account, accountLoading, accountError, refreshAccount } =
    useClinicalAuth();
  const { tr } = useI18n();
  if (loading || accountLoading) return <Loading />;
  if (!user)
    return (
      <div className="account-prompt panel">
        <span className="round-icon">
          <UserRound />
        </span>
        <h2>{tr("Sign in to continue", "سجّل الدخول للمتابعة")}</h2>
        <p>
          {tr(
            "Your encounters, notes and assessment reports are saved privately to your account.",
            "مقابلاتك وملاحظاتك وتقارير تقييمك محفوظة بشكل خاص في حسابك.",
          )}
        </p>
        <Link to="/login" className="primary-button">
          {tr("Sign in", "تسجيل الدخول")}
        </Link>
      </div>
    );
  if (!account)
    return (
      <div className="account-prompt panel">
        <h2>{tr("We could not load your account", "تعذّر تحميل حسابك")}</h2>
        <p>{accountError ?? tr("Please try again.", "يرجى المحاولة مرة أخرى.")}</p>
        <button className="primary-button" onClick={() => refreshAccount()}>
          {tr("Try again", "إعادة المحاولة")}
        </button>
      </div>
    );
  if (account.suspended)
    return (
      <div className="account-prompt panel">
        <span className="round-icon">
          <ShieldCheck />
        </span>
        <h2>{tr("This account is suspended", "هذا الحساب موقوف")}</h2>
        <p>
          {tr(
            "Your records are kept, but you cannot use DENTBRIDGE until an administrator reactivates the account.",
            "سجلاتك محفوظة، لكن لا يمكنك استخدام DENTBRIDGE حتى يعيد المدير تفعيل الحساب.",
          )}
        </p>
      </div>
    );
  if (!account.university && !account.isSuperAdmin) return <JoinUniversity />;
  if (
    (need === "doctor" && !account.isDoctor) ||
    (need === "admin" && !account.isAdmin) ||
    (need === "super_admin" && !account.isSuperAdmin)
  )
    return (
      <div className="account-prompt panel">
        <span className="round-icon">
          <Stethoscope />
        </span>
        <h2>
          {need === "super_admin"
            ? tr("For the Super Admin only", "للمدير العام فقط")
            : need === "admin"
              ? tr("For university administrators", "لمديري الجامعة")
              : tr("For authorized doctors", "للأطباء المعتمدين")}
        </h2>
        <p>
          {tr(
            "This area opens only for an account that was given this role by invitation. Roles cannot be chosen during registration.",
            "تُفتح هذه المساحة فقط لحساب مُنح هذا الدور بدعوة. لا يمكن اختيار الدور عند التسجيل.",
          )}
        </p>
        <Link to="/dashboard" className="outlined-button">
          {tr("Back to my dashboard", "العودة إلى لوحتي")}
        </Link>
      </div>
    );
  return <Suspense fallback={<Loading />}>{children}</Suspense>;
}

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading flex-wrap">
      <div className="min-w-0">
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <BookOpen size={28} />
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="card">
      <span className="eyebrow">{label}</span>
      <div className="mt-2 font-heading text-3xl font-semibold text-primary">{value}</div>
      {hint && <p className="muted mt-1 text-xs">{hint}</p>}
    </div>
  );
}
