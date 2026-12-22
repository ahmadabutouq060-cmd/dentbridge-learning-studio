import { useNavigate } from "@tanstack/react-router";
import { publicationProblems } from "@/lib/case-readiness";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, CircleAlert, ImagePlus, Play, Plus, Save, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { PatientAvatar } from "@/components/case-card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useClinicalAuth } from "@/hooks/use-clinical-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  type CaseAction,
  type CasePayload,
  CASE_TYPES,
  DEFAULT_RUBRIC,
  EXAM_CATALOG,
  FACT_CATEGORIES,
  PERSONALITY_TYPES,
  SPECIALTIES,
  VOICES,
  caseActions,
  casePayloadSchema,
  combinedDiagnosis,
  reviewChecklist,
  rubricTotal,
  validateCasePayload,
} from "@/lib/clinical";
import {
  type getCaseEditor,
  saveCase,
  startEncounter,
  transitionCase,
} from "@/lib/dentbridge.functions";
import { PERSONALITY_LABEL, useI18n, useLabel } from "@/lib/i18n";

type Editor = Awaited<ReturnType<typeof getCaseEditor>>;

export const BLANK_CASE: CasePayload = {
  title: "",
  title_ar: "",
  specialty: "Endodontics",
  difficulty: "Intermediate",
  topic: "",
  case_type: "Routine consultation",
  summary: "",
  summary_ar: "",
  estimated_minutes: 20,
  objectives: [],
  identity: {
    name: "",
    name_ar: "",
    age: 35,
    sex: "male",
    occupation: "",
    chiefComplaint: "",
    chiefComplaint_ar: "",
    portrait: "",
  },
  personality_type: "calm",
  personality: "",
  voice: "Kore",
  facts: [
    {
      id: "identity",
      category: "chief_complaint",
      topic: "Name and age",
      answer: "",
      answer_ar: "",
      visibility: "natural",
      critical: false,
    },
    {
      id: "complaint",
      category: "chief_complaint",
      topic: "Chief complaint and location",
      answer: "",
      answer_ar: "",
      visibility: "natural",
      critical: true,
    },
    {
      id: "onset",
      category: "hpi",
      topic: "Onset and duration",
      answer: "",
      answer_ar: "",
      visibility: "asked",
      critical: true,
    },
    {
      id: "medical",
      category: "medical",
      topic: "Medical conditions",
      answer: "",
      answer_ar: "",
      visibility: "asked",
      critical: true,
    },
    {
      id: "allergies",
      category: "allergies",
      topic: "Allergies",
      answer: "",
      answer_ar: "",
      visibility: "asked",
      critical: true,
    },
  ],
  examinations: EXAM_CATALOG.filter((e) =>
    ["visual", "cold", "percussion", "palpation", "radiograph"].includes(e.id),
  ).map((e) => ({
    id: e.id,
    name: e.en,
    name_ar: e.ar,
    result: "",
    result_ar: "",
    instructions: "",
    interpretation: "",
    image_path: "",
    recommended: true,
  })),
  diagnosis: "",
  pulpal_diagnosis: "",
  apical_diagnosis: "",
  differentials: [""],
  reasoning: "",
  interpretation: "",
  radiographic_interpretation: "",
  expected_findings: "",
  critical_findings: [],
  negative_findings: [],
  common_mistakes: [],
  references: [],
  treatment_plan: "",
  follow_up: "",
  patient_education: "",
  rubric: DEFAULT_RUBRIC,
};

function F({ label, children, full }: { label: string; children: ReactNode; full?: boolean }) {
  return (
    <label className={`field block ${full ? "full" : ""}`}>
      <span className="mb-2 block text-[13px] font-semibold">{label}</span>
      {children}
    </label>
  );
}
function Lines({
  value,
  onChange,
  placeholder,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}) {
  return (
    <textarea
      dir="auto"
      value={value.join("\n")}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value.split("\n"))}
    />
  );
}
const clean = (list: string[]) => list.map((s) => s.trim()).filter(Boolean);

