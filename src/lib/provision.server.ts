import { supabaseAdmin as admin } from "@/integrations/supabase/client.server";
import type { Database, Json } from "@/integrations/supabase/types";

export type Role = Database["public"]["Enums"]["app_role"];
export const PRIVILEGED: readonly Role[] = ["doctor", "admin", "super_admin"];

type AuditEntry = {
  actor: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  targetLabel?: string;
  notes?: string;
  details?: Json;
};
/** Records a sensitive action. The log is written with server credentials only; nobody can edit it from the app. */
export async function audit(e: AuditEntry) {
  const { error } = await admin.from("audit_logs").insert({
    actor_id: e.actor,
    action: e.action,
    target_type: e.targetType ?? "",
    target_id: e.targetId ?? "",
    target_label: e.targetLabel ?? "",
    notes: e.notes ?? "",
    details: e.details ?? {},
  });
  if (error) console.error("[audit] could not record", e.action, error.message);
}

/** Grants a role and records it. A privileged role replaces the automatic student role. */
export async function grantRole(
  userId: string,
  role: Role,
  actor: string | null,
  source: string,
  reason: string,
) {
  const added = await admin
    .from("user_roles")
    .upsert({ user_id: userId, role }, { onConflict: "user_id,role", ignoreDuplicates: true })
    .select("id");
  if (added.error) throw new Error("Could not assign the role.");
  if (added.data.length)
    await admin
      .from("role_history")
      .insert({ user_id: userId, role, change: "granted", actor_id: actor, source, reason });
  if (role !== "student") {
    const removed = await admin
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .eq("role", "student")
      .select("id");
    if (removed.data?.length)
      await admin.from("role_history").insert({
        user_id: userId,
        role: "student",
        change: "revoked",
        actor_id: actor,
        source,
        reason: `Replaced by ${role}`,
      });
  }
  if (role === "doctor")
    await admin
      .from("doctor_settings")
      .upsert({ doctor_id: userId }, { onConflict: "doctor_id", ignoreDuplicates: true });
  return added.data.length > 0;
}

/** Removes a role and records it. Someone left with no role becomes a student again. */
export async function revokeRole(
  userId: string,
  role: Role,
  actor: string | null,
  source: string,
  reason: string,
) {
  const removed = await admin
    .from("user_roles")
    .delete()
    .eq("user_id", userId)
    .eq("role", role)
    .select("id");
  if (removed.error) throw new Error("Could not remove the role.");
  if (removed.data.length)
    await admin
      .from("role_history")
      .insert({ user_id: userId, role, change: "revoked", actor_id: actor, source, reason });
  const { count } = await admin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (!count) await grantRole(userId, "student", actor, source, "No other role left");
  return removed.data.length > 0;
}

export type ProvisionState = "active" | "suspended" | "closed";
type SessionUser = {
  id: string;
  email?: string | null | undefined;
  name?: string | null | undefined;
};

/**
 * Makes sure the signed-in person has a profile, starts every new account as a student and applies
 * open invitations addressed to the email they proved at sign-in. Safe to run on every sign-in.
 */
export async function provisionAccount(
  user: SessionUser,
  opts: { signIn: boolean },
): Promise<ProvisionState> {
  const email = (user.email ?? "").trim().toLowerCase();
  const now = new Date().toISOString();
  const openInvites = async () => {
    if (!email) return [];
    const { data, error } = await admin
      .from("role_invitations")
      .select("*")
      .eq("email", email)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", now);
    if (error) throw new Error("Could not read invitations.");
    return data;
  };
  let { data: profile } = await admin
    .from("profiles")
    .select("id,email,status,university_id")
    .eq("id", user.id)
    .maybeSingle();
  let invites: Awaited<ReturnType<typeof openInvites>> | null = null;
  if (!profile) {
    invites = await openInvites();
    if (!invites.length) {
      const { data: settings } = await admin
        .from("platform_settings")
        .select("student_signup_open")
        .maybeSingle();
      if (settings && !settings.student_signup_open) return "closed";
    }
    const created = await admin
      .from("profiles")
      .upsert(
        { id: user.id, email, display_name: (user.name ?? "").slice(0, 100) },
        { onConflict: "id", ignoreDuplicates: true },
      );
    if (created.error) throw new Error("Could not create the profile.");
    const again = await admin
      .from("profiles")
      .select("id,email,status,university_id")
      .eq("id", user.id)
      .single();
    if (again.error) throw new Error("Could not create the profile.");
    profile = again.data;
    await grantRole(user.id, "student", null, "registration", "Public registration");
    await audit({
      actor: user.id,
      action: "account.registered",
      targetType: "user",
      targetId: user.id,
      targetLabel: email,
    });
  }
  if (profile.status === "suspended") return "suspended";
  if (email && profile.email !== email)
    await admin.from("profiles").update({ email }).eq("id", user.id);
  for (const inv of invites ?? (await openInvites())) {
    if (profile.university_id && inv.university_id && profile.university_id !== inv.university_id)
      continue;
    await grantRole(
      user.id,
      inv.role,
      inv.invited_by,
      "invitation",
      inv.note || "Accepted invitation",
    );
    if (!profile.university_id && inv.university_id) {
      await admin.from("profiles").update({ university_id: inv.university_id }).eq("id", user.id);
      profile = { ...profile, university_id: inv.university_id };
    }
    await admin
      .from("role_invitations")
      .update({ accepted_by: user.id, accepted_at: now })
      .eq("id", inv.id)
      .is("accepted_at", null);
    await audit({
      actor: user.id,
      action: "invitation.accepted",
      targetType: "user",
      targetId: user.id,
      targetLabel: email,
      notes: `Role: ${inv.role}`,
      details: { invitation: inv.id, invited_by: inv.invited_by },
    });
  }
  if (opts.signIn) await admin.from("profiles").update({ last_login_at: now }).eq("id", user.id);
  return "active";
}
