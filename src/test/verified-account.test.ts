import { describe, expect, it } from "vitest";
import { verifiedAccount } from "@/lib/verified-account";

describe("migration identity safety", () => {
  it("rejects unverified email ownership", () => {
    expect(verifiedAccount({ id: "original-user", email: "student@example.com" })).toBe(false);
  });
  it("accepts only a verified account with an identity and email", () => {
    expect(
      verifiedAccount({
        id: "verified-user",
        email: "student@example.com",
        email_confirmed_at: "2026-12-21T00:00:00Z",
      }),
    ).toBe(true);
    expect(verifiedAccount(null)).toBe(false);
    expect(
      verifiedAccount({ id: "verified-user", email_confirmed_at: "2026-12-21T00:00:00Z" }),
    ).toBe(false);
  });
});
