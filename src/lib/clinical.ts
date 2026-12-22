import { z } from "zod";

/* ---------- Shared, browser-safe clinical model ---------- */

export const LANGS = ["en", "ar"] as const;
export type Lang = (typeof LANGS)[number];

export const FACT_CATEGORIES = [
  "chief_complaint",
  "hpi",
  "pain",
  "medical",
  "medications",
  "allergies",
  "dental",
  "previous_treatment",
  "risk_factors",
  "concerns",
] as const;
export type FactCategory = (typeof FACT_CATEGORIES)[number];

export const factSchema = z.object({
  id: z.string().min(1).max(60),
  category: z.enum(FACT_CATEGORIES).default("hpi"),
  topic: z.string().min(1).max(200),
  answer: z.string().min(1).max(1200),
  answer_ar: z.string().max(1200).default(""),
  visibility: z.enum(["natural", "asked"]).default("asked"),
  critical: z.boolean().default(false),
});
export type PatientFact = z.infer<typeof factSchema>;

export const PERSONALITY_TYPES = [
  "anxious",
  "calm",
  "elderly",
  "child",
  "difficult",
  "limited_knowledge",
  "fearful",
] as const;
export type PersonalityType = (typeof PERSONALITY_TYPES)[number];

export const VOICES = [
  "Kore",
  "Charon",
  "Puck",
  "Aoede",
  "Leda",
  "Orus",
  "Gacrux",
  "Sulafat",
] as const;

export const identitySchema = z.object({
  name: z.string().min(1).max(120),
  name_ar: z.string().max(120).default(""),
  age: z.number().int().min(1).max(110),
  sex: z.enum(["male", "female"]).default("male"),
  occupation: z.string().max(160).default(""),
  chiefComplaint: z.string().min(1).max(400),
  chiefComplaint_ar: z.string().max(400).default(""),
  portrait: z.string().max(600).default(""),
});
export type PatientIdentity = z.infer<typeof identitySchema>;

/** What a student may see about the patient before and during the interview. */
export const patientPublicSchema = z.object({
  name: z.string().default(""),
  name_ar: z.string().default(""),
  age: z.number().default(0),
  sex: z.string().default(""),
  portrait: z.string().default(""),
  personality_type: z.string().default("calm"),
  chiefComplaint: z.string().default(""),
  chiefComplaint_ar: z.string().default(""),
});
export type PatientPublic = z.infer<typeof patientPublicSchema>;

export const EXAM_CATALOG = [
  { id: "extraoral", en: "Extraoral examination", ar: "الفحص خارج الفم" },
  { id: "intraoral", en: "Intraoral soft-tissue examination", ar: "فحص الأنسجة الرخوة داخل الفم" },
  { id: "visual", en: "Visual inspection of the tooth", ar: "المعاينة البصرية للسن" },
  { id: "percussion", en: "Percussion test", ar: "اختبار القرع" },
  { id: "palpation", en: "Palpation", ar: "الجس" },
  { id: "cold", en: "Cold test", ar: "اختبار البرودة" },
  { id: "heat", en: "Heat test", ar: "اختبار الحرارة" },
  { id: "ept", en: "Electric pulp test", ar: "اختبار اللب الكهربائي" },
  { id: "probing", en: "Periodontal probing", ar: "سبر اللثة" },
  { id: "mobility", en: "Mobility assessment", ar: "تقييم حركة السن" },
  { id: "bite", en: "Bite test", ar: "اختبار العض" },
  { id: "radiograph", en: "Radiographic examination", ar: "الفحص الشعاعي" },
] as const;

export const examSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9_-]+$/),
  name: z.string().min(1).max(160),
  name_ar: z.string().max(160).default(""),
  result: z.string().min(1).max(2500),
  result_ar: z.string().max(2500).default(""),
  instructions: z.string().max(1000).default(""),
  interpretation: z.string().max(2500).default(""),
  image_path: z.string().max(600).default(""),
  recommended: z.boolean().default(true),
});
export type CaseExam = z.infer<typeof examSchema>;

