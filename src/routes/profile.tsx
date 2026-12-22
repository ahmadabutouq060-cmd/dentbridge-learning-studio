import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AccountGate, ClinicalShell, PageHeading } from "@/components/clinical-shell";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useClinicalAuth } from "@/hooks/use-clinical-auth";
import { supabase } from "@/integrations/supabase/client";
import { meta } from "@/lib/clinical";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/profile")({
  component: Page,
  head: () =>
    meta(
      "My profile",
      "Your DENTBRIDGE profile: name, academic year, interests and preferred language.",
    ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <ClinicalShell title={tr("My profile", "ملفي الشخصي")}>
      <PageHeading
        eyebrow={tr("ACCOUNT", "الحساب")}
        title={tr("My profile", "ملفي الشخصي")}
        description={tr(
          "Your role and university are set by your university, not here.",
          "دورك وجامعتك تحدّدهما جامعتك، لا من هنا.",
        )}
      />
      <AccountGate>
        <ProfileForm />
      </AccountGate>
    </ClinicalShell>
  );
}

function ProfileForm() {
  const { tr, setLang } = useI18n();
  const { account, refreshAccount } = useClinicalAuth();
  const p = account!.profile;
  const [form, setForm] = useState({
    display_name: p.display_name,
    academic_year: p.academic_year,
    interests: p.interests,
    specialties: p.specialties,
    preferred_language: p.preferred_language,
    learning_preferences: p.learning_preferences,
  });
  const set = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").update(form).eq("id", account!.userId);
      if (error) throw new Error(tr("Could not save your profile.", "تعذّر حفظ ملفك."));
    },
    onSuccess: async () => {
      setLang(form.preferred_language === "Arabic" ? "ar" : "en");
      await refreshAccount();
      toast.success(tr("Profile saved.", "تم حفظ الملف."));
    },
    onError: (e) => toast.error(e.message),
  });
  const role = account!.isSuperAdmin
    ? tr("Super Admin", "المدير العام")
    : account!.isAdmin
      ? tr("University administrator", "مدير الجامعة")
      : account!.isDoctor
        ? tr("Doctor", "طبيب")
        : tr("Student", "طالب");
  return (
    <form
      className="form-panel panel"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <dl className="mb-7 grid gap-4 rounded-lg bg-accent p-4 text-sm sm:grid-cols-3">
        {[
          [tr("Email", "البريد الإلكتروني"), account!.email],
          [tr("Role", "الدور"), role],
          [tr("University", "الجامعة"), account!.university?.name ?? "—"],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="muted text-xs">{k}</dt>
            <dd className="truncate font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="display_name">{tr("Full name", "الاسم الكامل")}</label>
          <input
            id="display_name"
            value={form.display_name}
            onChange={(e) => set("display_name", e.target.value)}
            maxLength={100}
          />
        </div>
        <div className="field">
          <label htmlFor="academic_year">{tr("Academic year", "السنة الدراسية")}</label>
          <input
            id="academic_year"
            value={form.academic_year}
            onChange={(e) => set("academic_year", e.target.value)}
            maxLength={60}
            placeholder={tr("For example: 4th year", "مثال: السنة الرابعة")}
          />
        </div>
        <div className="field">
          <label>{tr("Preferred language", "اللغة المفضّلة")}</label>
          <Select
            value={form.preferred_language}
            onValueChange={(v) => set("preferred_language", v)}
          >
            <SelectTrigger aria-label={tr("Preferred language", "اللغة المفضّلة")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="English">English</SelectItem>
              <SelectItem value="Arabic">العربية</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="field">
          <label htmlFor="specialties">{tr("Specialties of interest", "التخصصات التي تهمّك")}</label>
          <input
            id="specialties"
            value={form.specialties}
            onChange={(e) => set("specialties", e.target.value)}
            maxLength={200}
          />
        </div>
        <div className="field full">
          <label htmlFor="interests">
            {tr("What do you want to get better at?", "ما الذي تريد أن تتحسّن فيه؟")}
          </label>
          <textarea
            id="interests"
            dir="auto"
            value={form.interests}
            onChange={(e) => set("interests", e.target.value)}
            maxLength={1000}
          />
        </div>
      </div>
      <div className="form-actions">
        <button className="primary-button" disabled={save.isPending}>
          {save.isPending ? tr("Saving…", "جارٍ الحفظ…") : tr("Save profile", "حفظ الملف")}
        </button>
      </div>
    </form>
  );
}
