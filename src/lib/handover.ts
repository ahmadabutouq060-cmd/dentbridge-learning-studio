import { z } from "zod";

const text = z.string().trim().max(2000);
const list = z.array(z.string().trim().min(1).max(500)).max(12);

/** The structured handover a clinician reviews. Every clinical statement must come from the notes. */
export const handoverSummarySchema = z.object({
  situation: text,
  background: text,
  findings: text,
  treatment_done: text,
  outstanding_tasks: list,
  risks_and_alerts: list,
  follow_up: text,
  responsible: text,
  time_sensitive_actions: list,
  missing_information: list,
});
export type HandoverSummary = z.infer<typeof handoverSummarySchema>;

export const HANDOVER_MIN = 40;
export const HANDOVER_MAX = 6000;
export const HANDOVER_STATUS = {
  pending: "Pending AI generation",
  draft: "Draft — awaiting clinician confirmation",
  confirmed: "Confirmed by clinician",
  failed: "Generation failed / requires manual review",
} as const;

export function emptyHandoverSummary(): HandoverSummary {
  return {
    situation: "",
    background: "",
    findings: "",
    treatment_done: "",
    outstanding_tasks: [],
    risks_and_alerts: [],
    follow_up: "",
    responsible: "",
    time_sensitive_actions: [],
    missing_information: [],
  };
}

export function normalizeHandoverSummary(summary: HandoverSummary): HandoverSummary {
  const clean = (items: string[]) =>
    items
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 12);
  return {
    situation: summary.situation.trim(),
    background: summary.background.trim(),
    findings: summary.findings.trim(),
    treatment_done: summary.treatment_done.trim(),
    outstanding_tasks: clean(summary.outstanding_tasks),
    risks_and_alerts: clean(summary.risks_and_alerts),
    follow_up: summary.follow_up.trim(),
    responsible: summary.responsible.trim(),
    time_sensitive_actions: clean(summary.time_sensitive_actions),
    missing_information: clean(summary.missing_information),
  };
}

export function hasHandoverContent(summary: HandoverSummary): boolean {
  return (
    [
      summary.situation,
      summary.background,
      summary.findings,
      summary.treatment_done,
      summary.follow_up,
      summary.responsible,
    ].some((value) => value.length > 0) ||
    [
      summary.outstanding_tasks,
      summary.risks_and_alerts,
      summary.time_sensitive_actions,
      summary.missing_information,
    ].some((items) => items.length > 0)
  );
}

/** Missing source information always makes the draft incomplete, regardless of the model's wording. */
export function isHandoverComplete(summary: HandoverSummary): boolean {
  return summary.missing_information.length === 0;
}

export function canConfirmHandover(status: string): boolean {
  return (
    status === HANDOVER_STATUS.draft ||
    status === HANDOVER_STATUS.confirmed ||
    status === HANDOVER_STATUS.failed ||
    status === "Reviewed" ||
    status === "Awaiting review"
  );
}

export function confirmationKind(
  original: HandoverSummary | null,
  confirmed: HandoverSummary,
): "clinician_confirmation" | "clinician_edit" {
  return original && JSON.stringify(original) === JSON.stringify(confirmed)
    ? "clinician_confirmation"
    : "clinician_edit";
}

export type IdentifierKind = "email" | "phone" | "id_number" | "full_date" | "labelled_identity";

const CHECKS: { kind: IdentifierKind; pattern: RegExp }[] = [
  { kind: "email", pattern: /[\w.+-]+@[\w-]+\.[\w.-]+/ },
  // A full calendar date can be a date of birth or an appointment that singles a person out.
  {
    kind: "full_date",
    pattern: /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b|\b\d{4}[/.-]\d{1,2}[/.-]\d{1,2}\b/,
  },
  { kind: "phone", pattern: /(?:\+|00)\d[\d\s().-]{7,}\d|\b0\d{1,3}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/ },
  { kind: "id_number", pattern: /\b\d{6,}\b/ },
  {
    kind: "labelled_identity",
    pattern:
      /\b(?:patient(?:'s)?\s+name|full\s+name|name|surname|mrn|medical\s+record(?:\s+(?:no|number))?|file\s+(?:no|number)|national\s+(?:id|number)|passport|dob|date\s+of\s+birth|address|phone|mobile|tel)\s*[:#=]|(?:اسم\s+المريض|الاسم|الرقم\s+الوطني|رقم\s+الملف|تاريخ\s+الميلاد|العنوان|الهاتف|الجوال)\s*[:：=]|\b(?:mr|mrs|ms|miss)\.?\s+[A-Z][a-z]+/i,
  },
];

/**
 * Screens handover notes for details that could identify a patient. It catches common slips
 * (contact details, record numbers, dates, labelled names); the clinician still confirms the notes.
 */
export function findIdentifiers(text: string): IdentifierKind[] {
  return CHECKS.filter((c) => c.pattern.test(text)).map((c) => c.kind);
}
