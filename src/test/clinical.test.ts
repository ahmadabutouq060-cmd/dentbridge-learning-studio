import { describe, expect, it } from "vitest";
import {
  DEFAULT_RUBRIC,
  verifiedReferences,
  DIFFICULTIES,
  asMode,
  examExpired,
  nextDifficulty,
  recommendCases,
  rankSymptomMatches,
  caseSearchText,
  SYMPTOM_MATCH_LIMIT,
  type AssessmentReport,
  type PatientFact,
  adjustReport,
  caseActions,
  caseAvailable,
  casePayloadSchema,
  checklistScore,
  combinedDiagnosis,
  compareAttempts,
  coverageScore,
  examScore,
  forbiddenTerms,
  groundedAnswer,
  guardViolations,
  historyCoverage,
  missingSubmissionFields,
  emptySubmission,
  performanceLevel,
  reportTotal,
  rubricTotal,
  teachingSchema,
  validateCasePayload,
} from "@/lib/clinical";

const fact = (id: string, critical = false, extra: Partial<PatientFact> = {}): PatientFact => ({
  id,
  category: "pain",
  topic: id,
  answer: `answer ${id}`,
  answer_ar: `جواب ${id}`,
  visibility: "asked",
  critical,
  ...extra,
});
const facts = [
  fact("cold", true, { answer: "Cold drinks cause pain for about a minute." }),
  fact("sleep"),
  fact("allergy", true, { category: "allergies" }),
  fact("diet", false, { category: "risk_factors" }),
];

describe("Patient answers stay inside the approved facts", () => {
  it("answers 'not sure' when no approved fact was selected or the id is invented", () => {
    expect(groundedAnswer(["invented"], facts)).toContain("not sure");
    expect(groundedAnswer([], facts, "ar")).toContain("مش متأكد");
  });
  it("uses the doctor-approved wording once, in the encounter language", () => {
    expect(groundedAnswer(["cold", "cold"], facts)).toBe(
      "Cold drinks cause pain for about a minute.",
    );
    expect(groundedAnswer(["sleep"], facts, "ar")).toBe("جواب sleep");
  });
  it("flags a reply that names the hidden diagnosis", () => {
    const terms = forbiddenTerms([
      "Symptomatic irreversible pulpitis with symptomatic apical periodontitis of tooth 46",
    ]);
    expect(guardViolations("I think I have irreversible pulpitis.", [facts[0]!], terms)).toContain(
      "pulpitis",
    );
    expect(guardViolations("أظن عندي التهاب اللب", [facts[0]!], terms).length).toBeGreaterThan(0);
  });
  it("allows a clinical word only when the selected fact itself contains it", () => {
    const terms = forbiddenTerms(["Pulp necrosis with chronic apical abscess"]);
    const told = fact("past", false, { answer: "A dentist once told me I had an abscess." });
    expect(guardViolations("A dentist once told me I had an abscess.", [told], terms)).toEqual([]);
    expect(guardViolations("It only hurts with cold drinks.", [facts[0]!], terms)).toEqual([]);
  });
});