export const RUBRIC_KEYS = [
  "history",
  "examination",
  "reasoning",
  "diagnosis",
  "radiograph",
  "treatment",
  "communication",
] as const;
export type RubricKey = (typeof RUBRIC_KEYS)[number];

export const rubricCategorySchema = z.object({
  key: z.enum(RUBRIC_KEYS),
  category: z.string().min(1).max(80),
  weight: z.number().min(0).max(100),
  criteria: z.string().max(1500).default(""),
  items: z
    .array(z.object({ id: z.string().min(1).max(40), text: z.string().min(1).max(400) }))
    .max(12)
    .default([]),
});
export type RubricCategory = z.infer<typeof rubricCategorySchema>;
export const rubricSchema = z.array(rubricCategorySchema).min(1);

export const DEFAULT_RUBRIC: RubricCategory[] = [
  {
    key: "history",
    category: "History Taking",
    weight: 20,
    criteria:
      "Scored from the patient facts the student actually elicited. Critical facts count double.",
    items: [],
  },
  {
    key: "examination",
    category: "Examination Selection",
    weight: 15,
    criteria: "Scored from the indicated examinations the student requested.",
    items: [],
  },
  { key: "reasoning", category: "Clinical Reasoning", weight: 20, criteria: "", items: [] },
  { key: "diagnosis", category: "Diagnosis", weight: 20, criteria: "", items: [] },
  {
    key: "radiograph",
    category: "Radiographic Interpretation",
    weight: 10,
    criteria: "",
    items: [],
  },
  { key: "treatment", category: "Treatment Planning", weight: 10, criteria: "", items: [] },
  { key: "communication", category: "Patient Communication", weight: 5, criteria: "", items: [] },
];

export function rubricTotal(rubric: { weight: number }[]) {
  return Math.round(rubric.reduce((t, r) => t + r.weight, 0) * 10) / 10;
}

