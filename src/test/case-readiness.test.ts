import { describe, expect, it } from "vitest";
import { DEFAULT_RUBRIC, casePayloadSchema } from "@/lib/clinical";
import { assessmentProblems, publicationProblems } from "@/lib/case-readiness";
const complete = casePayloadSchema.parse({
  title: "Fictional teaching case",
  title_ar: "حالة تعليمية خيالية",
  specialty: "Endodontics",
  topic: "Pain history",
  objectives: ["Ask a focused history"],
  identity: {
    name: "Noor",
    name_ar: "نور",
    age: 23,
    chiefComplaint: "A fictional complaint.",
    chiefComplaint_ar: "شكوى خيالية.",
  },
  personality: "Calm and cooperative.",
  facts: ["medical", "medications", "allergies", "hpi", "pain"].map((category) => ({
    id: category,
    category,
    topic: category,
    answer: "Not recorded; ask the supervising doctor.",
    answer_ar: "غير مسجل؛ اسأل الطبيب المشرف.",
  })),
  examinations: [
    {
      id: "cold",
      name: "Cold test",
      result: "A predefined educational result.",
      result_ar: "نتيجة تعليمية محددة مسبقًا.",
    },
  ],
  pulpal_diagnosis: "Fictional teaching key",
  apical_diagnosis: "Fictional teaching key",
  differentials: ["A doctor-reviewed alternative"],
  reasoning: "A doctor-reviewed rationale.",
  treatment_plan: "A doctor-reviewed educational plan.",
  references: [{ text: "A source verified by the author", verified: true }],
  rubric: DEFAULT_RUBRIC.map((r) => ({
    ...r,
    items: ["history", "examination"].includes(r.key)
      ? []
      : [{ id: r.key, text: "An observable statement." }],
  })),
});
describe("Case readiness before publication and grading", () => {
  it("accepts an author-completed bilingual case without inventing medical facts", () => {
    expect(publicationProblems(complete)).toEqual([]);
  });
  it("blocks the incomplete legacy rubric before the final answer is locked", () => {
    expect(assessmentProblems(DEFAULT_RUBRIC)).toHaveLength(5);
  });
  it("requires doctor-verified sources and medical/medication/allergy information for publication", () => {
    const problems = publicationProblems({
      ...complete,
      references: [{ text: "AI suggested book", verified: false }],
      facts: complete.facts.filter((f) => f.category !== "allergies"),
    });
    expect(problems.some((p) => p.includes("source"))).toBe(true);
    expect(problems.some((p) => p.includes("allergies"))).toBe(true);
  });
  it("does not allow an incomplete Arabic examination result through publication", () => {
    const problems = publicationProblems({
      ...complete,
      examinations: complete.examinations.map((e) => ({ ...e, result_ar: "" })),
    });
    expect(problems.some((p) => p.includes("Arabic"))).toBe(true);
  });
  it("rejects duplicate checklist item IDs and invalid totals", () => {
    expect(
      assessmentProblems([
        {
          key: "reasoning",
          category: "Reasoning",
          weight: 90,
          criteria: "",
          items: [
            { id: "a", text: "one" },
            { id: "a", text: "two" },
          ],
        },
      ]),
    ).toHaveLength(2);
  });
});
