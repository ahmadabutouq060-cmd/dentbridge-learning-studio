import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_RUBRIC, emptySubmission } from "@/lib/clinical";
const db = vi.hoisted(() => ({
  queue: [] as { data: unknown; error: unknown }[],
  calls: [] as { table: string; operations: { name: string; args: unknown[] }[] }[],
  judge: vi.fn(),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from(table: string) {
      const call = { table, operations: [] as { name: string; args: unknown[] }[] };
      db.calls.push(call);
      const take = () => {
        const result = db.queue.shift();
        if (!result) throw new Error("Unexpected DB operation: " + table);
        return result;
      };
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "is", "update", "insert", "upsert"])
        chain[name] = (...args: unknown[]) => {
          call.operations.push({ name, args });
          return chain;
        };
      chain["maybeSingle"] = async () => take();
      chain["then"] = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
        Promise.resolve().then(take).then(resolve, reject);
      return chain;
    },
  },
}));
vi.mock("@/lib/clinical-ai.server", () => ({
  AiError: class extends Error {},
  judgeChecklists: db.judge,
  patientTurn: vi.fn(),
  guideHint: vi.fn(),
  speak: vi.fn(),
  transcribe: vi.fn(),
}));
import { saveDraft, submitEncounter } from "@/lib/encounter.server";
import type { Ctx } from "@/lib/account.server";
const ctx = { userId: "student-a" } as Ctx;
const encounter = {
  id: "attempt-a",
  user_id: "student-a",
  case_id: "case-a",
  case_version: 1,
  status: "Reasoning",
  is_preview: false,
  completed_at: null,
};
const ok = (data: unknown) => ({ data, error: null });
beforeEach(() => {
  db.queue.length = 0;
  db.calls.length = 0;
  vi.clearAllMocks();
});
describe("Recovering final submissions", () => {
  it("returns an existing report without making another AI call and repairs completion status", async () => {
    db.queue.push(ok(encounter), ok({ score: 84.7 }), ok(null));
    expect(await submitEncounter(ctx, { id: "attempt-a", data: emptySubmission })).toEqual({
      total: 84.7,
    });
    expect(db.judge).not.toHaveBeenCalled();
    expect(db.calls.some((c) => c.table === "encounter_submissions")).toBe(false);
    expect(db.calls.at(-1)?.operations.find((o) => o.name === "update")?.args[0]).toMatchObject({
      status: "Completed",
    });
  });
  it("rejects a missing checklist before saving or locking the final answer", async () => {
    db.queue.push(
      ok(encounter),
      ok(null),
      ok({ status: "Published", version: 1 }),
      ok({ rubric: DEFAULT_RUBRIC }),
    );
    await expect(submitEncounter(ctx, { id: "attempt-a", data: emptySubmission })).rejects.toThrow(
      "complete the rubric",
    );
    expect(db.calls.some((c) => c.table === "encounter_submissions")).toBe(false);
    expect(db.judge).not.toHaveBeenCalled();
  });
  it("does not grade a case using a different version's current answer key", async () => {
    db.queue.push(ok(encounter), ok(null), ok({ status: "Published", version: 2 }));
    await expect(submitEncounter(ctx, { id: "attempt-a", data: emptySubmission })).rejects.toThrow(
      "changed",
    );
    expect(db.calls.some((c) => c.table === "encounter_submissions")).toBe(false);
  });
  it("prevents a late autosave from overwriting an already submitted answer", async () => {
    db.queue.push(ok(encounter), ok({ submitted_at: null }), ok(null));
    await expect(saveDraft(ctx, { id: "attempt-a", data: emptySubmission })).rejects.toThrow(
      "already be submitted",
    );
    expect(db.calls.at(-1)?.operations).toContainEqual({
      name: "is",
      args: ["submitted_at", null],
    });
  });
});
