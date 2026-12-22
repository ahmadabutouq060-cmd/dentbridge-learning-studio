import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw, Search, Sparkles, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { CaseCard } from "@/components/case-card";
import { AccountGate, ClinicalShell, EmptyState, PageHeading } from "@/components/clinical-shell";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDashboardQuery } from "@/hooks/use-dashboard";
import {
  CASE_TYPES,
  DIFFICULTIES,
  PASS_MARK,
  SYMPTOM_QUERY_MAX,
  SYMPTOM_QUERY_MIN,
  meta,
} from "@/lib/clinical";
import { findCasesBySymptoms } from "@/lib/dentbridge.functions";
import { useI18n, useLabel } from "@/lib/i18n";

const search = z.object({
  q: z.string().optional(),
  specialty: z.string().optional(),
  level: z.string().optional(),
  topic: z.string().optional(),
  type: z.string().optional(),
  status: z.string().optional(),
});
type Filters = z.infer<typeof search>;

export const Route = createFileRoute("/cases/")({
  validateSearch: search,
  component: Page,
  head: () =>
    meta(
      "Learn Through Cases",
      "Search doctor-approved dental cases by specialty, difficulty, topic and case type, then practise with each case's virtual patient.",
    ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <ClinicalShell title={tr("Learn Through Cases", "تعلّم عبر الحالات")}>
      <PageHeading
        eyebrow={tr("CASE LIBRARY", "مكتبة الحالات")}
        title={tr("Learn Through Cases", "تعلّم عبر الحالات")}
        description={tr(
          "Every case here has its own virtual patient and has been reviewed, approved and published by a doctor at your university.",
          "لكل حالة هنا مريضها الافتراضي، وقد راجعها واعتمدها ونشرها طبيب في جامعتك.",
        )}
      />
      <AccountGate>
        <Library />
      </AccountGate>
    </ClinicalShell>
  );
}

const STATUSES = ["not_started", "in_progress", "completed", "to_revisit"] as const;

function Library() {
  const { tr } = useI18n();
  const label = useLabel();
  const library = useDashboardQuery({ live: true });
  const data = library.data;
  const refreshing = library.isFetching;
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (key: keyof Filters, value: string) =>
    navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next = { ...prev };
        if (value && value !== "all") next[key] = value;
        else delete next[key];
        return next;
      },
    });
  const [description, setDescription] = useState("");
  const [matches, setMatches] = useState<string[] | null>(null);
  const [searchError, setSearchError] = useState("");
  const findCases = useServerFn(findCasesBySymptoms);
  const find = useMutation({
    mutationFn: (text: string) => findCases({ data: { description: text } }),
    onSuccess: (r) => {
      if (r.ok) setMatches(r.caseIds);
      else setSearchError(r.error);
    },
    onError: () =>
      setSearchError(
        tr("The search could not run. Please try again.", "تعذّر تنفيذ البحث. حاول مرة أخرى."),
      ),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = description.trim();
    if (text.length < SYMPTOM_QUERY_MIN || find.isPending) return;
    setSearchError("");
    setMatches(null);
    find.mutate(text);
  };
  const clearSearch = () => {
    setMatches(null);
    setSearchError("");
    setDescription("");
  };
  const statusOf = (caseId: string) => {
    const list = data.attempts.filter((a) => a.case_id === caseId);
    if (!list.length) return "not_started";
    if (list.some((a) => a.status !== "Completed")) return "in_progress";
    const best = Math.max(...list.map((a) => a.score ?? 0));
    return best < PASS_MARK ? "to_revisit" : "completed";
  };
  const statusLabel: Record<(typeof STATUSES)[number], string> = {
    not_started: tr("Not started", "لم تبدأ"),
    in_progress: tr("In progress", "جارية"),
    completed: tr("Completed", "مكتملة"),
    to_revisit: tr(`To revisit (below ${PASS_MARK})`, `تحتاج إعادة (أقل من ${PASS_MARK})`),
  };
  const specialties = [...new Set(data.cases.map((c) => c.specialty))].sort();
  const topics = [...new Set(data.cases.map((c) => c.topic).filter(Boolean))].sort();
  const q = (filters.q ?? "").trim().toLowerCase();
  const shown = data.cases.filter(
    (c) =>
      (!filters.specialty || c.specialty === filters.specialty) &&
      (!filters.level || c.difficulty === filters.level) &&
      (!filters.topic || c.topic === filters.topic) &&
      (!filters.type || c.case_type === filters.type) &&
      (!filters.status || statusOf(c.id) === filters.status) &&
      (!q ||
        [
          c.title,
          c.title_ar,
          c.summary,
          c.summary_ar,
          c.topic,
          c.specialty,
          c.patient.name,
          c.patient.name_ar,
          c.patient.chiefComplaint,
          c.patient.chiefComplaint_ar,
        ].some((t) => t.toLowerCase().includes(q))),
  );
  const active = Object.values(filters).some(Boolean);
  const pick = (key: keyof Filters, name: string, options: { value: string; text: string }[]) => (
    <Select value={filters[key] ?? "all"} onValueChange={(v) => set(key, v)}>
      <SelectTrigger aria-label={name} className="bg-card">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{name}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  const card = (c: (typeof data.cases)[number]) => {
    const scores = data.attempts.filter((a) => a.case_id === c.id);
    const done = scores.filter((a) => a.score != null).map((a) => a.score ?? 0);
    const status = statusOf(c.id);
    return (
      <CaseCard
        key={c.id}
        clinicalCase={c}
        attempts={scores.length}
        best={done.length ? Math.max(...done) : null}
        badge={status === "not_started" ? undefined : statusLabel[status]}
      />
    );
  };
  // Cases withdrawn since the library loaded are not in the list and are skipped.
  const matched = (matches ?? []).flatMap((id) => shown.filter((c) => c.id === id));
  return (
    <>
      {data.cases.length > 0 && (
        <section className="card mb-6" aria-labelledby="symptom-search-title">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-primary">
              <Sparkles size={16} />
            </span>
            <div className="min-w-0">
              <h2 id="symptom-search-title" className="card-title">
                {tr("Find cases by symptoms", "ابحث عن الحالات بالأعراض")}
              </h2>
              <p className="muted mt-1 text-xs">
                {tr(
                  "Describe what a patient is complaining of, in your own words, and AI will find the cases in this library with the closest presentation. It never shows a diagnosis.",
                  "صِف ما يشكو منه المريض بكلماتك، وسيجد الذكاء الاصطناعي الحالات الأقرب في هذه المكتبة. لا يعرض أي تشخيص.",
                )}
              </p>
            </div>
          </div>
          <form onSubmit={submit} className="mt-4 grid gap-3">
            <textarea
              className="select-input min-h-24 resize-y"
              dir="auto"
              aria-label={tr("Patient's symptoms", "أعراض المريض")}
              placeholder={tr(
                "e.g. Sharp pain in a lower back tooth that starts on its own, lingers after cold drinks and wakes the patient at night",
                "مثال: ألم حاد في ضرس سفلي يبدأ من تلقاء نفسه ويستمر بعد المشروبات الباردة ويوقظ المريض ليلًا",
              )}
              maxLength={SYMPTOM_QUERY_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="muted text-xs">
                {tr(
                  "Symptoms only. Do not include names or anything that identifies a real patient.",
                  "الأعراض فقط. لا تذكر أسماء أو أي شيء يعرّف بمريض حقيقي.",
                )}
              </span>
              <button
                type="submit"
                className="primary-button"
                disabled={find.isPending || description.trim().length < SYMPTOM_QUERY_MIN}
              >
                {find.isPending ? <span className="spinner" aria-hidden /> : <Sparkles size={15} />}
                {find.isPending
                  ? tr("Searching…", "جارٍ البحث…")
                  : tr("Find matching cases", "ابحث عن الحالات المطابقة")}
              </button>
            </div>
          </form>
          {searchError && (
            <p className="error-message" role="alert">
              {searchError}
            </p>
          )}
          {matches && (
            <div
              className="mt-5 border-t border-border pt-5"
              role="region"
              aria-label={tr("Closest matches", "أقرب الحالات")}
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="card-title" role="status">
                  {matched.length
                    ? tr(`Closest matches (${matched.length})`, `أقرب الحالات (${matched.length})`)
                    : tr("No close match", "لا توجد حالة قريبة")}
                </h3>
                <button type="button" className="text-button" onClick={clearSearch}>
                  <X size={14} />
                  {tr("Clear results", "مسح النتائج")}
                </button>
              </div>
              {matched.length ? (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {matched.map(card)}
                </div>
              ) : (
                <p className="muted text-sm">
                  {tr(
                    "No case in the library presents like this. Add more detail about the pain, its triggers and how long it lasts, or browse all cases below.",
                    "لا توجد حالة في المكتبة بهذه الأعراض. أضف تفاصيل أكثر عن الألم ومحفزاته ومدته، أو تصفّح كل الحالات أدناه.",
                  )}
                </p>
              )}
            </div>
          )}
        </section>
      )}
      <div className="mb-6 grid gap-3">
        <div className="relative">
          <Search
            size={16}
            className="muted pointer-events-none absolute start-3 top-1/2 -translate-y-1/2"
          />
          <input
            type="search"
            className="select-input !ps-9"
            aria-label={tr("Search cases", "ابحث في الحالات")}
            placeholder={tr(
              "Search by title, topic, complaint or patient…",
              "ابحث بالعنوان أو الموضوع أو الشكوى أو اسم المريض…",
            )}
            value={filters.q ?? ""}
            onChange={(e) => set("q", e.target.value)}
            dir="auto"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {pick(
            "specialty",
            tr("All specialties", "كل التخصصات"),
            specialties.map((s) => ({ value: s, text: label(s) })),
          )}
          {pick(
            "level",
            tr("All levels", "كل المستويات"),
            DIFFICULTIES.map((d) => ({ value: d, text: label(d) })),
          )}
          {pick(
            "topic",
            tr("All topics", "كل المواضيع"),
            topics.map((t) => ({ value: t, text: t })),
          )}
          {pick(
            "type",
            tr("All case types", "كل أنواع الحالات"),
            CASE_TYPES.map((t) => ({ value: t, text: label(t) })),
          )}
          {pick(
            "status",
            tr("Any progress", "كل حالات التقدّم"),
            STATUSES.map((s) => ({ value: s, text: statusLabel[s] })),
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="muted text-xs" role="status">
            {tr(
              `${shown.length} of ${data.cases.length} cases`,
              `${shown.length} من ${data.cases.length} حالة`,
            )}
          </span>
          <button
            type="button"
            className="outlined-button !mt-0"
            disabled={refreshing}
            onClick={() => void library.refetch()}
          >
            <RefreshCw size={15} />
            {refreshing ? tr("Refreshing…", "جارٍ التحديث…") : tr("Refresh cases", "تحديث الحالات")}
          </button>
          {active && (
            <button
              className="text-button"
              onClick={() => navigate({ to: ".", search: {}, replace: true })}
            >
              {tr("Clear filters", "مسح عوامل التصفية")}
            </button>
          )}
        </div>
        <p className="muted text-xs" role="status">
          {refreshing
            ? tr(
                "Checking for published or withdrawn cases…",
                "جارٍ التحقق من الحالات المنشورة أو المسحوبة…",
              )
            : library.isRefetchError
              ? tr(
                  "Refresh failed. The cases below may be out of date; your filters are kept. Use Refresh cases to retry.",
                  "تعذّر التحديث. قد تكون الحالات أدناه قديمة؛ عوامل التصفية محفوظة. اضغط تحديث الحالات للمحاولة مجددًا.",
                )
              : tr(
                  "Library checked. Updates every 30 seconds while this tab is visible, or use Refresh cases. Withdrawn cases disappear; saved attempts remain.",
                  "تم التحقق من المكتبة. تتحدث كل ٣٠ ثانية عندما تكون الصفحة ظاهرة، أو اضغط تحديث الحالات. تختفي الحالات المسحوبة وتبقى المحاولات المحفوظة.",
                )}
        </p>
      </div>
      {shown.length ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {shown.map(card)}
        </div>
      ) : (
        <EmptyState
          title={
            data.cases.length
              ? tr("No cases match", "لا توجد حالات مطابقة")
              : tr("No published cases yet", "لا توجد حالات منشورة بعد")
          }
          description={
            data.cases.length
              ? tr("Change or clear the filters.", "غيّر عوامل التصفية أو امسحها.")
              : tr(
                  "Cases appear here once a doctor at your university approves and publishes them.",
                  "تظهر الحالات هنا بعد أن يعتمدها وينشرها طبيب في جامعتك.",
                )
          }
        />
      )}
    </>
  );
}