describe("Separate pulpal and apical diagnoses", () => {
  const payload = casePayloadSchema.parse({
    title: "Fictional endodontic case",
    identity: { name: "Fictional patient", age: 27, chiefComplaint: "My tooth hurts." },
    personality: "Calm and cooperative.",
    facts: Array.from({ length: 5 }, (_, i) => ({
      id: `fact_${i}`,
      topic: `Topic ${i}`,
      answer: `Answer ${i}`,
    })),
    examinations: [{ id: "cold", name: "Cold test", result: "Lingering response." }],
    differentials: ["Reversible pulpitis"],
    reasoning: "The test responses support the diagnosis.",
    treatment_plan: "Explain options and provide appropriate care.",
    rubric: DEFAULT_RUBRIC,
  });

  it("requires both fields when a doctor saves a case", () => {
    expect(validateCasePayload(payload)).toEqual(
      expect.arrayContaining(["Add the pulpal diagnosis.", "Add the apical diagnosis."]),
    );
    const separate = {
      ...payload,
      pulpal_diagnosis: "Symptomatic Irreversible Pulpitis",
      apical_diagnosis: "Symptomatic Apical Periodontitis",
    };
    expect(validateCasePayload(separate)).not.toContain("Add the pulpal diagnosis.");
    expect(validateCasePayload(separate)).not.toContain("Add the apical diagnosis.");
  });

  it("keeps the primary diagnosis workflow for non-endodontic specialties", () => {
    const oralSurgery = { ...payload, specialty: "Oral Surgery", diagnosis: "Impacted tooth 38" };
    const problems = validateCasePayload(oralSurgery);
    expect(problems).not.toContain("Add the pulpal diagnosis.");
    expect(problems).not.toContain("Add the apical diagnosis.");
    expect(problems).not.toContain("Add the primary diagnosis.");
  });

  it("derives the legacy combined field and preserves it for older records", () => {
    expect(combinedDiagnosis("Pulp Necrosis", "Asymptomatic Apical Periodontitis")).toBe(
      "Pulp Necrosis with Asymptomatic Apical Periodontitis",
    );
    expect(combinedDiagnosis("", "", "Legacy combined diagnosis")).toBe(
      "Legacy combined diagnosis",
    );
  });

  it("reads older teaching reports that have only a combined diagnosis", () => {
    const report = teachingSchema.parse({ diagnosis: "Legacy combined diagnosis" });
    expect(report.diagnosis).toBe("Legacy combined diagnosis");
    expect(report.pulpal_diagnosis).toBe("");
    expect(report.apical_diagnosis).toBe("");
  });
});

describe("Case availability", () => {
  it("students practise only on the published version they started on", () => {
    expect(caseAvailable("Published", 2, 2)).toBe(true);
    expect(caseAvailable("Approved", 2, 2)).toBe(false);
    expect(caseAvailable("Under Review", 1, 1)).toBe(false);
    expect(caseAvailable("Published", 3, 2)).toBe(false);
  });
  it("a doctor can test an unpublished case, but not a stale version", () => {
    expect(caseAvailable("Draft", 1, 1, true)).toBe(true);
    expect(caseAvailable("Draft", 2, 1, true)).toBe(false);
  });
  it("follows AI Draft → Under Review → Approved → Published", () => {
    expect(caseActions("AI Draft")).toEqual(["submit"]);
    expect(caseActions("Under Review")).toEqual(["approve", "request_revision"]);
    expect(caseActions("Revision Required")).toEqual(["submit"]);
    expect(caseActions("Approved")).toContain("publish");
    expect(caseActions("Published")).toEqual(["unpublish"]);
    expect(caseActions("Draft")).not.toContain("publish");
  });
});

describe("Rubric scoring", () => {
  it("default rubric is 20/15/20/20/10/10/5 and totals 100", () => {
    expect(DEFAULT_RUBRIC.map((r) => r.weight)).toEqual([20, 15, 20, 20, 10, 10, 5]);
    expect(rubricTotal(DEFAULT_RUBRIC)).toBe(100);
  });
  it("history score is the share of facts elicited, critical facts counting double", () => {
    expect(coverageScore(facts, [], 20)).toBe(0);
    expect(coverageScore(facts, ["cold", "sleep", "allergy", "diet"], 20)).toBe(20);
    expect(coverageScore(facts, ["cold"], 20)).toBe(6.7); // 2 of 6 weighted points
    expect(coverageScore(facts, ["sleep"], 20)).toBe(3.3); // 1 of 6
  });
  it("examination score counts only indicated examinations", () => {
    const exams = [
      { id: "cold", recommended: true },
      { id: "percussion", recommended: true },
      { id: "ept", recommended: false },
    ];
    expect(examScore(exams, ["cold", "ept"], 15)).toBe(7.5);
    expect(examScore(exams, ["ept"], 15)).toBe(0);
    expect(examScore(exams, ["cold", "percussion"], 15)).toBe(15);
  });
  it("checklist items score 1, 0.5 or 0, and unjudged items score 0", () => {
    expect(checklistScore(["a", "b", "c", "d"], { a: "met", b: "partial", c: "not_met" }, 20)).toBe(
      7.5,
    );
    expect(checklistScore(["a"], { a: "met" }, 10)).toBe(10);
    expect(checklistScore([], {}, 10)).toBe(0);
  });
  it("totals never exceed a criterion's maximum and map to a level", () => {
    expect(
      reportTotal([
        { score: 30, maximum: 20 },
        { score: -5, maximum: 15 },
        { score: 7.5, maximum: 10 },
      ]),
    ).toBe(27.5);
    expect(performanceLevel(85)).toBe("Excellent");
    expect(performanceLevel(70)).toBe("Proficient");
    expect(performanceLevel(55)).toBe("Developing");
    expect(performanceLevel(54.9)).toBe("Needs improvement");
  });
  it("tracks history coverage per area without scoring it", () => {
    const c = historyCoverage(facts, ["cold", "allergy"]);
    expect(c.pain).toEqual({ covered: 1, total: 2 });
    expect(c.allergies).toEqual({ covered: 1, total: 1 });
    expect(c.risk_factors).toEqual({ covered: 0, total: 1 });
  });
});

