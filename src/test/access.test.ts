import { describe, expect, it } from "vitest";
import { mediaPathAllowed, validAssistantThread, verifiedEmail } from "@/lib/clinical";

const UNI_A = "22222222-2222-4222-8222-222222222222";
const UNI_B = "33333333-3333-4333-8333-333333333333";
const FILE = "0b6f1c1e-5d1e-4f0a-9a43-0d6c5a1f2b3c.png";

describe("private clinical images", () => {
  it("allows a university's own uploads and images bundled with the app", () => {
    expect(mediaPathAllowed(`${UNI_A}/${FILE}`, UNI_A)).toBe(true);
    expect(mediaPathAllowed("/assets/specialty-endodontics.webp", UNI_A)).toBe(true);
    expect(mediaPathAllowed("", UNI_A)).toBe(true);
  });
  it("refuses another university's image", () => {
    expect(mediaPathAllowed(`${UNI_B}/${FILE}`, UNI_A)).toBe(false);
  });
  it("refuses outside addresses and path tricks", () => {
    expect(mediaPathAllowed("https://example.com/x.png", UNI_A)).toBe(false);
    expect(mediaPathAllowed("//example.com/x.png", UNI_A)).toBe(false);
    expect(mediaPathAllowed(`${UNI_A}/../${UNI_B}/${FILE}`, UNI_A)).toBe(false);
    expect(mediaPathAllowed(`/../${UNI_B}/${FILE}`, UNI_A)).toBe(false);
    expect(mediaPathAllowed(`${UNI_A}/${FILE}`, null)).toBe(false);
  });
});

describe("invitations and roles need a confirmed email", () => {
  it("uses the address only once its owner has confirmed it", () => {
    expect(
      verifiedEmail({ email: "Doctor@Example.com", email_confirmed_at: "2026-12-19T10:00:00Z" }),
    ).toBe("doctor@example.com");
    expect(verifiedEmail({ email: "doctor@example.com" })).toBeNull();
    expect(verifiedEmail({})).toBeNull();
  });
});

describe("study assistant conversation", () => {
  it("must end with the student's own question", () => {
    expect(validAssistantThread([{ role: "user" }])).toBe(true);
    expect(validAssistantThread([{ role: "user" }, { role: "assistant" }, { role: "user" }])).toBe(
      true,
    );
    expect(validAssistantThread([{ role: "user" }, { role: "assistant" }])).toBe(false);
    expect(validAssistantThread([])).toBe(false);
  });
});
