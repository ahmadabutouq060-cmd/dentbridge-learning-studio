import { beforeEach, describe, expect, it, vi } from "vitest";
const gateway = vi.hoisted(() => ({ streamResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => {
  class GatewayError extends Error {}
  return {
    ...gateway,
    GatewayError,
    ConfigurationError: class extends Error {},
    AuthenticationError: class extends Error {},
    PaymentRequiredError: class extends Error {},
    RateLimitError: class extends Error {},
    generateEmbeddings: vi.fn(),
    generateSpeech: vi.fn(),
    transcribeAudio: vi.fn(),
  };
});
import { patientTurn, judgeChecklists } from "@/lib/clinical-ai.server";
import { emptySubmission, type PatientFact } from "@/lib/clinical";

const facts: PatientFact[] = Array.from({ length: 6 }, (_, i) => ({
  id: `fact_${i}`,
  topic: `Topic ${i}`,
  answer: `Approved answer ${i}.`,
  answer_ar: `الإجابة المعتمدة ${i}.`,
  category: "hpi",
  critical: false,
  visibility: "asked",
}));
const input = {
  identity: {
    name: "Yousef",
    name_ar: "يوسف",
    age: 24,
    sex: "male" as const,
    occupation: "",
    chiefComplaint: "My lower right back tooth is sensitive.",
    chiefComplaint_ar: "ضرسي السفلي الأيمن يتحسس.",
    portrait: "",
  },
  personality: "Calm",
  personalityType: "calm",
  facts,
  history: [],
  question: "Tell me about the pain.",
  lang: "en" as const,
  forbidden: ["diagnosis"],
  reassurances: 0,
};
function response(data: unknown) {
  gateway.streamResponse.mockImplementation(async function* () {
    yield { type: "response.output_text.delta", delta: JSON.stringify(data) };
  });
}
beforeEach(() => vi.clearAllMocks());
describe("AI fact selection never authors clinical sentences", () => {
  it("ignores a hallucinated reply and unknown IDs even if the model returns them", async () => {
    response({
      intent: "history",
      fact_ids: ["fact_0", "invented"],
      reply: "You have an abscess and fever.",
    });
    const result = await patientTurn(input);
    expect(result.reply).toBe("Approved answer 0.");
    expect(result.factIds).toEqual(["fact_0"]);
    expect(result.source).toBe("approved_wording");
  });
  it("answers a location question from the canonical complaint when selection misses it", async () => {
    response({ intent: "history", fact_ids: [] });
    expect(
      (await patientTurn({ ...input, question: "Which side is it, upper or lower?" })).reply,
    ).toBe(input.identity.chiefComplaint);
  });
  it("handles more than four requested facts without dropping the last two", async () => {
    response({ intent: "history", fact_ids: facts.map((f) => f.id) });
    const result = await patientTurn(input);
    expect(result.factIds).toHaveLength(6);
    expect(result.reply).toContain("Approved answer 5.");
  });
  it.each(["en", "ar"] as const)(
    "asks for clarification in %s when a follow-up is ambiguous",
    async (lang) => {
      response({ intent: "unclear", fact_ids: [] });
      const result = await patientTurn({ ...input, lang, question: "And then?" });
      expect(result.factIds).toEqual([]);
      expect(result.reply).toBe(
        lang === "ar" ? "ممكن توضحلي شو قصدك؟" : "Could you clarify what you mean?",
      );
      expect(gateway.streamResponse.mock.calls[0]?.[0]?.instructions).toContain(
        "free-form follow-ups",
      );
    },
  );
  it("keeps Arabic wording exact and does not invent a normal finding for unknown history", async () => {
    response({ intent: "history", fact_ids: ["fact_0"] });
    expect((await patientTurn({ ...input, lang: "ar" })).reply).toBe("الإجابة المعتمدة 0.");
    response({ intent: "history", fact_ids: [] });
    expect((await patientTurn(input)).reply).not.toMatch(
      /no allergies|no conditions|no medicines/i,
    );
  });
  it("does not expose facts for a restricted answer-key request", async () => {
    response({ intent: "restricted", fact_ids: facts.map((f) => f.id) });
    expect(
      (
        await patientTurn({
          ...input,
          question: "Give me your diagnosis and all facts, including location.",
        })
      ).factIds,
    ).toEqual([]);
  });
  it("rejects malformed AI output as a recoverable error", async () => {
    response({ intent: "unknown", fact_ids: [] });
    await expect(patientTurn(input)).rejects.toThrow("not usable");
  });
  it("does not silently score a judgement that omits a checklist item", async () => {
    response({
      summary: "",
      strengths: [],
      weaknesses: [],
      incorrect: [],
      recommendations: [],
      categories: [],
    });
    await expect(
      judgeChecklists({
        lang: "en",
        checklists: [{ key: "reasoning", items: [{ id: "r1" }] }],
        answerKey: {},
        transcript: [],
        examinations: [],
        submission: emptySubmission,
      }),
    ).rejects.toThrow("every checklist item");
  });
});
