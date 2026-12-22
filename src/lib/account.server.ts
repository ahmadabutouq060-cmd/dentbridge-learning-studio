import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin as admin } from "@/integrations/supabase/client.server";
import { audit, grantRole, provisionAccount, revokeRole } from "./provision.server";
import { sendInvitationEmail } from "./invitation-email.server";
import { mediaPathAllowed } from "./clinical";

export type Ctx = { supabase: SupabaseClient<Database>; userId: string };

export async function isClinician(ctx: Ctx) {
  const { data, error } = await ctx.supabase.rpc("is_clinician");
  return !error && data === true;
}
export async function isSuperAdmin(ctx: Ctx) {
  const { data, error } = await ctx.supabase.rpc("is_super_admin");
  return !error && data === true;
}
/** Suspended accounts keep their records but cannot use the app. */
export async function assertActive(userId: string) {
  const { data } = await admin.from("profiles").select("status").eq("id", userId).maybeSingle();
  if (data?.status === "suspended")
    throw new Error("This account is suspended. Contact your administrator.");
}
export async function requireClinician(ctx: Ctx) {
  if (!(await isClinician(ctx)))
    throw new Error("This area is available only to authorized doctors.");
  return requireUniversity(ctx);
}
export async function requireUniversity(ctx: Ctx) {
  const { data } = await admin
    .from("profiles")
    .select("university_id,status")
    .eq("id", ctx.userId)
    .maybeSingle();
  if (data?.status === "suspended")
    throw new Error("This account is suspended. Contact your administrator.");
  if (!data?.university_id) throw new Error("Join your university first.");
  return data.university_id;
}
export async function requireAdmin(ctx: Ctx) {
  const { data, error } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId,
    _role: "admin",
  });
  if ((error || data !== true) && !(await isSuperAdmin(ctx)))
    throw new Error("This area is available only to university administrators.");
  return requireUniversity(ctx);
}
/** The role check runs as the caller, before any privileged work. */
export async function requireSuperAdmin(ctx: Ctx) {
  if (!(await isSuperAdmin(ctx)))
    throw new Error("This area is available only to the Super Admin.");
}

/** Loads the signed-in account. Invitations for the email proven at sign-in are applied here too, so a role arrives without signing in again. */
export async function loadAccount(ctx: Ctx) {
  const {
    data: { user: current },
    error,
  } = await ctx.supabase.auth.getUser();
  if (error || !current || current.id !== ctx.userId || !current.email_confirmed_at)
    throw new Error("Verify your email and sign in again.");
  const email = current.email?.trim().toLowerCase() ?? null;
  const state = await provisionAccount(
    {
      id: ctx.userId,
      email,
      name: String(current.user_metadata["name"] ?? current.user_metadata["full_name"] ?? ""),
    },
    { signIn: false },
  );
  if (state === "closed")
    throw new Error("New registrations are closed. Ask your administrator for an invitation.");
  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("id", ctx.userId)
    .maybeSingle();
  if (!profile) throw new Error("Please sign in again.");
  const suspended = profile.status === "suspended";
  const [{ data: roles }, university, { data: settings }] = await Promise.all([
    admin.from("user_roles").select("role").eq("user_id", ctx.userId),
    profile.university_id
      ? admin.from("universities").select("id,name").eq("id", profile.university_id).maybeSingle()
      : Promise.resolve({ data: null }),
    admin
      .from("doctor_settings")
      .select("specialties,can_view_all_students,can_publish_cases,can_review_assessments")
      .eq("doctor_id", ctx.userId)
      .maybeSingle(),
  ]);
  const roleList = suspended ? [] : (roles ?? []).map((r) => r.role);
  const isSuperAdmin = roleList.includes("super_admin");
  const isAdmin = isSuperAdmin || roleList.includes("admin");
  return {
    userId: ctx.userId,
    email: profile.email,
    suspended,
    profile,
    roles: roleList,
    isSuperAdmin,
    isAdmin,
    isDoctor: isAdmin || roleList.includes("doctor"),
    university: university.data,
    permissions: settings ?? null,
  };
}

export async function joinUniversity(ctx: Ctx, code: string) {
  const { data: uni } = await admin
    .from("universities")
    .select("id,name")
    .eq("join_code", code.trim().toUpperCase())
    .maybeSingle();
  if (!uni)
    throw new Error("That university code was not recognised. Check it with your instructor.");
  const { data: profile } = await admin
    .from("profiles")
    .select("university_id")
    .eq("id", ctx.userId)
    .maybeSingle();
  if (profile?.university_id && profile.university_id !== uni.id)
    throw new Error(
      "Your account already belongs to a university. Ask your administrator to move you.",
    );
  const { error } = await admin
    .from("profiles")
    .update({ university_id: uni.id })
    .eq("id", ctx.userId);
  if (error) throw new Error("Could not join the university.");
  return uni;
}

