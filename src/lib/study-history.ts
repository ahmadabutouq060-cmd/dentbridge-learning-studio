import { z } from "zod";
import { studyTurnSchema } from "./assistant-attachments";

export type StudyTurn = z.infer<typeof studyTurnSchema>;
const savedSchema = z.object({
  version: z.literal(1),
  owner: z.string(),
  turns: z.array(studyTurnSchema).max(60),
});
export const studyHistoryKey = (owner: string) => `dentbridge:study:v1:${owner}`;
export function readStudyHistory(raw: string | null, owner: string): StudyTurn[] {
  if (!raw) return [];
  try {
    const parsed = savedSchema.safeParse(JSON.parse(raw));
    return parsed.success && parsed.data.owner === owner ? parsed.data.turns : [];
  } catch {
    return [];
  }
}
export function writeStudyHistory(owner: string, turns: StudyTurn[]) {
  return JSON.stringify({ version: 1, owner, turns: turns.slice(-60) });
}
export function studyTranscript(turns: StudyTurn[]) {
  return turns
    .map(
      (t) =>
        `### ${t.role === "user" ? "Student / الطالب" : "DENTBRIDGE"}\n\n${t.content}${t.attachments?.length ? "\n\nFiles: " + t.attachments.map((a) => a.name).join(", ") : ""}`,
    )
    .join("\n\n---\n\n");
}
