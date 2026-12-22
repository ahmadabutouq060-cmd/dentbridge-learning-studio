import {
  rubricTotal,
  validateCasePayload,
  type CasePayload,
  type RubricCategory,
} from "./clinical";

export function assessmentProblems(rubric: RubricCategory[]): string[] {
  const problems: string[] = [];
  if (rubricTotal(rubric) !== 100)
    problems.push("Rubric weights must total 100 / يجب أن يكون مجموع الأوزان 100.");
  if (new Set(rubric.map((r) => r.key)).size !== rubric.length)
    problems.push("Duplicate rubric categories / معايير تقييم مكررة.");
  for (const r of rubric) {
    if (!["history", "examination"].includes(r.key) && r.weight > 0 && !r.items.length)
      problems.push(`Complete the checklist: ${r.category} / أكمل بنود هذا المعيار.`);
    if (new Set(r.items.map((i) => i.id)).size !== r.items.length)
      problems.push(`Duplicate item IDs: ${r.category} / معرّفات بنود مكررة.`);
  }
  return problems;
}

/** Publication is stricter than saving a draft. No missing medical fact is filled by AI. */
export function publicationProblems(p: CasePayload): string[] {
  const problems = [...validateCasePayload(p), ...assessmentProblems(p.rubric)];
  if (!p.topic.trim() || !p.objectives.length)
    problems.push("Add a clinical topic and learning objectives / أضف الموضوع والأهداف التعليمية.");
  for (const category of ["medical", "medications", "allergies"] as const) {
    if (!p.facts.some((f) => f.category === category && f.answer.trim()))
      problems.push(
        `Add doctor-reviewed ${category} facts, or explicitly document that they are unknown / أضف هذه المعلومات أو وثّق أنها غير معروفة.`,
      );
  }
  if (!p.references.some((r) => r.verified))
    problems.push(
      "Verify at least one real source before publication / تحقق من مرجع حقيقي واحد على الأقل قبل النشر.",
    );
  if (
    !p.title_ar.trim() ||
    !p.identity.name_ar.trim() ||
    !p.identity.chiefComplaint_ar.trim() ||
    p.facts.some((f) => !f.answer_ar.trim()) ||
    p.examinations.some((e) => !e.result_ar.trim())
  )
    problems.push(
      "Complete the Arabic patient facts and examination results / أكمل حقائق المريض ونتائج الفحوص بالعربية.",
    );
  return [...new Set(problems)];
}