export async function adminOverview(ctx: Ctx) {
  const uni = await requireAdmin(ctx);
  const [university, members, invitations] = await Promise.all([
    admin.from("universities").select("id,name,join_code").eq("id", uni).single(),
    admin
      .from("profiles")
      .select("id,display_name,email,academic_year")
      .eq("university_id", uni)
      .order("email")
      .limit(1000),
    admin
      .from("role_invitations")
      .select("id,email,role,created_at,accepted_at,revoked_at")
      .eq("university_id", uni)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  if (university.error || members.error || invitations.error)
    throw new Error("Could not load the university.");
  const ids = members.data.map((m) => m.id);
  const { data: roles } = ids.length
    ? await admin.from("user_roles").select("user_id,role").in("user_id", ids)
    : { data: [] };
  return {
    university: university.data,
    members: members.data.map((m) => ({
      ...m,
      roles: (roles ?? []).filter((r) => r.user_id === m.id).map((r) => r.role),
      self: m.id === ctx.userId,
    })),
    invitations: invitations.data,
  };
}

export async function inviteMember(ctx: Ctx, email: string, role: "doctor") {
  const uni = await requireAdmin(ctx);
  const address = email.trim().toLowerCase();
  const { data: existing } = await admin
    .from("profiles")
    .select("id,university_id")
    .eq("email", address)
    .maybeSingle();
  if (existing?.university_id && existing.university_id !== uni)
    throw new Error("That person already belongs to another university.");
  const { data: settings } = await admin
    .from("platform_settings")
    .select("invitation_expiry_days")
    .maybeSingle();
  const expires = new Date(
    Date.now() + (settings?.invitation_expiry_days ?? 14) * 86400_000,
  ).toISOString();
  const { data: row, error } = await admin
    .from("role_invitations")
    .insert({
      email: address,
      role,
      university_id: uni,
      invited_by: ctx.userId,
      expires_at: expires,
    })
    .select("id")
    .single();
  if (error)
    throw new Error(
      error.code === "23505"
        ? "There is already an open invitation for that email and role."
        : "Could not save the invitation.",
    );
  const mail = existing
    ? { sent: false, reason: "has_account" as const }
    : await sendInvitationEmail(address);
  if (mail.sent)
    await admin
      .from("role_invitations")
      .update({ email_sent_at: new Date().toISOString() })
      .eq("id", row.id);
  await audit({
    actor: ctx.userId,
    action: "invitation.created",
    targetType: "invitation",
    targetId: row.id,
    targetLabel: address,
    notes: `Role: ${role}`,
    details: { email_sent: mail.sent },
  });
  return { saved: true, hasAccount: Boolean(existing), mail };
}

export async function resendMemberInvitation(ctx: Ctx, id: string) {
  const uni = await requireAdmin(ctx);
  const { data: invitation } = await admin
    .from("role_invitations")
    .select("id,email,accepted_at,revoked_at")
    .eq("id", id)
    .eq("university_id", uni)
    .maybeSingle();
  if (!invitation || invitation.accepted_at || invitation.revoked_at)
    throw new Error("That invitation is no longer open.");
  const mail = await sendInvitationEmail(invitation.email);
  const { data: settings } = await admin
    .from("platform_settings")
    .select("invitation_expiry_days")
    .maybeSingle();
  const patch: { expires_at: string; email_sent_at?: string } = {
    expires_at: new Date(
      Date.now() + (settings?.invitation_expiry_days ?? 14) * 86400_000,
    ).toISOString(),
  };
  if (mail.sent) patch.email_sent_at = new Date().toISOString();
  await admin.from("role_invitations").update(patch).eq("id", id);
  await audit({
    actor: ctx.userId,
    action: "invitation.renewed",
    targetType: "invitation",
    targetId: id,
    targetLabel: invitation.email,
    details: { email_sent: mail.sent },
  });
  return { saved: true, mail };
}

export async function revokeInvitation(ctx: Ctx, id: string) {
  const uni = await requireAdmin(ctx);
  const { error } = await admin
    .from("role_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("university_id", uni)
    .is("accepted_at", null);
  if (error) throw new Error("Could not revoke the invitation.");
  return { saved: true };
}

export async function removeRole(ctx: Ctx, userId: string, role: "doctor") {
  const uni = await requireAdmin(ctx);
  const { data: target } = await admin
    .from("profiles")
    .select("university_id")
    .eq("id", userId)
    .maybeSingle();
  if (target?.university_id !== uni) throw new Error("That person is not in your university.");
  await revokeRole(
    userId,
    role,
    ctx.userId,
    "university administrator",
    "Removed by a university administrator",
  );
  await audit({
    actor: ctx.userId,
    action: "role.revoked",
    targetType: "user",
    targetId: userId,
    notes: `Role: ${role}`,
  });
  return { saved: true };
}

/**
 * Portraits and radiographs are either bundled app images or private files. A private file gets a
 * short-lived link only when it sits in the folder of the university that owns the case showing it.
 */
export async function mediaUrl(path: string, universityId: string | null | undefined) {
  if (!path || !mediaPathAllowed(path, universityId)) return "";
  if (path.startsWith("/")) return path;
  const { data } = await admin.storage.from("case-media").createSignedUrl(path, 600);
  return data?.signedUrl ?? "";
}

export async function renameUniversity(ctx: Ctx, name: string) {
  const uni = await requireAdmin(ctx);
  const { error } = await admin.from("universities").update({ name }).eq("id", uni);
  if (error) throw new Error("Could not rename the university.");
  return { saved: true };
}
