import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Plus, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PatientAvatar } from "@/components/case-card";
import {
  AccountGate,
  ClinicalShell,
  EmptyState,
  PageHeading,
  Stat,
} from "@/components/clinical-shell";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CASE_TYPES, DIFFICULTIES, SPECIALTIES, meta } from "@/lib/clinical";
import { generateCaseDraft, getDoctorDashboard } from "@/lib/dentbridge.functions";
import { useI18n, useLabel } from "@/lib/i18n";

export const Route = createFileRoute("/review/")({
  component: Page,
  head: () =>
    meta(
      "Doctor workspace",
      "Create and approve virtual patient cases, review student assessments and follow student performance.",
    ),
});

function Page() {
  const { tr } = useI18n();
  return (
    <ClinicalShell title={tr("Doctor workspace", "مساحة الطبيب")}>
      <AccountGate need="doctor">
        <Workspace />
      </AccountGate>
    </ClinicalShell>
  );
}

function Workspace() {
  const { tr, lang } = useI18n();
  const label = useLabel();
  const load = useServerFn(getDoctorDashboard);
  const { data } = useSuspenseQuery({ queryKey: ["doctor", "dashboard"], queryFn: () => load() });
  const pendingCases = data.cases.filter((c) => c.status === "Under Review");
  const published = data.cases.filter((c) => c.status === "Published");
  const pendingReviews = data.assessments.filter((a) => a.status !== "Doctor Reviewed");
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === "ar" ? "ar" : "en-GB", { dateStyle: "medium" });
  return (
    <>
      <PageHeading
        eyebrow={tr("CLINICAL QUALITY", "الجودة السريرية")}
        title={tr("Doctor workspace", "مساحة الطبيب")}
        description={tr(
          "Nothing reaches a student until a doctor approves and publishes it.",
          "لا يصل شيء إلى الطالب قبل أن يعتمده الطبيب وينشره.",
        )}
        action={
          <div className="flex flex-wrap gap-3">
            <DraftDialog />
            <Link to="/review/$id" params={{ id: "new" }} className="primary-button">
              <Plus size={16} />
              {tr("New case", "حالة جديدة")}
            </Link>
          </div>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label={tr("CASES AWAITING REVIEW", "حالات بانتظار المراجعة")}
          value={pendingCases.length}
        />
        <Stat label={tr("PUBLISHED CASES", "حالات منشورة")} value={published.length} />
        <Stat
          label={tr("ASSESSMENTS TO REVIEW", "تقييمات بانتظار المراجعة")}
          value={pendingReviews.length}
        />
        <Stat label={tr("STUDENTS ASSESSED", "طلاب تم تقييمهم")} value={data.performance.length} />
      </div>
      {pendingCases.length > 0 && (
        <section className="card mt-8">
          <h2 className="card-title">
            {tr(
              `${pendingCases.length} cases waiting for your review`,
              `${pendingCases.length} حالات بانتظار مراجعتك`,
            )}
          </h2>
          <p className="muted mt-1 text-sm">
            {tr(
              "Open a case to see what to check, test the patient, then approve and publish in one step.",
              "افتح الحالة لترى ما يجب فحصه، جرّب المريض، ثم اعتمد وانشر بخطوة واحدة.",
            )}
          </p>
          <div className="mt-4 grid gap-3">
            {pendingCases.map((c) => (
              <Link
                key={c.id}
                to="/review/$id"
                params={{ id: c.id }}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-lg border border-border p-3 hover:bg-accent"
              >
                <PatientAvatar src={c.portrait} name={c.patientName} size={40} />
                <div className="min-w-0">
                  <strong className="block truncate">
                    {(lang === "ar" && c.title_ar) || c.title}
                  </strong>
                  <span className="muted block truncate text-xs">
                    {c.patientName} · {label(c.specialty)} · {label(c.difficulty)}
                    {c.ai_generated ? ` · ${tr("AI draft", "مسودة بالذكاء الاصطناعي")}` : ""}
                  </span>
                </div>
                <span className="text-button">
                  {tr("Review", "مراجعة")}
                  <ArrowRight size={15} className="flip-rtl" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <Tabs defaultValue="cases" className="mt-8">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="cases">
            {tr(`Cases (${data.cases.length})`, `الحالات (${data.cases.length})`)}
          </TabsTrigger>
          <TabsTrigger value="assessments">
            {tr(
              `Student assessments (${data.assessments.length})`,
              `تقييمات الطلاب (${data.assessments.length})`,
            )}
          </TabsTrigger>
          <TabsTrigger value="performance">{tr("Student performance", "أداء الطلاب")}</TabsTrigger>
        </TabsList>
        <TabsContent value="cases" className="mt-4">
          {data.cases.length ? (
            <div className="grid gap-3">
              {data.cases.map((c) => (
                <Link
                  key={c.id}
                  to="/review/$id"
                  params={{ id: c.id }}
                  className="card grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 hover:bg-accent"
                >
                  <PatientAvatar src={c.portrait} name={c.patientName} size={48} />
                  <div className="min-w-0">
                    <strong className="block truncate">
                      {(lang === "ar" && c.title_ar) || c.title}
                    </strong>
                    <span className="muted block truncate text-xs">
                      {c.patientName} · {label(c.specialty)} · {label(c.difficulty)} ·{" "}
                      {tr(`v${c.version}`, `الإصدار ${c.version}`)} · {date(c.updated_at)}
                    </span>
                  </div>
                  <span
                    className={`status-badge ${c.status === "Published" || c.status === "Approved" ? "approved" : c.status === "Revision Required" ? "danger" : "pending"}`}
                  >
                    {label(c.status)}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title={tr("No cases yet", "لا توجد حالات بعد")}
              description={tr(
                "Create your first virtual patient or start from an AI draft.",
                "أنشئ أول مريض افتراضي أو ابدأ من مسودة بالذكاء الاصطناعي.",
              )}
            />
          )}
        </TabsContent>
        <TabsContent value="assessments" className="mt-4">
          {data.assessments.length ? (
            <div className="grid gap-3">
              {data.assessments.map((a) => (
                <Link
                  key={a.id}
                  to="/encounters/$id"
                  params={{ id: a.encounter_id }}
                  className="card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 hover:bg-accent"
                >
                  <div className="min-w-0">
                    <strong className="block truncate">
                      {a.student} · {a.title}
                    </strong>
                    <span className="muted text-xs">
                      {tr(`Attempt ${a.attempt}`, `المحاولة ${a.attempt}`)} · {date(a.created_at)}
                      {a.clinical_rating ? ` · ${label(a.clinical_rating)}` : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`status-badge ${a.status === "Doctor Reviewed" ? "approved" : "pending"}`}
                    >
                      {label(a.status)}
                    </span>
                    <strong className="font-heading text-xl text-primary">{a.score}</strong>
                    <ArrowRight size={16} className="flip-rtl muted" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title={tr("No student assessments yet", "لا توجد تقييمات للطلاب بعد")}
              description={tr(
                "When students submit an encounter on a published case, it appears here for review.",
                "عندما يرسل الطلاب مقابلة لحالة منشورة تظهر هنا للمراجعة.",
              )}
            />
          )}
        </TabsContent>
        <TabsContent value="performance" className="mt-4">
          {data.performance.length ? (
            <div className="card overflow-x-auto p-0">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="muted border-b border-border text-start text-xs">
                    {[
                      tr("Student", "الطالب"),
                      tr("Attempts", "المحاولات"),
                      tr("Average", "المتوسط"),
                      tr("Best", "الأفضل"),
                      tr("Latest", "الأخيرة"),
                    ].map((h) => (
                      <th key={h} className="px-5 py-3 text-start font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.performance.map((s, i) => (
                    <tr key={i} className="border-b border-border last:border-0">
                      <td className="px-5 py-3 font-semibold">{s.student}</td>
                      <td className="px-5 py-3">{s.attempts}</td>
                      <td className="px-5 py-3">{s.average}</td>
                      <td className="px-5 py-3">{s.best}</td>
                      <td className="px-5 py-3">
                        {s.latest} <span className="muted">· {date(s.latestAt)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title={tr("No results yet", "لا توجد نتائج بعد")}
              description={tr(
                "Scores appear here after students complete assessed encounters.",
                "تظهر الدرجات هنا بعد أن يكمل الطلاب مقابلات مُقيَّمة.",
              )}
            />
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}

function DraftDialog() {
  const { tr } = useI18n();
  const label = useLabel();
  const [specialty, setSpecialty] = useState<(typeof SPECIALTIES)[number]>("Endodontics");
  const [difficulty, setDifficulty] = useState<(typeof DIFFICULTIES)[number]>("Intermediate");
  const [caseType, setCaseType] = useState<(typeof CASE_TYPES)[number]>("Routine consultation");
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [brief, setBrief] = useState("");
  const [error, setError] = useState("");
  const fn = useServerFn(generateCaseDraft);
  const m = useMutation({
    mutationFn: fn,
    onMutate: () => setError(""),
    onSuccess: async (r) => {
      if (!r.ok) {
        setError(r.error);
        return;
      }
      await qc.invalidateQueries({ queryKey: ["doctor"] });
      toast.success(
        tr(
          "AI draft created. Review every field before submitting it.",
          "تم إنشاء المسودة. راجع كل حقل قبل إرسالها.",
        ),
      );
      navigate({ to: "/review/$id", params: { id: r.id } });
    },
    onError: (e) => setError(e.message),
  });
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button className="outlined-button">
          <Sparkles size={15} />
          {tr("Draft with AI", "مسودة بالذكاء الاصطناعي")}
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{tr("Draft a case with AI", "صياغة حالة بالذكاء الاصطناعي")}</DialogTitle>
          <DialogDescription>
            {tr(
              "The draft is fictional and stays an AI Draft until a doctor reviews, corrects and approves it. Students cannot see it.",
              "المسودة خيالية وتبقى مسودة إلى أن يراجعها الطبيب ويصحّحها ويعتمدها. لا يراها الطلاب.",
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              [
                tr("Specialty", "التخصص"),
                specialty,
                SPECIALTIES,
                (v: string) => setSpecialty(SPECIALTIES.find((x) => x === v) ?? "Endodontics"),
              ],
              [
                tr("Difficulty", "المستوى"),
                difficulty,
                DIFFICULTIES,
                (v: string) => setDifficulty(DIFFICULTIES.find((x) => x === v) ?? "Intermediate"),
              ],
              [
                tr("Case type", "نوع الحالة"),
                caseType,
                CASE_TYPES,
                (v: string) =>
                  setCaseType(CASE_TYPES.find((x) => x === v) ?? "Routine consultation"),
              ],
            ] as const
          ).map(([name, value, options, onChange]) => (
            <div key={name} className="field">
              <label>{name}</label>
              <Select value={value} onValueChange={onChange}>
                <SelectTrigger aria-label={name}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options.map((o) => (
                    <SelectItem key={o} value={o}>
                      {label(o)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>
        <div className="field">
          <label htmlFor="brief">
            {tr("What should this case teach?", "ماذا يجب أن تعلّم هذه الحالة؟")}
          </label>
          <textarea
            id="brief"
            dir="auto"
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            minLength={10}
            maxLength={1500}
            placeholder={tr(
              "For example: a 30-year-old with a cracked lower molar, sharp pain on release of biting, calm and talkative.",
              "مثال: مريض عمره 30 عامًا لديه رحى سفلية متصدّعة، ألم حادّ عند تحرير العضّة، هادئ وكثير الكلام.",
            )}
          />
        </div>
        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}
        <button
          className="primary-button"
          disabled={m.isPending || brief.trim().length < 10}
          onClick={() => m.mutate({ data: { brief, specialty, difficulty, caseType } })}
        >
          {m.isPending
            ? tr(
                "Writing the draft… this can take a minute",
                "جارٍ كتابة المسودة… قد يستغرق ذلك دقيقة",
              )
            : tr("Create AI draft", "إنشاء المسودة")}
        </button>
      </DialogContent>
    </Dialog>
  );
}