export const SPECIALTIES = [
  "Endodontics",
  "Restorative Dentistry",
  "Periodontology",
  "Prosthodontics",
  "Oral Surgery",
  "Pediatric Dentistry",
  "Oral Medicine",
  "Orthodontics",
  "Dental Emergencies",
] as const;
export const DIFFICULTIES = ["Beginner", "Intermediate", "Advanced", "Expert"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const CASE_TYPES = [
  "Routine consultation",
  "Emergency",
  "Referral",
  "Review visit",
  "Simulated / Educational",
] as const;
export const MODES = ["Guided", "Independent", "Exam"] as const;
export type Mode = (typeof MODES)[number];
/** Attempts started before learning modes existed were unassisted. */
export function asMode(value: string): Mode {
  return MODES.find((m) => m === value) ?? "Independent";
}
/** An exam interview ends when its time limit has passed. Other modes are untimed. */
export function examExpired(
  mode: string,
  startedAt: string,
  limitMinutes: number | null,
  now = Date.now(),
) {
  return (
    mode === "Exam" &&
    limitMinutes != null &&
    now > new Date(startedAt).getTime() + limitMinutes * 60_000
  );
}
export const MAX_HINTS = 15;

/** A reading suggestion. Students only ever see it once a doctor has ticked it as verified. */
export const referenceSchema = z.preprocess(
  (value) => (typeof value === "string" ? { text: value, verified: false } : value),
  z.object({ text: z.string().min(1).max(400), verified: z.boolean().default(false) }),
);
export type CaseReference = z.infer<typeof referenceSchema>;
export function verifiedReferences(list: unknown): string[] {
  const parsed = z.array(referenceSchema).safeParse(list);
  return parsed.success ? parsed.data.filter((r) => r.verified).map((r) => r.text) : [];
}

/** What a doctor should look at before approving. Nothing here blocks approval except what validateCasePayload already blocks. */
export function reviewChecklist(p: {
  topic: string;
  objectives: string[];
  facts: { critical: boolean; answer_ar: string }[];
  examinations: { recommended: boolean }[];
  negative_findings: string[];
  common_mistakes: string[];
  references: { verified: boolean }[];
  rubric: { weight: number }[];
}) {
  const unverified = p.references.filter((r) => !r.verified).length;
  return [
    { key: "topic", tab: "overview", ok: p.topic.trim().length > 0 },
    { key: "objectives", tab: "overview", ok: p.objectives.length > 0 },
    { key: "critical", tab: "facts", ok: p.facts.some((f) => f.critical) },
    { key: "arabic", tab: "facts", ok: p.facts.every((f) => f.answer_ar.trim().length > 0) },
    { key: "indicated", tab: "exams", ok: p.examinations.some((e) => e.recommended) },
    { key: "negatives", tab: "key", ok: p.negative_findings.length > 0 },
    { key: "mistakes", tab: "key", ok: p.common_mistakes.length > 0 },
    { key: "references", tab: "key", ok: p.references.length > 0 && unverified === 0 },
    { key: "rubric", tab: "rubric", ok: rubricTotal(p.rubric) === 100 },
  ] as const;
}

/** Doctor-authored case, as saved by the editor. */
export const casePayloadSchema = z.object({
  title: z.string().trim().min(3).max(160),
  title_ar: z.string().max(160).default(""),
  specialty: z.string().min(2).max(60).default("Endodontics"),
  difficulty: z.enum(DIFFICULTIES).default("Intermediate"),
  topic: z.string().max(80).default(""),
  case_type: z.enum(CASE_TYPES).default("Routine consultation"),
  summary: z.string().max(800).default(""),
  summary_ar: z.string().max(800).default(""),
  estimated_minutes: z.number().int().min(5).max(120).default(20),
  objectives: z.array(z.string().min(1).max(300)).max(12).default([]),
  identity: identitySchema,
  personality_type: z.enum(PERSONALITY_TYPES).default("calm"),
  personality: z.string().min(3).max(1500),
  voice: z.enum(VOICES).default("Kore"),
  facts: z.array(factSchema).min(5).max(60),
  examinations: z.array(examSchema).min(1).max(25),
  // Kept for existing records and reports; new saves derive it from the two separate fields.
  diagnosis: z.string().max(600).default(""),
  pulpal_diagnosis: z.string().max(600).default(""),
  apical_diagnosis: z.string().max(600).default(""),
  differentials: z.array(z.string().min(1).max(300)).min(1).max(10),
  reasoning: z.string().min(3).max(4000),
  interpretation: z.string().max(4000).default(""),
  radiographic_interpretation: z.string().max(3000).default(""),
  expected_findings: z.string().max(3000).default(""),
  critical_findings: z.array(z.string().min(1).max(300)).max(12).default([]),
  negative_findings: z.array(z.string().min(1).max(300)).max(12).default([]),
  common_mistakes: z.array(z.string().min(1).max(400)).max(12).default([]),
  references: z.array(referenceSchema).max(12).default([]),
  treatment_plan: z.string().min(3).max(4000),
  follow_up: z.string().max(2000).default(""),
  patient_education: z.string().max(2000).default(""),
  rubric: rubricSchema,
});
export type CasePayload = z.infer<typeof casePayloadSchema>;

/**
 * A case image is either an image bundled with the app or a private upload stored in the owning
 * university's own folder. Anything else (another university's folder, an outside address) is refused.
 */
export function mediaPathAllowed(path: string, universityId: string | null | undefined): boolean {
  if (!path) return true;
  if (path.startsWith("/")) return !path.startsWith("//") && !path.includes("..");
  if (!universityId) return false;
  return new RegExp(`^${universityId}/[0-9a-f-]{36}\\.[a-z0-9]{1,5}$`).test(path);
}

/** Only an address its owner has confirmed may receive invitations or roles. */
export function verifiedEmail(user: {
  email?: string | undefined;
  email_confirmed_at?: string | undefined;
}): string | null {
  return user.email && user.email_confirmed_at ? user.email.trim().toLowerCase() : null;
}

/** The study assistant answers a question from the student: the conversation must end with the student's own turn. */
export function validAssistantThread(messages: readonly { role: string }[]): boolean {
  return messages.at(-1)?.role === "user";
}

export function combinedDiagnosis(pulpal: string, apical: string, legacy = "") {
  const parts = [pulpal.trim(), apical.trim()].filter(Boolean);
  return parts.length ? parts.join(" with ") : legacy.trim();
}

export function validateCasePayload(p: CasePayload): string[] {
  const problems: string[] = [];
  if (p.specialty === "Endodontics") {
    if (p.pulpal_diagnosis.trim().length < 3) problems.push("Add the pulpal diagnosis.");
    if (p.apical_diagnosis.trim().length < 3) problems.push("Add the apical diagnosis.");
  } else if (p.diagnosis.trim().length < 3) {
    problems.push("Add the primary diagnosis.");
  }
  if (rubricTotal(p.rubric) !== 100)
    problems.push(`Rubric weights must add up to 100 (currently ${rubricTotal(p.rubric)}).`);
  const factIds = new Set(p.facts.map((f) => f.id));
  if (factIds.size !== p.facts.length) problems.push("Every patient fact needs a unique ID.");
  const examIds = new Set(p.examinations.map((e) => e.id));
  if (examIds.size !== p.examinations.length) problems.push("Every examination needs a unique ID.");
  if (!p.examinations.some((e) => e.recommended))
    problems.push("Mark at least one examination as indicated.");
  for (const r of p.rubric) {
    if (r.key !== "history" && r.key !== "examination" && r.weight > 0 && r.items.length === 0)
      problems.push(`Add at least one checklist item to "${r.category}".`);
  }
  if (new Set(p.rubric.map((r) => r.key)).size !== p.rubric.length)
    problems.push("Each rubric category may appear once.");
  return problems;
}

export function publicPatient(
  p: Pick<CasePayload, "identity" | "personality_type">,
): PatientPublic {
  return {
    name: p.identity.name,
    name_ar: p.identity.name_ar,
    age: p.identity.age,
    sex: p.identity.sex,
    portrait: p.identity.portrait,
    personality_type: p.personality_type,
    chiefComplaint: p.identity.chiefComplaint,
    chiefComplaint_ar: p.identity.chiefComplaint_ar,
  };
}

/* ---------- Case workflow ---------- */

export const CASE_STATUSES = [
  "AI Draft",
  "Draft",
  "Under Review",
  "Revision Required",
  "Approved",
  "Published",
] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];
export type CaseAction = "submit" | "request_revision" | "approve" | "publish" | "unpublish";

