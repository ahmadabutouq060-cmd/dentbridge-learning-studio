import { describe, expect, it } from "vitest";
import { earnedAchievements, homeFor, invitationStatus, primaryRole } from "@/lib/clinical";

describe("roles", () => {
  it("shows a person as the highest role they hold", () => {
    expect(primaryRole(["student"])).toBe("student");
    expect(primaryRole([])).toBe("student");
    expect(primaryRole(["student", "doctor"])).toBe("doctor");
    expect(primaryRole(["doctor", "super_admin"])).toBe("super_admin");
  });
  it("sends each role to its own dashboard", () => {
    expect(homeFor(["super_admin"])).toBe("/admin");
    expect(homeFor(["doctor"])).toBe("/doctor");
    expect(homeFor(["admin"])).toBe("/doctor");
    expect(homeFor(["student"])).toBe("/dashboard");
  });
});

describe("invitations", () => {
  const now = Date.parse("2026-12-19T12:00:00Z");
  const base = { accepted_at: null, revoked_at: null, expires_at: "2026-12-30T00:00:00Z" };
  it("stays pending until the person signs in", () =>
    expect(invitationStatus(base, now)).toBe("pending"));
  it("expires after its expiry date", () =>
    expect(invitationStatus({ ...base, expires_at: "2026-12-18T00:00:00Z" }, now)).toBe("expired"));
  it("is accepted once used, even after the expiry date", () =>
    expect(
      invitationStatus(
        { ...base, accepted_at: "2026-12-10T00:00:00Z", expires_at: "2026-12-18T00:00:00Z" },
        now,
      ),
    ).toBe("accepted"));
  it("is revoked when withdrawn", () =>
    expect(invitationStatus({ ...base, revoked_at: "2026-12-10T00:00:00Z" }, now)).toBe("revoked"));
});

describe("achievements", () => {
  it("come only from scored attempts", () => {
    expect(earnedAchievements([], 0)).toEqual([]);
    expect(earnedAchievements([{ caseId: "a", score: 55 }], 1)).toEqual(["first"]);
    expect(
      earnedAchievements(
        [
          { caseId: "a", score: 55 },
          { caseId: "a", score: 92 },
        ],
        1,
      ),
    ).toEqual(["first", "pass", "excellent", "improver"]);
  });
});
