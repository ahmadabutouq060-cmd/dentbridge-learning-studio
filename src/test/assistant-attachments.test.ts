import { describe, expect, it } from "vitest";
import {
  ATTACHMENT_MAX_BYTES,
  attachmentBytesMatch,
  attachmentPathAllowed,
  attachmentProblem,
  studyRequestSchema,
} from "@/lib/assistant-attachments";

const OWNER = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
describe("private educational attachments", () => {
  it("keeps each attachment in its verified owner's folder", () => {
    expect(attachmentPathAllowed(`${OWNER}/${ID}.png`, OWNER, "image/png")).toBe(true);
    expect(attachmentPathAllowed(`${ID}/${ID}.png`, OWNER, "image/png")).toBe(false);
    expect(attachmentPathAllowed(`${OWNER}/../${ID}.png`, OWNER, "image/png")).toBe(false);
    expect(attachmentPathAllowed(`https://example.com/${ID}.png`, OWNER, "image/png")).toBe(false);
  });
  it("rejects unsupported, empty or oversized files", () => {
    expect(attachmentProblem("image/png", ATTACHMENT_MAX_BYTES)).toBeNull();
    expect(attachmentProblem("image/svg+xml", 100)).not.toBeNull();
    expect(attachmentProblem("text/plain", 0)).not.toBeNull();
    expect(attachmentProblem("image/png", ATTACHMENT_MAX_BYTES + 1)).not.toBeNull();
  });
  it("does not trust renamed content or mismatched extensions", () => {
    expect(
      attachmentBytesMatch(new TextEncoder().encode("<script>test</script>"), "image/png"),
    ).toBe(false);
    expect(
      attachmentBytesMatch(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), "image/png"),
    ).toBe(true);
    expect(attachmentPathAllowed(`${OWNER}/${ID}.pdf`, OWNER, "image/png")).toBe(false);
    expect(
      attachmentBytesMatch(
        new TextEncoder().encode("DEVELOPMENT TEST — fictional study notes"),
        "text/plain",
      ),
    ).toBe(true);
    expect(attachmentBytesMatch(new Uint8Array([0, 255]), "text/plain")).toBe(false);
  });
  it("limits each message to three supported attachment references", () => {
    const attachment = {
      path: `${OWNER}/${ID}.png`,
      name: "development-test.png",
      mime: "image/png",
    };
    expect(
      studyRequestSchema.safeParse({
        messages: [{ role: "user", content: "Study this diagram", attachments: [attachment] }],
        deidentified: true,
      }).success,
    ).toBe(true);
    expect(
      studyRequestSchema.safeParse({
        messages: [
          { role: "user", content: "Study this diagram", attachments: Array(4).fill(attachment) },
        ],
      }).success,
    ).toBe(false);
  });
});