describe("Doctor adjustment", () => {
  const report: AssessmentReport = {
    version: 2,
    total: 60,
    level: "Developing",
    summary: "",
    strengths: [],
    weaknesses: [],
    missed: [],
    incorrect: [],
    recommendations: [],
    coverage: {},
    mode: "Independent",
    hints: 0,
    teaching: null,
    categories: [
      {
        key: "history",
        category: "History Taking",
        score: 10,
        maximum: 20,
        explanation: "",
        evidence: [],
        expected: "",
        advice: "",
        items: [],
      },
      {
        key: "diagnosis",
        category: "Diagnosis",
        score: 50,
        maximum: 80,
        explanation: "",
        evidence: [],
        expected: "",
        advice: "",
        items: [],
      },
    ],
  };
  it("changes one criterion, recomputes the total and level, and leaves the original untouched", () => {
    const next = adjustReport(report, "history", 18);
    expect(next.total).toBe(68);
    expect(next.categories[1]!.score).toBe(50);
    expect(report.total).toBe(60);
    expect(adjustReport(report, "diagnosis", 80).level).toBe("Excellent");
  });
  it("cannot exceed the criterion maximum or go below zero", () => {
    expect(adjustReport(report, "history", 99).categories[0]!.score).toBe(20);
    expect(adjustReport(report, "history", -3).categories[0]!.score).toBe(0);
  });
});

describe("Attempts and submission", () => {
  it("compares first, latest and best attempts", () => {
    const c = compareAttempts([
      { id: "b", attempt: 2, score: 81, date: "" },
      { id: "a", attempt: 1, score: 52, date: "" },
      { id: "c", attempt: 3, score: 74, date: "" },
    ]);
    expect(c?.first.id).toBe("a");
    expect(c?.latest.id).toBe("c");
    expect(c?.best.id).toBe("b");
    expect(c?.improvement).toBe(22);
    expect(compareAttempts([])).toBeNull();
  });
  it("requires diagnosis, differentials, evidence and treatment before final submission", () => {
    expect(missingSubmissionFields(emptySubmission)).toEqual([
      "diagnosis",
      "differentials",
      "evidence",
      "treatment",
    ]);
    expect(
      missingSubmissionFields({
        ...emptySubmission,
        diagnosis: "Reversible pulpitis 36",
        differentials: "MIH",
        evidence: "Short pain",
        treatment: "IPC",
      }),
    ).toEqual([]);
  });
});