export function caseActions(status: string): CaseAction[] {
  switch (status) {
    case "AI Draft":
    case "Draft":
    case "Revision Required":
      return ["submit"];
    case "Under Review":
      return ["approve", "request_revision"];
    case "Approved":
      return ["publish", "request_revision"];
    case "Published":
      return ["unpublish"];
    default:
      return [];
  }
}

/** A student may only practise on the published version they started on. Doctors may test any version of their own cases. */
export function caseAvailable(
  status: string,
  actualVersion: number,
  encounterVersion: number,
  preview = false,
) {
  if (actualVersion !== encounterVersion) return false;
  return preview || status === "Published";
}

/* ---------- Patient answers ---------- */

const UNKNOWN = {
  en: "I'm not sure about that, doctor. I haven't really noticed.",
  ar: "مش متأكد يا دكتور، ما انتبهت لهالشي.",
} as const;

export function factAnswer(f: PatientFact, lang: Lang) {
  return lang === "ar" && f.answer_ar ? f.answer_ar : f.answer;
}

/** Deterministic fallback: the doctor-approved wording of the selected facts, never anything else. */
export function groundedAnswer(ids: string[], facts: PatientFact[], lang: Lang = "en") {
  const unique = [...new Set(ids)];
  return (
    facts
      .filter((f) => unique.includes(f.id))
      .map((f) => factAnswer(f, lang))
      .join(" ") || UNKNOWN[lang]
  );
}

