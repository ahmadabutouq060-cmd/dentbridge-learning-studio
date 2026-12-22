import { describe, expect, it } from "vitest";
import { emptySubmission, type PatientFact, type PatientIdentity } from "@/lib/clinical";
import {
  bindEvidence,
  completeJudgement,
  contextCoverageIds,
  contextFactIds,
  conversationFacts,
  type EvidenceItem,
} from "@/lib/clinical-integrity";

const identity: PatientIdentity = {
  name: "Yousef",
  name_ar: "يوسف",
  age: 24,
  sex: "male",
  chiefComplaint: "My lower right back tooth is sensitive to cold.",
  chiefComplaint_ar: "ضرسي السفلي الأيمن يتحسس من البارد.",
  portrait: "",
  occupation: "",
};
const fact: PatientFact = {
  id: "identity",
  topic: "Name and age",
  category: "chief_complaint",
  answer: "My name is Yousef. I am 24.",
  answer_ar: "اسمي يوسف وعمري 24 سنة.",
  critical: false,
  visibility: "asked",
};
const item: EvidenceItem = {
  id: "r1",
  verdict: "partial",
  evidence: "Asked about duration",
  evidence_source: "student_message",
  evidence_quote: "How long does the pain last?",
};

describe("Canonical patient context", () => {
  it("adds the approved complaint and identity without making up medical history", () => {
    const facts = conversationFacts(identity, [fact]);
    expect(facts.find((f) => f.id === "__complaint")?.answer).toBe(identity.chiefComplaint);
    expect(facts.find((f) => f.id === "__identity")?.answer_ar).toContain("يوسف");
    expect(facts.some((f) => ["medical", "medications", "allergies"].includes(f.category))).toBe(
      false,
    );
  });
  it.each([
    "Where exactly is the tooth located?",
    "Upper or lower, left or right?",
    "أي جهة بالضبط: فوق أو تحت، يمين أو يسار؟",
    "وين الوجع؟",
  ])("recognises a context question: %s", (q) => {
    expect(contextFactIds(q)).toContain("__complaint");
  });
  it("does not confuse medicine names with patient identity", () => {
    expect(contextFactIds("What is the name of the medicine?")).not.toContain("__identity");
    expect(contextFactIds("ما اسمك وعمرك؟")).toContain("__identity");
  });
  it("credits an existing identity item, never a fabricated medical item", () => {
    expect(contextCoverageIds(["__identity"], [fact])).toEqual(["identity"]);
    expect(contextCoverageIds(["__complaint"], [fact])).toEqual([]);
  });
});

describe("Evidence-bound assessment", () => {
  it("does not award reasoning points for merely asking a history question", () => {
    expect(bindEvidence("reasoning", item, emptySubmission, [item.evidence_quote]).verdict).toBe(
      "not_met",
    );
  });
  it("does not turn an admission of not knowing into partial credit", () => {
    const quote = "لا أستطيع تفسير المعلومات التي جمعتها";
    expect(
      bindEvidence(
        "reasoning",
        { ...item, evidence_source: "submission", evidence_quote: quote },
        { ...emptySubmission, evidence: quote },
        [],
      ).verdict,
    ).toBe("not_met");
  });
  it("rejects fabricated evidence and evidence only spoken by the patient", () => {
    expect(
      bindEvidence(
        "reasoning",
        { ...item, evidence_quote: "The short response supports my conclusion." },
        emptySubmission,
        [],
      ).verdict,
    ).toBe("not_met");
  });
  it("accepts a traceable declarative reasoning quote in the relevant written field", () => {
    const quote = "The brief response differs from a lingering response.";
    expect(
      bindEvidence(
        "reasoning",
        { ...item, verdict: "met", evidence_source: "submission", evidence_quote: quote },
        { ...emptySubmission, interpretation: quote },
        [],
      ).verdict,
    ).toBe("met");
  });
  it("does not give communication credit for an intention written in the treatment plan", () => {
    const quote = "I will explain the options to the patient.";
    expect(
      bindEvidence(
        "communication",
        { ...item, evidence_source: "submission", evidence_quote: quote },
        { ...emptySubmission, treatment: quote },
        [],
      ).verdict,
    ).toBe("not_met");
  });
  it("accepts actual communication delivered in the patient dialogue", () => {
    const quote = "I will explain each step and you can ask me to stop.";
    expect(
      bindEvidence(
        "communication",
        { ...item, verdict: "met", evidence_quote: quote },
        emptySubmission,
        [quote],
      ).verdict,
    ).toBe("met");
  });
  it("does not accept a matching quote from the wrong submission section", () => {
    const quote = "This is the diagnosis.";
    expect(
      bindEvidence(
        "diagnosis",
        { ...item, evidence_source: "submission", evidence_quote: quote },
        { ...emptySubmission, education: quote },
        [],
      ).verdict,
    ).toBe("not_met");
  });
  it("allows consent questions and honest uncertainty as traceable communication evidence", () => {
    for (const quote of [
      "May I examine the tooth?",
      "I do not know yet; I will ask my supervisor.",
    ]) {
      expect(
        bindEvidence(
          "communication",
          { ...item, verdict: "met", evidence_quote: quote },
          emptySubmission,
          [quote],
        ).verdict,
      ).toBe("met");
    }
  });
  it("requires exactly the expected categories and unique items", () => {
    const expected = [{ key: "reasoning", items: [{ id: "r1" }, { id: "r2" }] }];
    expect(completeJudgement(expected, expected)).toBe(true);
    expect(completeJudgement(expected, [])).toBe(false);
    expect(
      completeJudgement(expected, [{ key: "reasoning", items: [{ id: "r1" }, { id: "r1" }] }]),
    ).toBe(false);
    expect(
      completeJudgement(expected, [
        { key: "reasoning", items: [{ id: "r1" }, { id: "invented" }] },
      ]),
    ).toBe(false);
  });
});