describe("Learning modes and adaptive practice", () => {
  it("only an exam interview runs out of time", () => {
    const start = "2026-01-01T10:00:00.000Z";
    const at = (minutes: number) => new Date(start).getTime() + minutes * 60_000;
    expect(examExpired("Exam", start, 20, at(19))).toBe(false);
    expect(examExpired("Exam", start, 20, at(21))).toBe(true);
    expect(examExpired("Guided", start, 20, at(500))).toBe(false);
    expect(examExpired("Independent", start, null, at(500))).toBe(false);
    expect(asMode("Learning")).toBe("Independent");
  });
  it("starts at Beginner and moves one level at a time", () => {
    expect(DIFFICULTIES).toEqual(["Beginner", "Intermediate", "Advanced", "Expert"]);
    expect(nextDifficulty([])).toBe("Beginner");
    expect(
      nextDifficulty([
        { difficulty: "Beginner", score: 85 },
        { difficulty: "Beginner", score: 82 },
      ]),
    ).toBe("Intermediate");
    expect(
      nextDifficulty([
        { difficulty: "Beginner", score: 95 },
        { difficulty: "Beginner", score: 60 },
      ]),
    ).toBe("Beginner");
    expect(nextDifficulty([{ difficulty: "Intermediate", score: 40 }])).toBe("Beginner");
    expect(nextDifficulty([{ difficulty: "Advanced", score: 65 }])).toBe("Advanced");
    expect(nextDifficulty([{ difficulty: "Expert", score: 95 }])).toBe("Expert");
  });
  it("ranks weak specialties at the student level and cases below the pass mark ahead of the rest", () => {
    const cases = [
      { id: "passed", specialty: "Endodontics", difficulty: "Beginner" },
      { id: "new-far", specialty: "Endodontics", difficulty: "Expert" },
      { id: "new-weak", specialty: "Periodontology", difficulty: "Intermediate" },
      { id: "failed", specialty: "Endodontics", difficulty: "Intermediate" },
    ];
    const out = recommendCases(
      cases,
      { passed: 90, failed: 55 },
      ["Periodontology"],
      "Intermediate",
    );
    expect(out.map((r) => r.id)).toEqual(["new-weak", "failed", "new-far", "passed"]);
    expect(out.map((r) => r.reason)).toEqual(["weak_area", "revisit", "new", "practised"]);
  });
});

describe("References", () => {
  it("students only get references a doctor has verified; AI suggestions start unverified", () => {
    expect(
      verifiedReferences([
        "An AI suggestion",
        { text: "Checked book", verified: true },
        { text: "Unchecked", verified: false },
      ]),
    ).toEqual(["Checked book"]);
    expect(verifiedReferences(null)).toEqual([]);
  });
});

describe("Symptom search", () => {
  it("shows the closest cases first and leaves out unrelated ones", () => {
    const out = rankSymptomMatches([
      { case_id: "far", similarity: 0.7 },
      { case_id: "close", similarity: 0.83 },
      { case_id: "unrelated", similarity: 0.5 },
      { case_id: "near", similarity: 0.8 },
    ]);
    expect(out).toEqual(["close", "near"]);
  });

  it("shows nothing when no case is related to the description", () => {
    expect(
      rankSymptomMatches([
        { case_id: "a", similarity: 0.65 },
        { case_id: "b", similarity: 0.5 },
      ]),
    ).toEqual([]);
    expect(rankSymptomMatches([])).toEqual([]);
  });

  it("never shows more than the limit", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      case_id: `c${i}`,
      similarity: 0.9 - i * 0.001,
    }));
    expect(rankSymptomMatches(many)).toHaveLength(SYMPTOM_MATCH_LIMIT);
  });

  it("matches on the complaint the patient describes, not on background history or identity", () => {
    const text = caseSearchText(
      {
        title: "Omar",
        specialty: "Endodontics",
        topic: "Pulpal diagnosis",
        summary: "A painful molar.",
      },
      "My tooth hurts.",
      [
        { id: "identity", category: "chief_complaint", answer: "My name is Omar." },
        { id: "night", category: "pain", answer: "It wakes me at night." },
        { id: "meds", category: "medications", answer: "I take metformin." },
      ],
    );
    expect(text).toContain("It wakes me at night.");
    expect(text).toContain("My tooth hurts.");
    expect(text).not.toContain("My name is Omar.");
    expect(text).not.toContain("metformin");
  });
});
