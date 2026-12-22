import type { PatientFact, PatientIdentity, Submission, Verdict } from "./clinical";

/** Canonical patient context is available for conversation, without adding hidden clinical answers. */
export function conversationFacts(identity: PatientIdentity, facts: PatientFact[]): PatientFact[] {
  const context: PatientFact[] = [
    {
      id: "__identity",
      category: "chief_complaint",
      topic: "Name and age / الاسم والعمر",
      answer: `My name is ${identity.name}. I am ${identity.age} years old.`,
      answer_ar: `اسمي ${identity.name_ar || identity.name} وعمري ${identity.age} سنة.`,
      critical: false,
      visibility: "asked",
    },
    {
      id: "__complaint",
      category: "chief_complaint",
      topic: "Chief complaint and location / الشكوى الرئيسية ومكان الألم",
      answer: identity.chiefComplaint,
      answer_ar: identity.chiefComplaint_ar,
      critical: false,
      visibility: "asked",
    },
  ];
  return [...facts.filter((f) => !context.some((c) => c.id === f.id)), ...context];
}

/** Clear context questions must not become 'unknown' just because the author omitted a duplicate fact. */
export function contextFactIds(question: string): string[] {
  const q = question.toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, "");
  const ids: string[] = [];
  if (/\b(your name|your age|how old|old are you|name and age)\b|اسمك|عمرك|كم العمر/.test(q))
    ids.push("__identity");
  if (
    /\b(where|location|located|which side|upper|lower|left|right)\b|وين|أين|مكان الألم|مكان الالم|أي جهة|اي جهة|يمين|يسار|فوق|تحت/.test(
      q,
    )
  )
    ids.push("__complaint");
  return ids;
}

/** Context answers may satisfy an existing authored item, but never create extra scoring items. */
export function contextCoverageIds(ids: string[], facts: PatientFact[]): string[] {
  return facts
    .filter(
      (f) =>
        (ids.includes("__identity") &&
          (/^(identity|name_age)$/.test(f.id) || /name and age|الاسم والعمر/i.test(f.topic))) ||
        (ids.includes("__complaint") &&
          (/^(complaint|chief_complaint)$/.test(f.id) ||
            /chief complaint|الشكوى الرئيسية/i.test(f.topic))),
    )
    .map((f) => f.id);
}

export type EvidenceItem = {
  id: string;
  verdict: Verdict;
  evidence: string;
  evidence_source: "submission" | "student_message" | "none";
  evidence_quote: string;
};
export type EvidenceCategory = { key: string; items: { id: string }[] };
const normalized = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
const questions =
  /[?؟]|^(what|why|how|when|where|which|do you|does|did|is|are|can you|هل|كيف|متى|ماذا|ما |وين|شو|كم |أين)/i;
const refusal =
  /\b(i (do not|don't|cannot|can't) (know|explain|interpret)|not (sure|known))\b|لا أعرف|لا اعرف|لا أستطيع تفسير|لا استطيع تفسير|لا أستطيع تحديد|لا استطيع تحديد/;
const FIELDS: Record<string, (keyof Submission)[]> = {
  reasoning: ["evidence", "interpretation", "differentials", "diagnosis"],
  diagnosis: ["diagnosis", "differentials"],
  radiograph: ["radiograph", "interpretation", "evidence"],
  treatment: ["treatment", "follow_up", "education"],
};

/** Award credit only for a verbatim, independently traceable piece of the student's own evidence.
 * This checks provenance, not medical correctness; the doctor still calibrates the checklist.
 */
export function bindEvidence(
  key: string,
  item: EvidenceItem,
  submission: Submission,
  studentMessages: string[],
): EvidenceItem {
  if (item.verdict === "not_met") return item;
  const quote = normalized(item.evidence_quote);
  const sources =
    item.evidence_source === "student_message"
      ? studentMessages
      : item.evidence_source === "submission"
        ? (FIELDS[key] ?? (Object.keys(submission) as (keyof Submission)[])).map(
            (k) => submission[k],
          )
        : [];
  const traceable = quote.length >= 5 && sources.some((s) => normalized(s).includes(quote));
  const wrongSource = key === "communication" && item.evidence_source !== "student_message";
  const justAsking =
    ["reasoning", "diagnosis", "radiograph", "treatment"].includes(key) && questions.test(quote);
  if (!traceable || wrongSource || justAsking || (key !== "communication" && refusal.test(quote))) {
    return {
      ...item,
      verdict: "not_met",
      evidence:
        "No verified statement or action satisfying this item / لا يوجد قول أو فعل موثّق يحقق هذا البند.",
      evidence_source: "none",
      evidence_quote: "",
    };
  }
  return { ...item, evidence: `“${item.evidence_quote}” — ${item.evidence}` };
}

/** Missing, duplicate or invented checklist items must cause a retry, never a silently fabricated grade. */
export function completeJudgement(
  expected: EvidenceCategory[],
  actual: EvidenceCategory[],
): boolean {
  if (actual.length !== expected.length || new Set(actual.map((c) => c.key)).size !== actual.length)
    return false;
  return expected.every((c) => {
    const got = actual.find((a) => a.key === c.key)?.items ?? [];
    return (
      got.length === c.items.length &&
      new Set(got.map((i) => i.id)).size === got.length &&
      c.items.every((i) => got.some((g) => g.id === i.id))
    );
  });
}