const DIAGNOSTIC_LEXICON = [
  "pulpitis",
  "necrosis",
  "necrotic",
  "periodontitis",
  "abscess",
  "irreversible",
  "reversible pulp",
  "apical",
  "periapical",
  "pulpectomy",
  "pulpotomy",
  "radiolucen",
  "differential",
  "diagnos",
  "التهاب اللب",
  "التهاب لب",
  "تموت اللب",
  "نخر اللب",
  "خراج",
  "ذروي",
  "حول الذروة",
  "تشخيص",
  "دواعم السن",
];

function norm(s: string) {
  return s.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "");
}

/** Clinical vocabulary a patient must not volunteer: the fixed lexicon plus the distinctive words of the hidden diagnoses. */
export function forbiddenTerms(diagnoses: string[]) {
  const words = diagnoses
    .flatMap((d) => norm(d).split(/[^a-z\u0600-\u06FF]+/))
    .filter(
      (w) =>
        w.length >= 7 &&
        ![
          "symptomatic",
          "asymptomatic",
          "tissues",
          "chronic",
          "normal",
          "without",
          "previously",
        ].includes(w),
    );
  return [...new Set([...DIAGNOSTIC_LEXICON, ...words])];
}

/** Returns the diagnostic terms the reply uses that none of the selected facts contain. */
export function guardViolations(reply: string, selected: PatientFact[], terms: string[]) {
  const text = norm(reply);
  const allowed = norm(selected.map((f) => `${f.answer} ${f.answer_ar}`).join(" "));
  return terms.filter((t) => text.includes(t) && !allowed.includes(t));
}

/* ---------- History coverage ---------- */

export type Coverage = Record<FactCategory, { covered: number; total: number }>;

