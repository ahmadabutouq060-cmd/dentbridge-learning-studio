import { describe, expect, it } from "vitest";
import {
  HANDOVER_STATUS,
  canConfirmHandover,
  confirmationKind,
  emptyHandoverSummary,
  findIdentifiers,
  hasHandoverContent,
  isHandoverComplete,
  normalizeHandoverSummary,
} from "@/lib/handover";

describe("handover de-identification screen", () => {
  it("accepts notes with no patient identifiers", () => {
    expect(
      findIdentifiers(
        "Adult patient, 42 years old. Extraction of tooth 46 under local anaesthetic, 2 cartridges of lidocaine. Review in 7 days. BP 130/85.",
      ),
    ).toEqual([]);
    expect(
      findIdentifiers("مريض بالغ، خلع السن 46 تحت التخدير الموضعي. مراجعة بعد أسبوع."),
    ).toEqual([]);
  });
  it("rejects an email address", () =>
    expect(findIdentifiers("Contact omar.h@example.com about results")).toContain("email"));
  it("rejects a phone number", () => {
    expect(findIdentifiers("Call patient on +962 79 123 4567")).toContain("phone");
    expect(findIdentifiers("mobile 079 123 4567 for recall")).toContain("phone");
  });
  it("rejects a record or ID number", () =>
    expect(findIdentifiers("File 20241200 seen today")).toContain("id_number"));
  it("rejects a full date such as a date of birth", () => {
    expect(findIdentifiers("Born 14/03/1984, extraction done")).toContain("full_date");
    expect(findIdentifiers("Seen 2026-12-19 for pain")).toContain("full_date");
  });
  it("rejects a labelled name or title", () => {
    expect(findIdentifiers("Patient name: Omar Hassan, pain lower right")).toContain(
      "labelled_identity",
    );
    expect(findIdentifiers("Mr Hassan attended with swelling")).toContain("labelled_identity");
    expect(findIdentifiers("اسم المريض: عمر، ألم في الجهة اليمنى")).toContain("labelled_identity");
  });
});

describe("handover clinician review", () => {
  const draft = {
    ...emptyHandoverSummary(),
    situation: "Adult patient requires review after extraction of tooth 46.",
  };

  it("does not allow confirmation while AI generation is pending", () => {
    expect(canConfirmHandover(HANDOVER_STATUS.pending)).toBe(false);
  });

  it("allows a clinician to confirm a generated draft", () => {
    expect(canConfirmHandover(HANDOVER_STATUS.draft)).toBe(true);
  });

  it("allows manual clinician review when generation fails", () => {
    expect(canConfirmHandover(HANDOVER_STATUS.failed)).toBe(true);
  });

  it("requires actual handover content before confirmation", () => {
    expect(hasHandoverContent(emptyHandoverSummary())).toBe(false);
    expect(hasHandoverContent(draft)).toBe(true);
  });

  it("marks the record incomplete when source information is missing", () => {
    expect(
      isHandoverComplete({ ...draft, missing_information: ["Allergies were not documented"] }),
    ).toBe(false);
    expect(isHandoverComplete(draft)).toBe(true);
  });

  it("distinguishes an unchanged confirmation from a clinician edit", () => {
    expect(confirmationKind(draft, draft)).toBe("clinician_confirmation");
    expect(confirmationKind(draft, { ...draft, follow_up: "Review in 7 days" })).toBe(
      "clinician_edit",
    );
  });

  it("keeps multi-line editing intact and removes blank lines only on confirmation", () => {
    const edited = { ...draft, outstanding_tasks: ["Review healing", "", "  Confirm analgesia  "] };
    expect(normalizeHandoverSummary(edited).outstanding_tasks).toEqual([
      "Review healing",
      "Confirm analgesia",
    ]);
  });
});
