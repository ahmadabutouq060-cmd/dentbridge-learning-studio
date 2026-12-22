import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PatientFact } from "@/lib/clinical";
const sdk = vi.hoisted(() => ({ stream: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", async (original) => ({
  ...(await original<typeof import("@lovable.dev/ai-gateway")>()),
  streamResponse: sdk.stream,
}));
import { patientTurn, type PatientTurnInput } from "@/lib/clinical-ai.server";
const facts: PatientFact[] = [
  {
    id: "night",
    category: "pain",
    topic: "Night pain",
    answer: "The pain wakes me at night.",
    answer_ar: "الألم بصحيني بالليل.",
    visibility: "asked",
    critical: true,
  },
];
const input: PatientTurnInput = {
  identity: {
    name: "Fictional Test Patient",
    name_ar: "مريض افتراضي",
    age: 30,
    sex: "male",
    occupation: "",
    chiefComplaint: "Toothache",
    chiefComplaint_ar: "ألم سن",
    portrait: "",
  },
  personality: "Calm",
  personalityType: "calm",
  facts,
  history: [
    { role: "student", content: "When does the pain bother you?" },
    { role: "patient", content: "Cold drinks cause it." },
  ],
  question: "What about at night?",
  lang: "en",
  forbidden: ["pulpitis", "التهاب اللب"],
  reassurances: 0,
};
function output(value: unknown) {
  return (async function* () {
    yield { type: "response.output_text.delta", delta: JSON.stringify(value) };
  })();
}
function answer(reply: string, ids = ["night"]) {
  sdk.stream.mockResolvedValueOnce(output({ intent: "history", fact_ids: ids, reply }));
}
beforeEach(() => sdk.stream.mockReset());
describe("Fictional patient grounding and conversation context", () => {
  it("passes previous turns and free-form follow-up together, returning approved wording", async () => {
    answer("It wakes me up at night.");
    expect(await patientTurn(input)).toMatchObject({
      reply: facts[0]?.answer,
      factIds: ["night"],
      source: "approved_wording",
    });
    const payload = JSON.parse(sdk.stream.mock.calls[0]?.[0].input ?? "{}");
    expect(payload.CONVERSATION).toEqual(input.history);
    expect(payload.STUDENT_LATEST_MESSAGE).toBe("What about at night?");
  });
  it("keeps Arabic follow-ups and approved Arabic facts", async () => {
    answer("آه، الألم بصحيني بالليل.");
    expect(await patientTurn({ ...input, question: "وبالليل؟", lang: "ar" })).toMatchObject({
      reply: facts[0]?.answer_ar,
      source: "approved_wording",
    });
    expect(JSON.parse(sdk.stream.mock.calls[0]?.[0].input ?? "{}").FACTS[0].answer).toBe(
      facts[0]?.answer_ar,
    );
  });
  it("rejects unsupported clinical additions", async () => {
    sdk.stream.mockResolvedValueOnce(
      output({ intent: "history", fact_ids: ["night"], reply: "I also have a fever." }),
    );
    expect(await patientTurn(input)).toMatchObject({
      reply: facts[0]?.answer,
      source: "approved_wording",
    });
  });
  it("rejects teaching or hidden diagnostic information", async () => {
    answer("You should diagnose pulpitis.");
    expect(await patientTurn(input)).toMatchObject({
      reply: facts[0]?.answer,
      source: "approved_wording",
    });
    expect(sdk.stream).toHaveBeenCalledTimes(1);
  });
  it("does not turn an invented fact id into patient knowledge", async () => {
    sdk.stream.mockResolvedValueOnce(
      output({ intent: "history", fact_ids: ["invented"], reply: "I have diabetes." }),
    );
    const result = await patientTurn(input);
    expect(result.factIds).toEqual([]);
    expect(result.reply).toContain("not sure");
  });
  it("needs only fact selection and never requests a generative reply or second AI audit", async () => {
    sdk.stream.mockResolvedValueOnce(
      output({ intent: "history", fact_ids: ["night"], reply: "It wakes me up." }),
    );
    expect(await patientTurn(input)).toMatchObject({
      reply: facts[0]?.answer,
      source: "approved_wording",
    });
    expect(sdk.stream).toHaveBeenCalledTimes(1);
    expect(sdk.stream.mock.calls[0]?.[0].instructions).toContain("matching fact_ids only");
  });
  it("surfaces generation failure for a user-driven retry, without automatic replay", async () => {
    sdk.stream.mockRejectedValueOnce(new Error("fictional provider failure"));
    await expect(patientTurn(input)).rejects.toThrow("fictional provider failure");
    expect(sdk.stream).toHaveBeenCalledTimes(1);
  });
});