export function historyCoverage(facts: PatientFact[], coveredIds: Iterable<string>): Coverage {
  const covered = new Set(coveredIds);
  const out = Object.fromEntries(
    FACT_CATEGORIES.map((c) => [c, { covered: 0, total: 0 }]),
  ) as Coverage;
  for (const f of facts) {
    out[f.category].total += 1;
    if (covered.has(f.id)) out[f.category].covered += 1;
  }
  return out;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** History score: share of the case's facts the student elicited; critical facts count double. */
export function coverageScore(facts: PatientFact[], coveredIds: Iterable<string>, weight: number) {
  const covered = new Set(coveredIds);
  let total = 0;
  let got = 0;
  for (const f of facts) {
    const w = f.critical ? 2 : 1;
    total += w;
    if (covered.has(f.id)) got += w;
  }
  return total === 0 ? 0 : round1((weight * got) / total);
}

/** Examination score: share of the indicated examinations the student requested. */
export function examScore(
  exams: { id: string; recommended: boolean }[],
  requestedIds: Iterable<string>,
  weight: number,
) {
  const requested = new Set(requestedIds);
  const indicated = exams.filter((e) => e.recommended);
  if (indicated.length === 0) return 0;
  return round1((weight * indicated.filter((e) => requested.has(e.id)).length) / indicated.length);
}

export type Verdict = "met" | "partial" | "not_met";
const VERDICT_VALUE: Record<Verdict, number> = { met: 1, partial: 0.5, not_met: 0 };

/** Checklist score: each doctor-written item is met (1), partly met (0.5) or not met (0). */
export function checklistScore(
  itemIds: string[],
  verdicts: Record<string, Verdict | undefined>,
  weight: number,
) {
  if (itemIds.length === 0) return 0;
  const sum = itemIds.reduce((t, id) => t + VERDICT_VALUE[verdicts[id] ?? "not_met"], 0);
  return round1((weight * sum) / itemIds.length);
}

export const LEVELS = ["Excellent", "Proficient", "Developing", "Needs improvement"] as const;
export function performanceLevel(total: number): (typeof LEVELS)[number] {
  if (total >= 85) return "Excellent";
  if (total >= 70) return "Proficient";
  if (total >= 55) return "Developing";
  return "Needs improvement";
}

/* ---------- Submission and report ---------- */

export const SUBMISSION_FIELDS = [
  "diagnosis",
  "differentials",
  "evidence",
  "interpretation",
  "radiograph",
  "treatment",
  "follow_up",
  "education",
] as const;
export type SubmissionField = (typeof SUBMISSION_FIELDS)[number];

const longText = z.string().max(4000).default("");
export const submissionDraftSchema = z.object({
  diagnosis: longText,
  differentials: longText,
  evidence: longText,
  interpretation: longText,
  radiograph: longText,
  treatment: longText,
  follow_up: longText,
  education: longText,
});
export type Submission = z.infer<typeof submissionDraftSchema>;
export const emptySubmission: Submission = {
  diagnosis: "",
  differentials: "",
  evidence: "",
  interpretation: "",
  radiograph: "",
  treatment: "",
  follow_up: "",
  education: "",
};
export const REQUIRED_SUBMISSION: SubmissionField[] = [
  "diagnosis",
  "differentials",
  "evidence",
  "treatment",
];
export function missingSubmissionFields(s: Submission) {
  return REQUIRED_SUBMISSION.filter((k) => s[k].trim().length < 3);
}

export const reportCategorySchema = z.object({
  key: z.string(),
  category: z.string(),
  score: z.number(),
  maximum: z.number(),
  explanation: z.string().default(""),
  evidence: z.array(z.string()).default([]),
  expected: z.string().default(""),
  advice: z.string().default(""),
  items: z
    .array(
      z.object({
        id: z.string(),
        text: z.string(),
        verdict: z.enum(["met", "partial", "not_met"]),
        evidence: z.string().default(""),
      }),
    )
    .default([]),
});
export type ReportCategory = z.infer<typeof reportCategorySchema>;

const lines = z.array(z.string()).default([]);
/** The doctor-approved teaching points, released to the student only inside an assessed report. */
export const teachingSchema = z.object({
  case_summary: z.string().default(""),
  diagnosis: z.string().default(""),
  pulpal_diagnosis: z.string().default(""),
  apical_diagnosis: z.string().default(""),
  differentials: lines,
  positive_findings: lines,
  negative_findings: lines,
  missed_history: lines,
  missing_investigations: lines,
  unnecessary_investigations: lines,
  interpretation: z.string().default(""),
  investigation_notes: z
    .array(z.object({ name: z.string(), interpretation: z.string() }))
    .default([]),
  radiographic_interpretation: z.string().default(""),
  reasoning: z.string().default(""),
  treatment_plan: z.string().default(""),
  follow_up: z.string().default(""),
  patient_education: z.string().default(""),
  common_mistakes: lines,
  objectives: lines,
  references: lines,
});
export type Teaching = z.infer<typeof teachingSchema>;

export const reportSchema = z.object({
  version: z.literal(2),
  total: z.number(),
  level: z.string(),
  summary: z.string().default(""),
  categories: z.array(reportCategorySchema),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  missed: z.array(z.string()).default([]),
  incorrect: z.array(z.string()).default([]),
  recommendations: z.array(z.string()).default([]),
  coverage: z.record(z.string(), z.object({ covered: z.number(), total: z.number() })).default({}),
  mode: z.string().default("Independent"),
  hints: z.number().default(0),
  teaching: teachingSchema.nullable().default(null),
});
export type AssessmentReport = z.infer<typeof reportSchema>;

export function reportTotal(categories: { score: number; maximum: number }[]) {
  return round1(categories.reduce((t, c) => t + Math.min(c.maximum, Math.max(0, c.score)), 0));
}

/** Applies a doctor's adjustment to one category and recomputes the total. */
export function adjustReport(
  report: AssessmentReport,
  key: string,
  newScore: number,
): AssessmentReport {
  const categories = report.categories.map((c) =>
    c.key === key ? { ...c, score: round1(Math.min(c.maximum, Math.max(0, newScore))) } : c,
  );
  const total = reportTotal(categories);
  return { ...report, categories, total, level: performanceLevel(total) };
}

export const CLINICAL_RATINGS = [
  "Needs supervision",
  "Developing",
  "Competent",
  "Proficient",
] as const;

/* ---------- Attempts ---------- */

export type AttemptPoint = { id: string; attempt: number; score: number; date: string };
export function compareAttempts(attempts: AttemptPoint[]) {
  if (attempts.length === 0) return null;
  const ordered = [...attempts].sort((a, b) => a.attempt - b.attempt);
  const first = ordered[0]!;
  const latest = ordered[ordered.length - 1]!;
  const best = ordered.reduce((b, a) => (a.score > b.score ? a : b), first);
  return { first, latest, best, improvement: round1(latest.score - first.score) };
}

/* ---------- Adaptive learning ---------- */

export const PASS_MARK = 70;
const STEP_UP = 80;
const STEP_DOWN = 50;

/**
 * The level to practise next: judged on the latest two assessed attempts at the level the student last worked at.
 * An average of 80 or more moves up one level, below 50 moves down one, anything else stays.
 */
export function nextDifficulty(results: { difficulty: string; score: number }[]): Difficulty {
  const last = results[results.length - 1];
  if (!last) return "Beginner";
  const at = DIFFICULTIES.findIndex((d) => d === last.difficulty);
  if (at < 0) return "Beginner";
  const recent = results.filter((r) => r.difficulty === last.difficulty).slice(-2);
  const average = recent.reduce((t, r) => t + r.score, 0) / recent.length;
  const next = average >= STEP_UP ? at + 1 : average < STEP_DOWN ? at - 1 : at;
  return DIFFICULTIES[Math.min(DIFFICULTIES.length - 1, Math.max(0, next))]!;
}

export type Recommendation = {
  id: string;
  reason: "revisit" | "weak_area" | "next_level" | "new" | "practised";
};

/** Orders published cases for one student: cases scored below the pass mark, weak specialties and the target level first. */
export function recommendCases(
  cases: { id: string; specialty: string; difficulty: string }[],
  best: Record<string, number | undefined>,
  weakSpecialties: string[],
  target: Difficulty,
): Recommendation[] {
  const level = (d: string) => DIFFICULTIES.findIndex((x) => x === d);
  return cases
    .map((c, order) => {
      const score = best[c.id];
      const revisit = score != null && score < PASS_MARK;
      const weak = weakSpecialties.includes(c.specialty);
      const gap = Math.abs(level(c.difficulty) - level(target));
      const points =
        (score == null ? 3 : revisit ? 4 : 0) +
        (gap === 0 ? 3 : gap === 1 ? 1 : 0) +
        (weak ? 2 : 0);
      const reason: Recommendation["reason"] = revisit
        ? "revisit"
        : score != null
          ? "practised"
          : weak
            ? "weak_area"
            : gap === 0
              ? "next_level"
              : "new";
      return { id: c.id, reason, points, order };
    })
    .sort((a, b) => b.points - a.points || a.order - b.order)
    .map(({ id, reason }) => ({ id, reason }));
}

/* ---------- Page metadata ---------- */

export const BRAND = "DENTBRIDGE";
export const TAGLINE = "Learn. Practice. Diagnose. Improve.";
export function meta(title: string, description: string) {
  const full = `${title} · ${BRAND}`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}

export const USER_TABS = ["all", "students", "doctors", "admins", "suspended"] as const;
export type UserTab = (typeof USER_TABS)[number];
export const WORK_KINDS = ["assignment", "challenge"] as const;
export type WorkKind = (typeof WORK_KINDS)[number];
export const ROLES = ["student", "doctor", "admin", "super_admin"] as const;
export type AppRole = (typeof ROLES)[number];
/** The single role a person is shown as: the highest one they hold. */
export function primaryRole(roles: readonly string[]): AppRole {
  return roles.includes("super_admin")
    ? "super_admin"
    : roles.includes("admin")
      ? "admin"
      : roles.includes("doctor")
        ? "doctor"
        : "student";
}
/** Where each role lands after signing in. */
export function homeFor(roles: readonly string[]) {
  const r = primaryRole(roles);
  return r === "super_admin"
    ? ("/admin" as const)
    : r === "student"
      ? ("/dashboard" as const)
      : ("/doctor" as const);
}
export type InviteStatus = "pending" | "accepted" | "revoked" | "expired";
/** An invitation only counts while it is open and not past its expiry date. */
export function invitationStatus(
  i: { accepted_at: string | null; revoked_at: string | null; expires_at: string },
  now = Date.now(),
): InviteStatus {
  if (i.accepted_at) return "accepted";
  if (i.revoked_at) return "revoked";
  return new Date(i.expires_at).getTime() <= now ? "expired" : "pending";
}

/** Achievements come only from the student's own scored attempts (oldest first). */
export function earnedAchievements(
  scored: { caseId: string; score: number }[],
  specialties: number,
): string[] {
  const out: string[] = [];
  if (scored.length >= 1) out.push("first");
  if (scored.some((a) => a.score >= PASS_MARK)) out.push("pass");
  if (scored.some((a) => a.score >= 90)) out.push("excellent");
  if (scored.length >= 5) out.push("five");
  const firstScore = new Map<string, number>();
  let improved = false;
  for (const a of scored) {
    const first = firstScore.get(a.caseId);
    if (first == null) firstScore.set(a.caseId, a.score);
    else if (a.score > first) improved = true;
  }
  if (improved) out.push("improver");
  if (specialties >= 3) out.push("explorer");
  return out;
}

/* ---------- Symptom search ---------- */

export const SYMPTOM_QUERY_MIN = 10;
export const SYMPTOM_QUERY_MAX = 1000;
/** Most cases a symptom search shows. */
export const SYMPTOM_MATCH_LIMIT = 6;
/** Below this closeness a case is unrelated to the description, however few cases there are. */
export const SYMPTOM_MATCH_FLOOR = 0.69;
/** A case this much further from the description than the closest one is left out. */
export const SYMPTOM_MATCH_GAP = 0.06;

/** History that is similar across patients and would blur the match on symptoms. */
const BACKGROUND_FACTS: readonly string[] = [
  "medical",
  "medications",
  "allergies",
  "social",
  "dental",
];

/**
 * The text a case is matched on: what the library already shows plus what the patient says about
 * the complaint in the interview. Never the diagnosis, answer key, examination results or rubric.
 */
export function caseSearchText(
  c: { title: string; specialty: string; topic: string | null; summary: string | null },
  chiefComplaint: string,
  facts: Pick<PatientFact, "id" | "category" | "answer">[],
): string {
  const said = facts
    .filter((f) => f.id !== "identity" && !BACKGROUND_FACTS.includes(f.category))
    .map((f) => f.answer);
  const text = [c.specialty, c.topic, c.summary, chiefComplaint, ...said]
    .map((t) => (t ?? "").trim())
    .filter(Boolean)
    .join("\n");
  return `title: ${c.title} | text: ${text}`.slice(0, 8000);
}

/** How a student's description is put to the search model. */
export const symptomQueryText = (description: string) =>
  `task: search result | query: ${description}`;

/** Case ids to show for a symptom description, closest first. */
export function rankSymptomMatches(scores: { case_id: string; similarity: number }[]): string[] {
  const sorted = [...scores].sort((a, b) => b.similarity - a.similarity);
  const best = sorted[0]?.similarity ?? 0;
  return sorted
    .filter((s) => s.similarity >= SYMPTOM_MATCH_FLOOR && best - s.similarity <= SYMPTOM_MATCH_GAP)
    .slice(0, SYMPTOM_MATCH_LIMIT)
    .map((s) => s.case_id);
}
