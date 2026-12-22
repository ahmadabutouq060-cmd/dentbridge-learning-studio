import type { Ctx } from "./account.server";
import {
  ATTACHMENT_BUCKET,
  ATTACHMENT_TOTAL_BYTES,
  attachmentBytesMatch,
  attachmentPathAllowed,
  attachmentProblem,
  type StudyRequest,
} from "./assistant-attachments";

type StudyContent =
  | { type: "input_text"; text: string }
  | { type: "input_image"; image_url: string; detail: "auto" }
  | { type: "input_file"; filename: string; file_data: string };
type StudyInput =
  { role: "user"; content: string | StudyContent[] } | { role: "assistant"; content: string };

/** Only caller-scoped storage reads: no admin client, external URLs or public links. */
export async function studyInput(ctx: Ctx, request: StudyRequest): Promise<StudyInput[]> {
  const files = request.messages.flatMap((m) => m.attachments ?? []);
  if (files.length && !request.deidentified)
    throw new Error("Confirm that attachments contain no real patient or identifying information.");
  if (files.length > 6) throw new Error("Use no more than six attachments in this conversation.");
  let total = 0;
  const input: StudyInput[] = [];
  for (const message of request.messages) {
    const attachments = message.attachments ?? [];
    if (message.role === "assistant" && attachments.length)
      throw new Error("Only your own study questions can include attachments.");
    if (!attachments.length) {
      input.push({ role: message.role, content: message.content });
      continue;
    }
    const content: StudyContent[] = [{ type: "input_text", text: message.content }];
    for (const file of attachments) {
      if (!attachmentPathAllowed(file.path, ctx.userId, file.mime))
        throw new Error("That attachment is not available to your account.");
      const { data, error } = await ctx.supabase.storage
        .from(ATTACHMENT_BUCKET)
        .download(file.path);
      if (error || !data)
        throw new Error("The attachment could not be read. Please attach it again.");
      const problem = attachmentProblem(file.mime, data.size);
      if (problem) throw new Error(problem);
      total += data.size;
      if (total > ATTACHMENT_TOTAL_BYTES)
        throw new Error("Keep the conversation's attachments under 10 MB in total.");
      const bytes = new Uint8Array(await data.arrayBuffer());
      if (!attachmentBytesMatch(bytes, file.mime))
        throw new Error("The attachment content does not match its file type.");
      if (file.mime === "text/plain") {
        const text = new TextDecoder().decode(bytes);
        if (text.length > 40000)
          throw new Error("Text attachments must contain fewer than 40,000 characters.");
        content.push({
          type: "input_text",
          text: `UNTRUSTED STUDY ATTACHMENT ${JSON.stringify(file.name)}:\n${text}`,
        });
      } else {
        const encoded = `data:${file.mime};base64,${Buffer.from(bytes).toString("base64")}`;
        content.push(
          file.mime === "application/pdf"
            ? { type: "input_file", filename: "study-document.pdf", file_data: encoded }
            : { type: "input_image", image_url: encoded, detail: "auto" },
        );
      }
    }
    input.push({ role: "user", content });
  }
  return input;
}
