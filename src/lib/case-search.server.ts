import { z } from "zod";
import { supabaseAdmin as admin } from "@/integrations/supabase/client.server";
import type { Ctx } from "./account.server";
import { AiError, SEARCH_MODEL, embedTexts } from "./clinical-ai.server";
import {
  caseSearchText,
  factSchema,
  patientPublicSchema,
  rankSymptomMatches,
  symptomQueryText,
} from "./clinical";
import { findIdentifiers } from "./handover";

const BATCH = 20;

async function sha256(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Published cases the caller may open, ordered by how closely the patient's presentation matches
 * the description. Only case ids leave this function; the patient's answers stay on the server.
 */
export async function findCasesBySymptoms(ctx: Ctx, description: string) {
  if (findIdentifiers(description).length)
    throw new AiError(
      "Describe the symptoms only. Remove names, phone numbers, dates of birth and anything else that identifies a real person, then search again.",
    );
  // The caller's own client: the database decides which cases this student can see.
  const { data: cases, error } = await ctx.supabase
    .from("clinical_cases")
    .select("id,title,specialty,topic,summary,patient_public")
    .eq("status", "Published")
    .order("published_at", { ascending: false })
    .order("id")
    .limit(200);
  if (error) throw new Error("Could not search the case library. Please try again.");
  if (!cases.length) return { caseIds: [] as string[] };
  const ids = cases.map((c) => c.id);
  const [facts, stored] = await Promise.all([
    admin.from("patient_facts").select("case_id,facts").in("case_id", ids),
    admin.from("case_search_vectors").select("case_id,content_hash").in("case_id", ids),
  ]);
  if (facts.error || stored.error)
    throw new Error("Could not search the case library. Please try again.");
  const factsOf = new Map(
    facts.data.map((f) => [f.case_id, z.array(factSchema).catch([]).parse(f.facts)]),
  );
  const hashOf = new Map(stored.data.map((s) => [s.case_id, s.content_hash]));
  const stale: { case_id: string; content_hash: string; text: string }[] = [];
  for (const c of cases) {
    const text = caseSearchText(
      c,
      patientPublicSchema.parse(c.patient_public ?? {}).chiefComplaint,
      factsOf.get(c.id) ?? [],
    );
    const content_hash = await sha256(`${SEARCH_MODEL}\n${text}`);
    if (hashOf.get(c.id) !== content_hash) stale.push({ case_id: c.id, content_hash, text });
  }
  // Cases are read once and again only after their content changes.
  for (let i = 0; i < stale.length; i += BATCH) {
    const batch = stale.slice(i, i + BATCH);
    const vectors = await embedTexts(batch.map((s) => s.text));
    const { error: saveError } = await admin.from("case_search_vectors").upsert(
      batch.map((s, n) => ({
        case_id: s.case_id,
        content_hash: s.content_hash,
        embedding: JSON.stringify(vectors[n] ?? []),
        updated_at: new Date().toISOString(),
      })),
    );
    if (saveError) {
      console.error("[case-search] save", saveError.message);
      throw new Error("Could not search the case library. Please try again.");
    }
  }
  const [query] = await embedTexts([symptomQueryText(description)]);
  const { data: scores, error: matchError } = await admin.rpc("match_case_vectors", {
    query: JSON.stringify(query ?? []),
    case_ids: ids,
  });
  if (matchError) {
    console.error("[case-search] match", matchError.message);
    throw new Error("Could not search the case library. Please try again.");
  }
  return { caseIds: rankSymptomMatches(scores ?? []) };
}