export function CaseEditor({
  editor,
  tab: keptTab = null,
  onTab,
}: {
  editor: Editor | null;
  tab?: string | null;
  onTab?: (tab: string) => void;
}) {
  const { tr, lang } = useI18n();
  const label = useLabel();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { account } = useClinicalAuth();
  const [p, setP] = useState<CasePayload>(editor?.payload ?? BLANK_CASE);
  const [media, setMedia] = useState<Record<string, string>>(editor?.media ?? {});
  const [dirty, setDirty] = useState(false);
  const [note, setNote] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [uploading, setUploading] = useState("");
  const [ownTab, setOwnTab] = useState(
    editor && (editor.meta.status === "Under Review" || editor.meta.status === "Approved")
      ? "review"
      : "overview",
  );
  const tab = keptTab ?? ownTab;
  const setTab = (next: string) => {
    setOwnTab(next);
    onTab?.(next);
  };
  const meta = editor?.meta ?? null;
  const set = <K extends keyof CasePayload>(key: K, value: CasePayload[K]) => {
    setP((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };
  const normalized = (): CasePayload => ({
    ...p,
    diagnosis: combinedDiagnosis(p.pulpal_diagnosis, p.apical_diagnosis, p.diagnosis),
    objectives: clean(p.objectives),
    differentials: clean(p.differentials),
    critical_findings: clean(p.critical_findings),
    negative_findings: clean(p.negative_findings),
    common_mistakes: clean(p.common_mistakes),
    references: p.references.map((r) => ({ ...r, text: r.text.trim() })).filter((r) => r.text),
    rubric: p.rubric.map((r) => ({ ...r, items: r.items.filter((i) => i.text.trim()) })),
  });
  const parsed = casePayloadSchema.safeParse(normalized());
  const problems = parsed.success
    ? validateCasePayload(parsed.data)
    : parsed.error.issues.slice(0, 6).map((i) => `${i.path.join(" › ")}: ${i.message}`);

  const publishProblems = parsed.success ? publicationProblems(parsed.data) : problems;
  const saveFn = useServerFn(saveCase);
  const save = useMutation({
    mutationFn: saveFn,
    onSuccess: async (r) => {
      setDirty(false);
      toast.success(tr("Case saved.", "تم حفظ الحالة."));
      await qc.invalidateQueries({ queryKey: ["doctor"] });
      await qc.invalidateQueries({ queryKey: ["case-editor"] });
      if (!meta) navigate({ to: "/review/$id", params: { id: r.id } });
    },
    onError: (e) => toast.error(e.message),
  });
  const moveFn = useServerFn(transitionCase);
  const move = useMutation({
    mutationFn: async (args: Parameters<typeof moveFn>[0]) => {
      if (["approve", "publish"].includes(args.data.action) && publishProblems.length)
        throw new Error(publishProblems.join(" "));
      return moveFn(args);
    },
    onMutate: () => setDecisionError(""),
    onSuccess: async (_r, v) => {
      setNote("");
      toast.success(
        v.data.action === "publish"
          ? tr(
              "Published. Students can see this case after their library refreshes.",
              "تم النشر. يرى الطلاب الحالة بعد تحديث مكتبتهم.",
            )
          : v.data.action === "unpublish"
            ? tr(
                "Withdrawn. New attempts are blocked; students' saved work is kept.",
                "تم السحب. تُمنع المحاولات الجديدة ويبقى عمل الطلاب محفوظًا.",
              )
            : tr("Decision recorded.", "تم تسجيل القرار."),
      );
      await qc.invalidateQueries({ queryKey: ["doctor"] });
      await qc.invalidateQueries({ queryKey: ["case-editor"] });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e) => {
      setDecisionError(e.message);
      toast.error(e.message);
    },
  });
  /** One click for the usual case: records the approval, then the publication, as two separate decisions. */
  const both = useMutation({
    mutationFn: async () => {
      if (!meta) return;
      if (publishProblems.length) throw new Error(publishProblems.join(" "));
      await moveFn({ data: { id: meta.id, version: meta.version, action: "approve", note } });
      await moveFn({ data: { id: meta.id, version: meta.version, action: "publish", note: "" } });
    },
    onSuccess: () =>
      toast.success(
        tr(
          "Approved and published. Students can now practise this case.",
          "تم الاعتماد والنشر. يمكن للطلاب الآن التدرّب على هذه الحالة.",
        ),
      ),
    onError: (e) => toast.error(e.message),
    onSettled: async () => {
      setNote("");
      await qc.invalidateQueries({ queryKey: ["doctor"] });
      await qc.invalidateQueries({ queryKey: ["case-editor"] });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
  const startFn = useServerFn(startEncounter);
  const test = useMutation({
    mutationFn: startFn,
    onSuccess: (r) => navigate({ to: "/encounters/$id", params: { id: r.id } }),
    onError: (e) => toast.error(e.message),
  });

  async function upload(file: File, done: (path: string) => void) {
    const uni = account?.university?.id;
    if (!uni) return;
    if (!file.type.startsWith("image/") || file.size > 8 * 1024 * 1024) {
      toast.error(tr("Choose an image under 8 MB.", "اختر صورة أصغر من 8 ميغابايت."));
      return;
    }
    setUploading(file.name);
    const path = `${uni}/${crypto.randomUUID()}.${(file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "")}`;
    const { error } = await supabase.storage
      .from("case-media")
      .upload(path, file, { contentType: file.type });
    if (error) toast.error(tr("The image could not be uploaded.", "تعذّر رفع الصورة."));
    else {
      const { data } = await supabase.storage.from("case-media").createSignedUrl(path, 3600);
      setMedia((m) => ({ ...m, [path]: data?.signedUrl ?? "" }));
      done(path);
    }
    setUploading("");
  }
  const actionLabel: Record<CaseAction, string> = {
    submit: tr("Submit for review", "إرسال للمراجعة"),
    approve: tr("Approve", "اعتماد"),
    request_revision: tr("Request revision", "طلب تعديل"),
    publish: tr("Publish to students", "نشر للطلاب"),
    unpublish: tr("Withdraw from students", "سحب من الطلاب"),
  };
  const live = meta && (meta.status === "Approved" || meta.status === "Published");
  const checklist = reviewChecklist(normalized());
  const unverified = p.references.filter((r) => r.text.trim() && !r.verified).length;
  const checkText: Record<(typeof checklist)[number]["key"], [string, string]> = {
    topic: [
      tr("Clinical topic is set", "الموضوع السريري محدَّد"),
      tr("Add a clinical topic", "أضف موضوعًا سريريًا"),
    ],
    objectives: [
      tr("Learning objectives are written", "الأهداف التعليمية مكتوبة"),
      tr("Add learning objectives", "أضف أهدافًا تعليمية"),
    ],
    critical: [
      tr("Critical history facts are marked", "المعلومات الأساسية في القصة محدَّدة"),
      tr("Mark the critical history facts", "حدّد المعلومات الأساسية في القصة"),
    ],
    arabic: [
      tr("Every patient answer has Arabic wording", "لكل إجابة للمريض صياغة عربية"),
      tr("Some patient answers have no Arabic wording", "بعض إجابات المريض بلا صياغة عربية"),
    ],
    indicated: [
      tr("Indicated examinations are marked", "الفحوص المستطبّة محدَّدة"),
      tr("Mark the indicated examinations", "حدّد الفحوص المستطبّة"),
    ],
    negatives: [
      tr("Important negative findings are listed", "النتائج السلبية المهمة مذكورة"),
      tr("Add important negative findings", "أضف النتائج السلبية المهمة"),
    ],
    mistakes: [
      tr("Common mistakes are listed", "الأخطاء الشائعة مذكورة"),
      tr("Add common mistakes", "أضف الأخطاء الشائعة"),
    ],
    references: [
      tr("All references are verified", "تم التحقق من كل المراجع"),
      p.references.length
        ? tr(
            `${unverified} references not verified yet (hidden from students)`,
            `${unverified} مراجع لم يُتحقق منها بعد (مخفية عن الطلاب)`,
          )
        : tr("Add references", "أضف مراجع"),
    ],
    rubric: [
      tr("Rubric totals 100", "مجموع المعايير 100"),
      tr("Rubric must total 100", "يجب أن يكون مجموع المعايير 100"),
    ],
  };
  const unusedExams = EXAM_CATALOG.filter((e) => !p.examinations.some((x) => x.id === e.id));

  return (
    <div className="grid gap-6">
      <div className="card flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`status-badge ${meta?.status === "Published" || meta?.status === "Approved" ? "approved" : "pending"}`}
            >
              {label(meta?.status ?? "Draft")}
            </span>
            {meta && (
              <span className="status-badge neutral">
                {tr(`Version ${meta.version}`, `الإصدار ${meta.version}`)}
              </span>
            )}
            {meta?.ai_generated && (
              <span className="status-badge neutral">
                {tr("Started from an AI draft", "بدأت من مسودة بالذكاء الاصطناعي")}
              </span>
            )}
            {dirty && (
              <span className="status-badge pending">
                {tr("Unsaved changes", "تغييرات غير محفوظة")}
              </span>
            )}
          </div>
          <h1 className="mt-2 truncate font-heading text-2xl font-bold">
            {p.title || tr("New clinical case", "حالة سريرية جديدة")}
          </h1>
        </div>
        {meta && (
          <button
            className="outlined-button"
            disabled={dirty || test.isPending}
            title={dirty ? tr("Save first", "احفظ أولًا") : undefined}
            onClick={() =>
              test.mutate({ data: { caseId: meta.id, lang, preview: true, mode: "Guided" } })
            }
          >
            <Play size={15} />
            {test.isPending ? tr("Opening…", "جارٍ الفتح…") : tr("Test the patient", "تجربة المريض")}
          </button>
        )}
        <button
          className="primary-button"
          disabled={
            save.isPending || !parsed.success || problems.length > 0 || (!dirty && Boolean(meta))
          }
          onClick={() =>
            parsed.success && save.mutate({ data: { id: meta?.id ?? null, payload: parsed.data } })
          }
        >
          <Save size={15} />
          {save.isPending ? tr("Saving…", "جارٍ الحفظ…") : tr("Save case", "حفظ الحالة")}
        </button>
      </div>
      {live && dirty && (
        <div className="info-banner !my-0">
          {tr(
            "Changing patient facts, examination results, the diagnosis, treatment or the rubric will withdraw this case from students and require a new review.",
            "تغيير حقائق المريض أو نتائج الفحوص أو التشخيص أو العلاج أو معايير التقييم سيسحب الحالة من الطلاب ويتطلب مراجعة جديدة.",
          )}
        </div>
      )}
      {problems.length > 0 && (
        <div className="error-message !my-0" role="alert">
          <strong>{tr("Before you can save:", "قبل الحفظ:")}</strong>
          <ul className="mt-1 list-disc ps-5">
            {problems.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="overview">{tr("1. Overview", "1. نظرة عامة")}</TabsTrigger>
          <TabsTrigger value="patient">{tr("2. Patient", "2. المريض")}</TabsTrigger>
          <TabsTrigger value="facts">
            {tr(`3. History (${p.facts.length})`, `3. القصة (${p.facts.length})`)}
          </TabsTrigger>
          <TabsTrigger value="exams">
            {tr(
              `4. Examinations (${p.examinations.length})`,
              `4. الفحوص (${p.examinations.length})`,
            )}
          </TabsTrigger>
          <TabsTrigger value="key">
            {tr("5. Hidden answer key", "5. مفتاح الإجابة المخفي")}
          </TabsTrigger>
          <TabsTrigger value="rubric">
            {tr(
              `6. Rubric (${rubricTotal(p.rubric)}/100)`,
              `6. المعايير (${rubricTotal(p.rubric)}/100)`,
            )}
          </TabsTrigger>
          {meta && (
            <TabsTrigger value="review">
              {tr("7. Review and publish", "7. المراجعة والنشر")}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="overview" className="card mt-4">
          <p className="muted mb-5 text-sm">
            {tr(
              "Shown to students before the interview. Do not mention the diagnosis here.",
              "تظهر للطلاب قبل المقابلة. لا تذكر التشخيص هنا.",
            )}
          </p>
          <div className="form-grid">
            <F label={tr("Case title", "عنوان الحالة")}>
              <input
                value={p.title}
                onChange={(e) => set("title", e.target.value)}
                maxLength={160}
              />
            </F>
            <F label={tr("Case title (Arabic)", "عنوان الحالة (بالعربية)")}>
              <input
                dir="rtl"
                value={p.title_ar}
                onChange={(e) => set("title_ar", e.target.value)}
                maxLength={160}
              />
            </F>
            <F label={tr("Specialty", "التخصص")}>
              <Select value={p.specialty} onValueChange={(v) => set("specialty", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[...new Set([...SPECIALTIES, p.specialty])].map((d) => (
                    <SelectItem key={d} value={d}>
                      {label(d)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </F>
            <F label={tr("Difficulty", "المستوى")}>
              <Select
                value={p.difficulty}
                onValueChange={(v) => set("difficulty", v as CasePayload["difficulty"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["Beginner", "Intermediate", "Advanced", "Expert"] as const).map((d) => (
                    <SelectItem key={d} value={d}>
                      {label(d)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </F>
            <F
              label={tr(
                "Clinical topic (for the library filter; do not name the diagnosis)",
                "الموضوع السريري (لتصفية المكتبة؛ لا تذكر التشخيص)",
              )}
            >
              <input
                value={p.topic}
                onChange={(e) => set("topic", e.target.value)}
                maxLength={80}
                dir="auto"
              />
            </F>
            <F label={tr("Case type", "نوع الحالة")}>
              <Select
                value={p.case_type}
                onValueChange={(v) => set("case_type", v as CasePayload["case_type"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CASE_TYPES.map((d) => (
                    <SelectItem key={d} value={d}>
                      {label(d)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </F>
            <F label={tr("Briefing for students", "ملخّص للطلاب")} full>
              <textarea
                value={p.summary}
                onChange={(e) => set("summary", e.target.value)}
                maxLength={800}
              />
            </F>
            <F label={tr("Briefing for students (Arabic)", "ملخّص للطلاب (بالعربية)")} full>
              <textarea
                dir="rtl"
                value={p.summary_ar}
                onChange={(e) => set("summary_ar", e.target.value)}
                maxLength={800}
              />
            </F>
            <F
              label={tr("Learning objectives (one per line)", "الأهداف التعليمية (سطر لكل هدف)")}
              full
            >
              <Lines value={p.objectives} onChange={(v) => set("objectives", v)} />
            </F>
            <F label={tr("Estimated minutes", "المدة التقديرية بالدقائق")}>
              <input
                type="number"
                min={5}
                max={120}
                value={p.estimated_minutes}
                onChange={(e) => set("estimated_minutes", Number(e.target.value) || 20)}
              />
            </F>
          </div>
        </TabsContent>

        <TabsContent value="patient" className="card mt-4">
          <div className="mb-6 flex flex-wrap items-center gap-4">
            <PatientAvatar
              src={
                media[p.identity.portrait] ??
                (p.identity.portrait.startsWith("/") ? p.identity.portrait : "")
              }
              name={p.identity.name || "Patient"}
              size={88}
            />
            <label className="outlined-button cursor-pointer">
              <ImagePlus size={15} />
              {uploading
                ? tr("Uploading…", "جارٍ الرفع…")
                : tr("Upload portrait", "رفع صورة المريض")}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={Boolean(uploading)}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f)
                    void upload(f, (path) => set("identity", { ...p.identity, portrait: path }));
                  e.target.value = "";
                }}
              />
            </label>
            {p.identity.portrait && (
              <button
                className="danger-button"
                onClick={() => set("identity", { ...p.identity, portrait: "" })}
              >
                <Trash2 size={15} />
                {tr("Remove", "إزالة")}
              </button>
            )}
          </div>
          <div className="form-grid">
            <F label={tr("Patient name", "اسم المريض")}>
              <input
                value={p.identity.name}
                onChange={(e) => set("identity", { ...p.identity, name: e.target.value })}
                maxLength={120}
              />
            </F>
            <F label={tr("Patient name (Arabic)", "اسم المريض (بالعربية)")}>
              <input
                dir="rtl"
                value={p.identity.name_ar}
                onChange={(e) => set("identity", { ...p.identity, name_ar: e.target.value })}
                maxLength={120}
              />
            </F>
            <F label={tr("Age", "العمر")}>
              <input
                type="number"
                min={1}
                max={110}
                value={p.identity.age}
                onChange={(e) =>
                  set("identity", { ...p.identity, age: Number(e.target.value) || 1 })
                }
              />
            </F>
            <F label={tr("Sex", "الجنس")}>
              <Select
                value={p.identity.sex}
                onValueChange={(v) =>
                  set("identity", { ...p.identity, sex: v as "male" | "female" })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">{tr("Male", "ذكر")}</SelectItem>
                  <SelectItem value="female">{tr("Female", "أنثى")}</SelectItem>
                </SelectContent>
              </Select>
            </F>
            <F label={tr("Occupation", "المهنة")}>
              <input
                value={p.identity.occupation}
                onChange={(e) => set("identity", { ...p.identity, occupation: e.target.value })}
                maxLength={160}
              />
            </F>
            <F label={tr("Voice for spoken replies", "صوت الردود المنطوقة")}>
              <Select
                value={p.voice}
                onValueChange={(v) => set("voice", v as CasePayload["voice"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VOICES.map((v) => (
                    <SelectItem key={v} value={v}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </F>
            <F
              label={tr("Chief complaint, in the patient's words", "الشكوى الرئيسية بكلمات المريض")}
              full
            >
              <input
                value={p.identity.chiefComplaint}
                onChange={(e) => set("identity", { ...p.identity, chiefComplaint: e.target.value })}
                maxLength={400}
              />
            </F>
            <F label={tr("Chief complaint (Arabic)", "الشكوى الرئيسية (بالعربية)")} full>
              <input
                dir="rtl"
                value={p.identity.chiefComplaint_ar}
                onChange={(e) =>
                  set("identity", { ...p.identity, chiefComplaint_ar: e.target.value })
                }
                maxLength={400}
              />
            </F>
            <F label={tr("Personality type", "نوع الشخصية")}>
              <Select
                value={p.personality_type}
                onValueChange={(v) => set("personality_type", v as CasePayload["personality_type"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERSONALITY_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {lang === "ar" ? PERSONALITY_LABEL[t]?.ar : PERSONALITY_LABEL[t]?.en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </F>
            <F label={tr("How the patient speaks and behaves", "كيف يتكلم المريض ويتصرف")} full>
              <textarea
                value={p.personality}
                onChange={(e) => set("personality", e.target.value)}
                maxLength={1500}
                placeholder={tr(
                  "Affects wording and mood only. It never changes the clinical facts.",
                  "يؤثر على الأسلوب والمزاج فقط، ولا يغيّر الحقائق السريرية.",
                )}
              />
            </F>
          </div>
        </TabsContent>

        <TabsContent value="facts" className="mt-4 grid gap-4">
          <p className="muted text-sm">
            {tr(
              "These statements are everything the patient knows. The AI patient may rephrase them in character but cannot add to them. The student must ask to hear the ones marked “only if asked”.",
              "هذه العبارات هي كل ما يعرفه المريض. يمكن للمريض الافتراضي إعادة صياغتها بأسلوبه لكنه لا يضيف عليها. على الطالب أن يسأل ليسمع المعلّم عليها «عند السؤال فقط».",
            )}
          </p>
          {p.facts.map((f, i) => {
            const upd = (patch: Partial<typeof f>) =>
              set(
                "facts",
                p.facts.map((x, j) => (j === i ? { ...x, ...patch } : x)),
              );
            return (
              <div key={i} className="card">
                <div className="form-grid">
                  <F label={tr("Topic (what the question is about)", "الموضوع (عمّ يدور السؤال)")}>
                    <input
                      value={f.topic}
                      onChange={(e) => upd({ topic: e.target.value })}
                      maxLength={200}
                    />
                  </F>
                  <div className="grid grid-cols-2 gap-3">
                    <F label={tr("History area", "محور القصة")}>
                      <Select
                        value={f.category}
                        onValueChange={(v) => upd({ category: v as typeof f.category })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FACT_CATEGORIES.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c.replace(/_/g, " ")}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </F>
                    <F label="ID">
                      <input
                        dir="ltr"
                        value={f.id}
                        onChange={(e) =>
                          upd({ id: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })
                        }
                        maxLength={60}
                      />
                    </F>
                  </div>
                  <F label={tr("Patient's answer", "إجابة المريض")} full>
                    <textarea
                      value={f.answer}
                      onChange={(e) => upd({ answer: e.target.value })}
                      maxLength={1200}
                      style={{ minHeight: 64 }}
                    />
                  </F>
                  <F label={tr("Patient's answer (Arabic)", "إجابة المريض (بالعربية)")} full>
                    <textarea
                      dir="rtl"
                      value={f.answer_ar}
                      onChange={(e) => upd({ answer_ar: e.target.value })}
                      maxLength={1200}
                      style={{ minHeight: 64 }}
                    />
                  </F>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-5 text-sm">
                  <label className="flex items-center gap-2">
                    <Switch
                      checked={f.visibility === "asked"}
                      onCheckedChange={(v) => upd({ visibility: v ? "asked" : "natural" })}
                    />
                    {tr("Only if asked", "عند السؤال فقط")}
                  </label>
                  <label className="flex items-center gap-2">
                    <Switch checked={f.critical} onCheckedChange={(v) => upd({ critical: v })} />
                    {tr("Critical (counts double)", "أساسية (تُحتسب مضاعفة)")}
                  </label>
                  <button
                    className="danger-button ms-auto"
                    disabled={p.facts.length <= 5}
                    onClick={() =>
                      set(
                        "facts",
                        p.facts.filter((_, j) => j !== i),
                      )
                    }
                  >
                    <Trash2 size={15} />
                    {tr("Remove", "حذف")}
                  </button>
                </div>
              </div>
            );
          })}
          <button
            className="outlined-button w-fit"
            onClick={() =>
              set("facts", [
                ...p.facts,
                {
                  id: `fact_${p.facts.length + 1}`,
                  category: "hpi",
                  topic: "",
                  answer: "",
                  answer_ar: "",
                  visibility: "asked",
                  critical: false,
                },
              ])
            }
          >
            <Plus size={15} />
            {tr("Add a fact", "إضافة معلومة")}
          </button>
        </TabsContent>

        <TabsContent value="exams" className="mt-4 grid gap-4">
          <p className="muted text-sm">
            {tr(
              "Students see a result only after requesting that examination, and only the text and image you enter here. Anything not listed is reported as unavailable in this simulation.",
              "يرى الطلاب النتيجة فقط بعد طلب الفحص، وفقط النص والصورة التي تُدخلها هنا. ما ليس في القائمة يظهر غير متاح في هذه المحاكاة.",
            )}
          </p>
          {p.examinations.map((x, i) => {
            const upd = (patch: Partial<typeof x>) =>
              set(
                "examinations",
                p.examinations.map((y, j) => (j === i ? { ...y, ...patch } : y)),
              );
            return (
              <div key={x.id + i} className="card">
                <div className="form-grid">
                  <F label={tr("Examination", "الفحص")}>
                    <input
                      value={x.name}
                      onChange={(e) => upd({ name: e.target.value })}
                      maxLength={160}
                    />
                  </F>
                  <F label={tr("Examination (Arabic)", "الفحص (بالعربية)")}>
                    <input
                      dir="rtl"
                      value={x.name_ar}
                      onChange={(e) => upd({ name_ar: e.target.value })}
                      maxLength={160}
                    />
                  </F>
                  <F label={tr("Result shown to the student", "النتيجة التي تظهر للطالب")} full>
                    <textarea
                      value={x.result}
                      onChange={(e) => upd({ result: e.target.value })}
                      maxLength={2500}
                    />
                  </F>
                  <F label={tr("Result (Arabic)", "النتيجة (بالعربية)")} full>
                    <textarea
                      dir="rtl"
                      value={x.result_ar}
                      onChange={(e) => upd({ result_ar: e.target.value })}
                      maxLength={2500}
                    />
                  </F>
                  <F
                    label={tr(
                      "Instructions shown with the result (optional)",
                      "تعليمات تظهر مع النتيجة (اختياري)",
                    )}
                  >
                    <input
                      value={x.instructions}
                      onChange={(e) => upd({ instructions: e.target.value })}
                      maxLength={1000}
                    />
                  </F>
                  <F
                    label={tr("Interpretation (hidden from students)", "التفسير (مخفي عن الطلاب)")}
                  >
                    <input
                      value={x.interpretation}
                      onChange={(e) => upd({ interpretation: e.target.value })}
                      maxLength={2500}
                    />
                  </F>
                </div>
                {x.id === "radiograph" && (
                  <p className="muted mt-4 text-xs">
                    Educational illustration – Not for clinical diagnosis
                  </p>
                )}
                {x.image_path && media[x.image_path] && (
                  <img
                    src={media[x.image_path]}
                    alt={x.name}
                    className="mt-4 max-h-56 rounded-md border border-border"
                  />
                )}
                <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
                  <label className="flex items-center gap-2">
                    <Switch
                      checked={x.recommended}
                      onCheckedChange={(v) => upd({ recommended: v })}
                    />
                    {tr("Indicated for this case (scored)", "مستطبّ في هذه الحالة (يُحتسب)")}
                  </label>
                  <label className="outlined-button cursor-pointer">
                    <ImagePlus size={15} />
                    {x.image_path
                      ? tr("Replace image", "استبدال الصورة")
                      : tr("Add image or radiograph", "إضافة صورة أو صورة شعاعية")}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={Boolean(uploading)}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void upload(f, (path) => upd({ image_path: path }));
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {x.image_path && (
                    <button className="text-button" onClick={() => upd({ image_path: "" })}>
                      {tr("Remove image", "إزالة الصورة")}
                    </button>
                  )}
                  <button
                    className="danger-button ms-auto"
                    disabled={p.examinations.length <= 1}
                    onClick={() =>
                      set(
                        "examinations",
                        p.examinations.filter((_, j) => j !== i),
                      )
                    }
                  >
                    <Trash2 size={15} />
                    {tr("Remove", "حذف")}
                  </button>
                </div>
              </div>
            );
          })}
          <div className="flex flex-wrap gap-2">
            {unusedExams.map((e) => (
              <button
                key={e.id}
                className="outlined-button"
                onClick={() =>
                  set("examinations", [
                    ...p.examinations,
                    {
                      id: e.id,
                      name: e.en,
                      name_ar: e.ar,
                      result: "",
                      result_ar: "",
                      instructions: "",
                      interpretation: "",
                      image_path: "",
                      recommended: false,
                    },
                  ])
                }
              >
                <Plus size={14} />
                {lang === "ar" ? e.ar : e.en}
              </button>
            ))}
            <button
              className="outlined-button"
              onClick={() =>
                set("examinations", [
                  ...p.examinations,
                  {
                    id: `custom_${p.examinations.length + 1}`,
                    name: "",
                    name_ar: "",
                    result: "",
                    result_ar: "",
                    instructions: "",
                    interpretation: "",
                    image_path: "",
                    recommended: false,
                  },
                ])
              }
            >
              <Plus size={14} />
              {tr("Other examination", "فحص آخر")}
            </button>
          </div>
        </TabsContent>

        <TabsContent value="key" className="card mt-4">
          <p className="muted mb-5 text-sm">
            {tr(
              "Never shown to students during an encounter and never given to the AI patient. Used only to assess submissions.",
              "لا يظهر للطلاب أثناء المقابلة ولا يُعطى للمريض الافتراضي. يُستخدم فقط لتقييم الإجابات.",
            )}
          </p>
          <div className="form-grid">
            {p.specialty === "Endodontics" ? (
              <>
                <F label={tr("Pulpal diagnosis", "التشخيص اللبّي")}>
                  <input
                    value={p.pulpal_diagnosis}
                    onChange={(e) => set("pulpal_diagnosis", e.target.value)}
                    maxLength={600}
                  />
                </F>
                <F label={tr("Apical diagnosis", "التشخيص الذروي")}>
                  <input
                    value={p.apical_diagnosis}
                    onChange={(e) => set("apical_diagnosis", e.target.value)}
                    maxLength={600}
                  />
                </F>
                {!p.pulpal_diagnosis && !p.apical_diagnosis && p.diagnosis && (
                  <p className="muted full text-sm">
                    {tr("Legacy combined diagnosis:", "التشخيص المشترك السابق:")} {p.diagnosis}
                  </p>
                )}
              </>
            ) : (
              <F label={tr("Primary diagnosis", "التشخيص الأساسي")} full>
                <input
                  value={p.diagnosis}
                  onChange={(e) => set("diagnosis", e.target.value)}
                  maxLength={600}
                />
              </F>
            )}
            <F
              label={tr(
                "Differential diagnoses (one per line)",
                "التشاخيص التفريقية (سطر لكل واحد)",
              )}
              full
            >
              <Lines value={p.differentials} onChange={(v) => set("differentials", v)} />
            </F>
            <F label={tr("Supporting evidence and reasoning", "الأدلة الداعمة والتعليل")} full>
              <textarea
                value={p.reasoning}
                onChange={(e) => set("reasoning", e.target.value)}
                maxLength={4000}
              />
            </F>
            <F label={tr("Correct interpretation of findings", "التفسير الصحيح للنتائج")} full>
              <textarea
                value={p.interpretation}
                onChange={(e) => set("interpretation", e.target.value)}
                maxLength={4000}
              />
            </F>
            <F label={tr("Radiographic interpretation", "التفسير الشعاعي")} full>
              <textarea
                value={p.radiographic_interpretation}
                onChange={(e) => set("radiographic_interpretation", e.target.value)}
                maxLength={3000}
              />
            </F>
            <F
              label={tr("Critical findings (one per line)", "النتائج الأساسية (سطر لكل نتيجة)")}
              full
            >
              <Lines value={p.critical_findings} onChange={(v) => set("critical_findings", v)} />
            </F>
            <F
              label={tr(
                "Important negative findings (one per line)",
                "النتائج السلبية المهمة (سطر لكل نتيجة)",
              )}
              full
            >
              <Lines value={p.negative_findings} onChange={(v) => set("negative_findings", v)} />
            </F>
            <F label={tr("Treatment plan", "خطة العلاج")} full>
              <textarea
                value={p.treatment_plan}
                onChange={(e) => set("treatment_plan", e.target.value)}
                maxLength={4000}
              />
            </F>
            <F label={tr("Follow-up", "المتابعة")}>
              <textarea
                value={p.follow_up}
                onChange={(e) => set("follow_up", e.target.value)}
                maxLength={2000}
              />
            </F>
            <F label={tr("Patient education", "تثقيف المريض")}>
              <textarea
                value={p.patient_education}
                onChange={(e) => set("patient_education", e.target.value)}
                maxLength={2000}
              />
            </F>
            <F
              label={tr(
                "Common mistakes (one per line; shown in the student's report)",
                "أخطاء شائعة (سطر لكل خطأ؛ تظهر في تقرير الطالب)",
              )}
              full
            >
              <Lines value={p.common_mistakes} onChange={(v) => set("common_mistakes", v)} />
            </F>
            <div className="field full">
              <span className="mb-1 block text-[13px] font-semibold">
                {tr("References and further reading", "مراجع وقراءات إضافية")}
              </span>
              <p className="muted mb-3 text-xs">
                {tr(
                  "References in AI drafts are suggestions. Look each one up, correct it, then tick “Verified”. Students only see verified references in their report.",
                  "المراجع في مسودات الذكاء الاصطناعي اقتراحات. ابحث عن كل مرجع وصحّحه ثم ضع علامة «تم التحقق». لا يرى الطلاب في تقريرهم إلا المراجع التي تم التحقق منها.",
                )}
              </p>
              <div className="grid gap-2">
                {p.references.map((r, i) => {
                  const upd = (patch: Partial<typeof r>) =>
                    set(
                      "references",
                      p.references.map((x, j) => (j === i ? { ...x, ...patch } : x)),
                    );
                  return (
                    <div
                      key={i}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-lg border border-border p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                    >
                      <input
                        className="select-input col-span-2 sm:col-span-1"
                        aria-label={tr(`Reference ${i + 1}`, `المرجع ${i + 1}`)}
                        value={r.text}
                        maxLength={400}
                        dir="auto"
                        onChange={(e) => upd({ text: e.target.value, verified: false })}
                      />
                      <label className="flex items-center gap-2 text-sm">
                        <Switch
                          checked={r.verified}
                          disabled={!r.text.trim()}
                          onCheckedChange={(v) => upd({ verified: v })}
                        />
                        {r.verified
                          ? tr("Verified", "تم التحقق")
                          : tr("Not verified", "لم يُتحقق منه")}
                      </label>
                      <button
                        type="button"
                        className="danger-button justify-self-end"
                        aria-label={tr("Remove reference", "حذف المرجع")}
                        onClick={() =>
                          set(
                            "references",
                            p.references.filter((_, j) => j !== i),
                          )
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
                <button
                  type="button"
                  className="text-button w-fit"
                  disabled={p.references.length >= 12}
                  onClick={() =>
                    set("references", [...p.references, { text: "", verified: false }])
                  }
                >
                  <Plus size={14} />
                  {tr("Add a reference", "إضافة مرجع")}
                </button>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="rubric" className="mt-4 grid gap-4">
          <p className="muted text-sm">
            {tr(
              "Weights must total 100. History and examination are scored automatically from what the student elicited and requested. Every other criterion is scored from your checklist: each item is met, partly met or not met.",
              "يجب أن يكون مجموع الأوزان 100. تُحتسب القصة المرضية والفحوص تلقائيًا ممّا استخلصه الطالب وطلبه. باقي المعايير تُحتسب من قائمتك: كل بند تحقّق أو تحقّق جزئيًا أو لم يتحقّق.",
            )}
          </p>
          {p.rubric.map((r, i) => {
            const upd = (patch: Partial<typeof r>) =>
              set(
                "rubric",
                p.rubric.map((y, j) => (j === i ? { ...y, ...patch } : y)),
              );
            const auto = r.key === "history" || r.key === "examination";
            return (
              <div key={r.key} className="card">
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
                  <F label={tr("Criterion", "المعيار")}>
                    <input
                      value={r.category}
                      onChange={(e) => upd({ category: e.target.value })}
                      maxLength={80}
                    />
                  </F>
                  <F label={tr("Points", "النقاط")}>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={r.weight}
                      onChange={(e) => upd({ weight: Number(e.target.value) || 0 })}
                    />
                  </F>
                </div>
                <div className="mt-4">
                  <F
                    label={tr(
                      "Expected behaviour (shown in the student's report)",
                      "السلوك المتوقَّع (يظهر في تقرير الطالب)",
                    )}
                  >
                    <textarea
                      value={r.criteria}
                      onChange={(e) => upd({ criteria: e.target.value })}
                      maxLength={1500}
                      style={{ minHeight: 60 }}
                    />
                  </F>
                </div>
                {auto ? (
                  <p className="muted mt-3 text-xs">
                    {r.key === "history"
                      ? tr(
                          "Scored from the History tab: share of facts elicited, critical facts counting double.",
                          "يُحتسب من تبويب القصة: نسبة المعلومات المستخلصة، والأساسية مضاعفة.",
                        )
                      : tr(
                          "Scored from the Examinations tab: share of indicated examinations requested.",
                          "يُحتسب من تبويب الفحوص: نسبة الفحوص المستطبّة المطلوبة.",
                        )}
                  </p>
                ) : (
                  <div className="mt-4 grid gap-2">
                    <span className="text-[13px] font-semibold">
                      {tr("Checklist items", "بنود القائمة")}
                    </span>
                    {r.items.map((it, k) => (
                      <div key={it.id} className="flex gap-2">
                        <input
                          className="select-input"
                          aria-label={tr("Checklist item", "بند")}
                          value={it.text}
                          maxLength={400}
                          onChange={(e) =>
                            upd({
                              items: r.items.map((z, n) =>
                                n === k ? { ...z, text: e.target.value } : z,
                              ),
                            })
                          }
                        />
                        <button
                          className="danger-button"
                          aria-label={tr("Remove item", "حذف البند")}
                          onClick={() => upd({ items: r.items.filter((_, n) => n !== k) })}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                    <button
                      className="text-button w-fit"
                      disabled={r.items.length >= 12}
                      onClick={() =>
                        upd({
                          items: [
                            ...r.items,
                            { id: `${r.key[0]}${Date.now().toString(36)}`, text: "" },
                          ],
                        })
                      }
                    >
                      <Plus size={14} />
                      {tr("Add item", "إضافة بند")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </TabsContent>

        {meta && editor && (
          <TabsContent value="review" className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="card lg:col-span-2">
              <h2 className="card-title">{tr("Before you approve", "قبل الاعتماد")}</h2>
              {publishProblems.length > 0 && (
                <div role="alert" className="info-banner">
                  <strong>
                    {tr(
                      "Complete before approval or publication",
                      "أكمل هذه المتطلبات قبل الاعتماد أو النشر",
                    )}
                  </strong>
                  <ul className="mt-2 list-disc ps-5">
                    {publishProblems.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="muted mt-1 text-sm">
                {tr(
                  "A quick check of what students will rely on. Open any line to fix it. The best check is still to test the patient yourself.",
                  "فحص سريع لما سيعتمد عليه الطلاب. افتح أي بند لتصحيحه. وأفضل فحص هو أن تجرّب المريض بنفسك.",
                )}
              </p>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {checklist.map((c) => (
                  <li key={c.key}>
                    <button
                      type="button"
                      className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg border border-border p-3 text-start text-sm hover:bg-accent"
                      onClick={() => setTab(c.tab)}
                    >
                      {c.ok ? (
                        <Check size={16} className="text-primary" />
                      ) : (
                        <CircleAlert size={16} className="text-[var(--amber)]" />
                      )}
                      <span>{checkText[c.key][c.ok ? 0 : 1]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card lg:col-span-2">
              <h2 className="card-title">{tr("Diagnosis and publication", "التشخيص والنشر")}</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {p.pulpal_diagnosis || p.apical_diagnosis ? (
                  <>
                    <div>
                      <span className="eyebrow">{tr("Pulpal diagnosis", "التشخيص اللبّي")}</span>
                      <p className="mt-1 text-sm">{p.pulpal_diagnosis || "—"}</p>
                    </div>
                    <div>
                      <span className="eyebrow">{tr("Apical diagnosis", "التشخيص الذروي")}</span>
                      <p className="mt-1 text-sm">{p.apical_diagnosis || "—"}</p>
                    </div>
                  </>
                ) : (
                  <div className="md:col-span-2">
                    <span className="eyebrow">
                      {p.specialty === "Endodontics"
                        ? tr("Legacy combined diagnosis", "التشخيص المشترك السابق")
                        : tr("Primary diagnosis", "التشخيص الأساسي")}
                    </span>
                    <p className="mt-1 text-sm">{p.diagnosis}</p>
                  </div>
                )}
                <div>
                  <span className="eyebrow">{tr("Review status", "حالة المراجعة")}</span>
                  <p className="mt-1 text-sm">
                    {meta.status === "Under Review"
                      ? tr("Awaiting Doctor Review", "بانتظار مراجعة الطبيب")
                      : label(meta.status)}
                  </p>
                </div>
                <div>
                  <span className="eyebrow">{tr("Publication status", "حالة النشر")}</span>
                  <p className="mt-1 text-sm">
                    {meta.status === "Published"
                      ? tr("Published", "منشورة")
                      : tr("Unpublished / Draft", "غير منشورة / مسودة")}
                  </p>
                </div>
              </div>
            </div>
            <div className="card">
              <h2 className="card-title">{tr("Decision", "القرار")}</h2>
              <p className="muted mt-1 text-sm">
                {tr(
                  "AI Draft or Draft → Under Review → Approved → Published. Students see a case only while it is Published.",
                  "مسودة ← قيد المراجعة ← معتمدة ← منشورة. يرى الطلاب الحالة فقط عندما تكون منشورة.",
                )}
              </p>
              {meta.review_comments && <p className="info-banner">{meta.review_comments}</p>}
              <div className="field mt-4">
                <label htmlFor="review-note">
                  {tr(
                    "Comments (recorded with your name and the time)",
                    "تعليقات (تُسجَّل مع اسمك والوقت)",
                  )}
                </label>
                <textarea
                  id="review-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={5000}
                  dir="auto"
                />
              </div>
              <div className="form-actions flex-wrap">
                {meta.status === "Under Review" && (
                  <button
                    className="primary-button"
                    disabled={
                      move.isPending || both.isPending || dirty || publishProblems.length > 0
                    }
                    onClick={() => both.mutate()}
                  >
                    {both.isPending
                      ? tr("Publishing…", "جارٍ النشر…")
                      : tr("Approve and publish", "اعتماد ونشر")}
                  </button>
                )}
                {caseActions(meta.status).map((a) => (
                  <button
                    key={a}
                    className={
                      a === "request_revision" ||
                      a === "unpublish" ||
                      (a === "approve" && meta.status === "Under Review")
                        ? "outlined-button !mt-0"
                        : "primary-button"
                    }
                    disabled={
                      move.isPending ||
                      both.isPending ||
                      dirty ||
                      (["approve", "publish"].includes(a) && publishProblems.length > 0) ||
                      (a === "request_revision" && note.trim().length < 3)
                    }
                    onClick={() =>
                      move.mutate({ data: { id: meta.id, version: meta.version, action: a, note } })
                    }
                  >
                    {move.isPending && move.variables?.data.action === a
                      ? tr("Recording…", "جارٍ التسجيل…")
                      : actionLabel[a]}
                  </button>
                ))}
              </div>
              {decisionError && (
                <div className="info-banner" role="alert">
                  {decisionError}
                  <p>
                    {tr(
                      "Your comments are kept. Check the latest status before retrying the decision.",
                      "تعليقاتك محفوظة. تحقق من أحدث حالة قبل إعادة القرار.",
                    )}
                  </p>
                  <button
                    className="outlined-button !mt-2"
                    onClick={() => void qc.invalidateQueries({ queryKey: ["case-editor"] })}
                  >
                    {tr("Refresh review status", "تحديث حالة المراجعة")}
                  </button>
                </div>
              )}
              {dirty && (
                <p className="muted mt-3 text-xs">
                  {tr(
                    "Save your changes before recording a decision.",
                    "احفظ تغييراتك قبل تسجيل القرار.",
                  )}
                </p>
              )}
            </div>
            <div className="card">
              <h2 className="card-title">{tr("Review history", "سجل المراجعة")}</h2>
              {editor.approvals.length ? (
                <ul className="mt-3 grid gap-3 text-sm">
                  {editor.approvals.map((a) => (
                    <li
                      key={a.id}
                      className="border-t border-border pt-3 first:border-0 first:pt-0"
                    >
                      <strong>{a.decision}</strong> ·{" "}
                      {tr(`version ${a.version}`, `الإصدار ${a.version}`)}
                      <span className="muted block text-xs">
                        {a.doctor} ·{" "}
                        {new Date(a.created_at).toLocaleString(lang === "ar" ? "ar" : "en-GB")}
                      </span>
                      {a.comments && (
                        <p className="muted" dir="auto">
                          {a.comments}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted mt-3 text-sm">
                  {tr("No decisions recorded yet.", "لم تُسجَّل قرارات بعد.")}
                </p>
              )}
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
