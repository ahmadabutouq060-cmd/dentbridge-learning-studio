import { z } from "zod";

export const ATTACHMENT_BUCKET = "assistant-attachments";
export const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_TOTAL_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_MIMES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "text/plain",
] as const;
export const ATTACHMENT_ACCEPT = ATTACHMENT_MIMES.join(",");
export const attachmentSchema = z.object({
  path: z.string().max(160),
  name: z.string().trim().min(1).max(120),
  mime: z.enum(ATTACHMENT_MIMES),
});
export type StudyAttachment = z.infer<typeof attachmentSchema>;
export const studyTurnSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(12000),
    attachments: z.array(attachmentSchema).max(3).optional(),
  })
  .refine(
    (t) => t.role !== "user" || t.content.length <= 4000,
    "Keep your question under 4000 characters.",
  );
export const studyRequestSchema = z.object({
  messages: z.array(studyTurnSchema).min(1).max(30),
  deidentified: z.boolean().optional(),
});
export type StudyRequest = z.infer<typeof studyRequestSchema>;

export function attachmentExtension(mime: string) {
  return (
    {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/webp": "webp",
      "application/pdf": "pdf",
      "text/plain": "txt",
    } as Record<string, string>
  )[mime];
}
export function attachmentPathAllowed(path: string, owner: string, mime: string) {
  const ext = attachmentExtension(mime);
  const parts = path.split("/");
  return Boolean(
    ext &&
    parts.length === 2 &&
    parts[0] === owner &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp|pdf|txt)$/.test(
      parts[1] ?? "",
    ) &&
    parts[1]?.endsWith(`.${ext}`),
  );
}
export function attachmentProblem(mime: string, size: number) {
  if (!attachmentExtension(mime)) return "Choose PNG, JPG, WebP, PDF or plain text.";
  if (size < 1 || size > ATTACHMENT_MAX_BYTES)
    return "Each attachment must be non-empty and no larger than 5 MB.";
  return null;
}
/** Verify the actual bytes, not just the browser-supplied MIME type. */
export function attachmentBytesMatch(bytes: Uint8Array, mime: string) {
  const starts = (signature: number[]) => signature.every((n, i) => bytes[i] === n);
  if (mime === "image/png") return starts([137, 80, 78, 71, 13, 10, 26, 10]);
  if (mime === "image/jpeg") return starts([255, 216, 255]);
  if (mime === "image/webp")
    return starts([82, 73, 70, 70]) && [87, 69, 66, 80].every((n, i) => bytes[i + 8] === n);
  if (mime === "application/pdf") return starts([37, 80, 68, 70, 45]);
  if (mime === "text/plain") {
    try {
      return !new TextDecoder("utf-8", { fatal: true }).decode(bytes).includes("\0");
    } catch {
      return false;
    }
  }
  return false;
}
