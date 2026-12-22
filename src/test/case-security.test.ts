import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The live database assertions exercise the resulting policy and workflow. This
// source regression check keeps the university predicate from being widened later.
const isolationMigration = readFileSync(
  resolve(
    process.cwd(),
    ".lovable/migrate-external-project/sql/0008_enforce_university_isolation_for_every_case_role.sql",
  ),
  "utf8",
);

describe("Clinical case university isolation", () => {
  it("scopes case reads to the caller's university for every role", () => {
    expect(isolationMigration).toContain(
      "CREATE POLICY cases_read ON public.clinical_cases FOR SELECT TO authenticated",
    );
    expect(isolationMigration).toContain(
      "USING (university_id=(select public.my_university()) AND (status='Published' OR (select public.is_clinician())))",
    );
    expect(isolationMigration).not.toContain(
      "public.is_super_admin() OR university_id=public.my_university()",
    );
  });

  it("requires the same university before any approval or publication transition", () => {
    expect(isolationMigration).toContain(
      "WHERE id=case_uuid AND university_id=public.my_university() FOR UPDATE",
    );
    expect(isolationMigration).not.toContain(
      "WHERE id=case_uuid AND (public.is_super_admin() OR university_id=public.my_university())",
    );
  });
});
