import { supabaseAdmin as admin } from "@/integrations/supabase/client.server";
import { type Ctx, requireSuperAdmin } from "./account.server";
import { invitationStatus, type UserTab } from "./clinical";
import { audit, grantRole, revokeRole, type Role } from "./provision.server";
import { sendInvitationEmail } from "./invitation-email.server";

const count = (r: { count: number | null }) => r.count ?? 0;
const head = { count: "exact" as const, head: true };
const esc = (q: string) => q.replace(/[%_,()\\]/g, " ").trim();

async function nameMap(ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map<string, string>();
  const { data } = await admin.from("profiles").select("id,display_name,email").in("id", unique);
  return new Map((data ?? []).map((p) => [p.id, p.display_name || p.email || "—"]));
}
async function idsWithRole(role: Role) {
  const { data } = await admin.from("user_roles").select("user_id").eq("role", role).limit(5000);
  return (data ?? []).map((r) => r.user_id);
}
async function profileOf(userId: string) {
  const { data } = await admin
    .from("profiles")
    .select("id,email,display_name,status,university_id")
    .eq("id", userId)
    .maybeSingle();
  if (!data) throw new Error("That account was not found.");
  return data;
}

/* ---------- Overview and analytics ---------- */

export async function overview(ctx: Ctx) {
  await requireSuperAdmin(ctx);
  const now = new Date().toISOString();
  const since = new Date(Date.now() - 14 * 86400_000).toISOString();
  const [
    students,
    doctors,
    admins,
    cases,
    published,
    pending,
    encounters,
    completed,
    invites,
    suspended,
    recent,
    activity,
  ] = await Promise.all([
    admin.from("user_roles").select("id", head).eq("role", "student"),
    admin.from("user_roles").select("id", head).eq("role", "doctor"),
    admin.from("user_roles").select("id", head).in("role", ["admin", "super_admin"]),
    admin.from("clinical_cases").select("id", head),
    admin.from("clinical_cases").select("id", head).eq("status", "Published"),
    admin.from("clinical_cases").select("id", head).eq("status", "Under Review"),
    admin.from("encounters").select("id", head).eq("is_preview", false),
    admin.from("encounters").select("id", head).eq("is_preview", false).eq("status", "Completed"),
    admin
      .from("role_invitations")
      .select("id", head)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", now),
    admin.from("profiles").select("id", head).eq("status", "suspended"),
    admin
      .from("audit_logs")
      .select("id,actor_id,action,target_label,notes,created_at")
      .order("created_at", { ascending: false })
      .order("id")
      .limit(8),
    admin
      .from("encounters")
      .select("created_at")
      .eq("is_preview", false)
      .gte("created_at", since)
      .order("created_at")
      .limit(5000),
  ]);
  const names = await nameMap((recent.data ?? []).map((r) => r.actor_id ?? ""));
  const days = new Map<string, number>();
  for (let d = 13; d >= 0; d--)
    days.set(new Date(Date.now() - d * 86400_000).toISOString().slice(0, 10), 0);
  for (const e of activity.data ?? []) {
    const k = e.created_at.slice(0, 10);
    if (days.has(k)) days.set(k, (days.get(k) ?? 0) + 1);
  }
  return {
    students: count(students),
    doctors: count(doctors),
    admins: count(admins),
    cases: count(cases),
    published: count(published),
    pendingReviews: count(pending),
    encounters: count(encounters),
    completed: count(completed),
    pendingInvitations: count(invites),
    suspended: count(suspended),
    recent: (recent.data ?? []).map((r) => ({
      ...r,
      actor: r.actor_id ? (names.get(r.actor_id) ?? "—") : "System",
    })),
    activity: [...days.entries()].map(([day, encounters]) => ({ day, encounters })),
  };
}

export async function analytics(ctx: Ctx) {
  await requireSuperAdmin(ctx);
  const [results, cases, unis, profiles] = await Promise.all([
    admin
      .from("assessment_results")
      .select("score,status,encounters!inner(case_id,is_preview,university_id)")
      .eq("encounters.is_preview", false)
      .limit(5000),
    admin.from("clinical_cases").select("id,specialty,status,university_id").limit(2000),
    admin.from("universities").select("id,name").order("name"),
    admin.from("profiles").select("university_id").limit(5000),
  ]);
  const specialtyOf = new Map((cases.data ?? []).map((c) => [c.id, c.specialty]));
  const bySpecialty = new Map<string, { total: number; n: number }>();
  const bands = [0, 0, 0, 0];
  let reviewed = 0;
  for (const r of results.data ?? []) {
    const e = Array.isArray(r.encounters) ? r.encounters[0] : r.encounters;
    const score = Number(r.score);
    const s = (e && specialtyOf.get(e.case_id)) || "Other";
    const b = bySpecialty.get(s) ?? { total: 0, n: 0 };
    b.total += score;
    b.n += 1;
    bySpecialty.set(s, b);
    bands[score >= 85 ? 3 : score >= 70 ? 2 : score >= 50 ? 1 : 0]! += 1;
    if (r.status === "Doctor Reviewed") reviewed += 1;
  }
  const statuses = new Map<string, number>();
  for (const c of cases.data ?? []) statuses.set(c.status, (statuses.get(c.status) ?? 0) + 1);
  return {
    assessments: results.data?.length ?? 0,
    reviewed,
    specialties: [...bySpecialty.entries()]
      .map(([specialty, v]) => ({
        specialty,
        average: Math.round((10 * v.total) / v.n) / 10,
        attempts: v.n,
      }))
      .sort((a, b) => b.attempts - a.attempts),
    bands: [
      { band: "0–49", count: bands[0]! },
      { band: "50–69", count: bands[1]! },
      { band: "70–84", count: bands[2]! },
      { band: "85–100", count: bands[3]! },
    ],
    caseStatuses: [...statuses.entries()].map(([status, n]) => ({ status, count: n })),
    universities: (unis.data ?? []).map((u) => ({
      name: u.name,
      members: (profiles.data ?? []).filter((p) => p.university_id === u.id).length,
      cases: (cases.data ?? []).filter((c) => c.university_id === u.id).length,
    })),
  };
}

/* ---------- Users ---------- */

const PAGE = 25;

export async function listUsers(ctx: Ctx, input: { tab: UserTab; q: string; page: number }) {
  await requireSuperAdmin(ctx);
  let query = admin
    .from("profiles")
    .select("id,display_name,email,status,university_id,created_at,last_login_at", {
      count: "exact",
    });
  if (input.tab === "suspended") query = query.eq("status", "suspended");
  if (input.tab === "students") query = query.in("id", await idsWithRole("student"));
  if (input.tab === "doctors") query = query.in("id", await idsWithRole("doctor"));
  if (input.tab === "admins")
    query = query.in("id", [
      ...(await idsWithRole("admin")),
      ...(await idsWithRole("super_admin")),
    ]);
  const q = esc(input.q);
  if (q) query = query.or(`display_name.ilike.%${q}%,email.ilike.%${q}%`);
  const from = Math.max(0, input.page - 1) * PAGE;
  const {
    data,
    error,
    count: total,
  } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE - 1);
  if (error) throw new Error("Could not load the users.");
  const ids = data.map((p) => p.id);
  const [{ data: roles }, { data: unis }] = await Promise.all([
    ids.length
      ? admin.from("user_roles").select("user_id,role").in("user_id", ids)
      : Promise.resolve({ data: [] }),
    admin.from("universities").select("id,name"),
  ]);
  const uni = new Map((unis ?? []).map((u) => [u.id, u.name]));
  return {
    total: total ?? 0,
    pageSize: PAGE,
    users: data.map((p) => ({
      ...p,
      university: p.university_id ? (uni.get(p.university_id) ?? "") : "",
      roles: (roles ?? []).filter((r) => r.user_id === p.id).map((r) => r.role),
      self: p.id === ctx.userId,
    })),
  };
}

export async function userDetail(ctx: Ctx, userId: string) {
  await requireSuperAdmin(ctx);
  const { data: profile } = await admin
    .from("profiles")
    .select(
      "id,display_name,email,status,status_reason,status_changed_at,university_id,academic_year,created_at,last_login_at",
    )
    .eq("id", userId)
    .maybeSingle();
  if (!profile) throw new Error("That account was not found.");
  const [roles, history, asDoctor, asStudent, groups, encounters, logs, settings, uni, authored] =
    await Promise.all([
      admin.from("user_roles").select("role").eq("user_id", userId),
      admin
        .from("role_history")
        .select("id,role,change,actor_id,source,reason,created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("doctor_students")
        .select("id,student_id,created_at")
        .eq("doctor_id", userId)
        .is("ended_at", null)
        .limit(500),
      admin
        .from("doctor_students")
        .select("id,doctor_id,created_at,ended_at")
        .eq("student_id", userId)
        .order("created_at", { ascending: false })
        .limit(100),
      admin
        .from("clinical_group_members")
        .select("member_role,clinical_groups(id,name)")
        .eq("user_id", userId)
        .limit(100),
      admin
        .from("encounters")
        .select("id,title,status,created_at,assessment_results(score)")
        .eq("user_id", userId)
        .eq("is_preview", false)
        .order("created_at", { ascending: false })
        .limit(200),
      admin
        .from("audit_logs")
        .select("id,actor_id,action,target_label,notes,created_at")
        .or(`actor_id.eq.${userId},target_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(30),
      admin
        .from("doctor_settings")
        .select("specialties,can_view_all_students,can_publish_cases,can_review_assessments")
        .eq("doctor_id", userId)
        .maybeSingle(),
      profile.university_id
        ? admin.from("universities").select("name").eq("id", profile.university_id).maybeSingle()
        : Promise.resolve({ data: null }),
      admin
        .from("clinical_cases")
        .select("id,title,status,updated_at")
        .eq("created_by", userId)
        .order("updated_at", { ascending: false })
        .limit(200),
    ]);
  const names = await nameMap([
    ...(history.data ?? []).map((h) => h.actor_id ?? ""),
    ...(asDoctor.data ?? []).map((a) => a.student_id),
    ...(asStudent.data ?? []).map((a) => a.doctor_id),
    ...(logs.data ?? []).map((l) => l.actor_id ?? ""),
  ]);
  const who = (id: string | null) => (id ? (names.get(id) ?? "—") : "System");
  const scores = (encounters.data ?? []).flatMap((e) => {
    const a = Array.isArray(e.assessment_results) ? e.assessment_results[0] : e.assessment_results;
    return a ? [Number(a.score)] : [];
  });
  return {
    profile: { ...profile, university: uni.data?.name ?? "" },
    self: userId === ctx.userId,
    roles: (roles.data ?? []).map((r) => r.role),
    history: (history.data ?? []).map((h) => ({ ...h, actor: who(h.actor_id) })),
    students: (asDoctor.data ?? []).map((a) => ({
      id: a.id,
      userId: a.student_id,
      name: who(a.student_id),
      since: a.created_at,
    })),
    doctors: (asStudent.data ?? []).map((a) => ({
      id: a.id,
      userId: a.doctor_id,
      name: who(a.doctor_id),
      since: a.created_at,
      ended_at: a.ended_at,
    })),
    groups: (groups.data ?? []).flatMap((g) => {
      const c = Array.isArray(g.clinical_groups) ? g.clinical_groups[0] : g.clinical_groups;
      return c ? [{ id: c.id, name: c.name, role: g.member_role }] : [];
    }),
    activity: {
      encounters: encounters.data?.length ?? 0,
      completed: (encounters.data ?? []).filter((e) => e.status === "Completed").length,
      average: scores.length
        ? Math.round((10 * scores.reduce((a, b) => a + b, 0)) / scores.length) / 10
        : null,
      latest: (encounters.data ?? [])
        .slice(0, 5)
        .map((e) => ({ id: e.id, title: e.title, status: e.status, created_at: e.created_at })),
    },
    cases: authored.data ?? [],
    logs: (logs.data ?? []).map((l) => ({ ...l, actor: who(l.actor_id) })),
    settings: settings.data,
  };
}

export async function setStatus(
  ctx: Ctx,
  input: { userId: string; status: "active" | "suspended"; reason: string },
) {
  await requireSuperAdmin(ctx);
  if (input.userId === ctx.userId) throw new Error("You cannot suspend your own account.");
  const target = await profileOf(input.userId);
  if (target.status === input.status) return { saved: true, signedOut: false };
  const { error } = await admin
    .from("profiles")
    .update({
      status: input.status,
      status_reason: input.reason,
      status_changed_at: new Date().toISOString(),
    })
    .eq("id", input.userId);
  if (error) throw new Error("Could not change the account status.");
  await audit({
    actor: ctx.userId,
    action: input.status === "suspended" ? "account.suspended" : "account.reactivated",
    targetType: "user",
    targetId: input.userId,
    targetLabel: target.email,
    notes: input.reason,
  });
  // A suspended account can no longer sign in or renew its session; reactivating lifts the block.
  let blocked = true;
  try {
    const result = await admin.auth.admin.updateUserById(input.userId, {
      ban_duration: input.status === "suspended" ? "876000h" : "none",
    });
    if (result.error) throw result.error;
  } catch (failure) {
    blocked = false;
    console.error(
      "[admin] could not update sign-in access",
      failure instanceof Error ? failure.message : failure,
    );
  }
  const signedOut = input.status === "suspended" && blocked;
  return { saved: true, signedOut };
}

export async function changeRole(
  ctx: Ctx,
  input: { userId: string; role: Role; grant: boolean; reason: string },
) {
  await requireSuperAdmin(ctx);
  const target = await profileOf(input.userId);
  if (input.userId === ctx.userId && input.role === "super_admin" && !input.grant)
    throw new Error("You cannot remove your own Super Admin role.");
  if (input.grant && target.status === "suspended")
    throw new Error("Reactivate the account before assigning a role.");
  const changed = input.grant
    ? await grantRole(input.userId, input.role, ctx.userId, "super admin", input.reason)
    : await revokeRole(input.userId, input.role, ctx.userId, "super admin", input.reason);
  if (changed)
    await audit({
      actor: ctx.userId,
      action: input.grant ? "role.granted" : "role.revoked",
      targetType: "user",
      targetId: input.userId,
      targetLabel: target.email,
      notes: `Role: ${input.role}. ${input.reason}`,
    });
  return { saved: true };
}

export async function moveUniversity(ctx: Ctx, input: { userId: string; universityId: string }) {
  await requireSuperAdmin(ctx);
  const target = await profileOf(input.userId);
  const { data: uni } = await admin
    .from("universities")
    .select("id,name")
    .eq("id", input.universityId)
    .maybeSingle();
  if (!uni) throw new Error("That university was not found.");
  const { error } = await admin
    .from("profiles")
    .update({ university_id: uni.id })
    .eq("id", input.userId);
  if (error) throw new Error("Could not move the account.");
  await audit({
    actor: ctx.userId,
    action: "account.moved",
    targetType: "user",
    targetId: input.userId,
    targetLabel: target.email,
    notes: `University: ${uni.name}`,
  });
  return { saved: true };
}

/* ---------- Invitations ---------- */

export async function listInvitations(ctx: Ctx) {
  await requireSuperAdmin(ctx);
  const { data, error } = await admin
    .from("role_invitations")
    .select(
      "id,email,role,university_id,invited_by,created_at,accepted_at,revoked_at,expires_at,email_sent_at,note",
    )
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error("Could not load the invitations.");
  const names = await nameMap(data.map((i) => i.invited_by ?? ""));
  return data.map((i) => ({
    ...i,
    status: invitationStatus(i),
    inviter: i.invited_by ? (names.get(i.invited_by) ?? "—") : "Initial setup",
  }));
}

export async function invite(
  ctx: Ctx,
  input: {
    email: string;
    role: "student" | "doctor" | "admin";
    universityId: string;
    note: string;
  },
) {
  await requireSuperAdmin(ctx);
  const email = input.email.trim().toLowerCase();
  const { data: uni } = await admin
    .from("universities")
    .select("id")
    .eq("id", input.universityId)
    .maybeSingle();
  if (!uni) throw new Error("Choose a university.");
  const { data: existing } = await admin
    .from("profiles")
    .select("id,display_name")
    .eq("email", email)
    .maybeSingle();
  // An address that already has an account is never invited again: the Super Admin assigns the role to that account instead.
  if (existing)
    return {
      saved: false as const,
      existing: { userId: existing.id, name: existing.display_name || email },
    };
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
      email,
      role: input.role,
      university_id: uni.id,
      invited_by: ctx.userId,
      note: input.note,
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
  const mail = await sendInvitationEmail(email);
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
    targetLabel: email,
    notes: `Role: ${input.role}. ${input.note}`.trim(),
    details: { email_sent: mail.sent },
  });
  return { saved: true as const, mail };
}

export async function resendInvitation(ctx: Ctx, id: string) {
  await requireSuperAdmin(ctx);
  const { data: inv } = await admin
    .from("role_invitations")
    .select("id,email,accepted_at,revoked_at")
    .eq("id", id)
    .maybeSingle();
  if (!inv || inv.accepted_at || inv.revoked_at)
    throw new Error("That invitation is no longer open.");
  const { data: settings } = await admin
    .from("platform_settings")
    .select("invitation_expiry_days")
    .maybeSingle();
  const mail = await sendInvitationEmail(inv.email);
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
    targetLabel: inv.email,
    details: { email_sent: mail.sent },
  });
  return { saved: true, mail };
}

export async function revokeInvitation(ctx: Ctx, id: string) {
  await requireSuperAdmin(ctx);
  const { data, error } = await admin
    .from("role_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .select("email");
  if (error) throw new Error("Could not revoke the invitation.");
  if (data[0])
    await audit({
      actor: ctx.userId,
      action: "invitation.revoked",
      targetType: "invitation",
      targetId: id,
      targetLabel: data[0].email,
    });
  return { saved: true };
}

/* ---------- Doctors ---------- */

export async function listDoctors(ctx: Ctx) {
  await requireSuperAdmin(ctx);
  const ids = await idsWithRole("doctor");
  const [profiles, invitations, links, cases, settings, unis] = await Promise.all([
    ids.length
      ? admin
          .from("profiles")
          .select("id,display_name,email,status,university_id,last_login_at,created_at")
          .in("id", ids)
      : Promise.resolve({ data: [] }),
    admin
      .from("role_invitations")
      .select("id,email,university_id,created_at,accepted_at,revoked_at,expires_at,email_sent_at")
      .eq("role", "doctor")
      .is("accepted_at", null)
      .is("revoked_at", null)
      .order("created_at"),
    admin.from("doctor_students").select("doctor_id").is("ended_at", null).limit(5000),
    admin.from("clinical_cases").select("created_by,status").limit(5000),
    admin.from("doctor_settings").select("doctor_id,specialties"),
    admin.from("universities").select("id,name"),
  ]);
  const uni = new Map((unis.data ?? []).map((u) => [u.id, u.name]));
  const spec = new Map((settings.data ?? []).map((s) => [s.doctor_id, s.specialties]));
  const active = (profiles.data ?? []).map((p) => {
    const mine = (cases.data ?? []).filter((c) => c.created_by === p.id);
    return {
      key: p.id,
      userId: p.id as string | null,
      invitationId: null as string | null,
      name: p.display_name,
      email: p.email,
      status: p.status === "suspended" ? ("suspended" as const) : ("active" as const),
      university: p.university_id ? (uni.get(p.university_id) ?? "") : "",
      specialties: spec.get(p.id) ?? "",
      last_login_at: p.last_login_at as string | null,
      since: p.created_at,
      emailSent: true,
      students: (links.data ?? []).filter((l) => l.doctor_id === p.id).length,
      cases: mine.length,
      awaiting: mine.filter((c) => c.status === "Under Review").length,
      published: mine.filter((c) => c.status === "Published").length,
    };
  });
  const pending = (invitations.data ?? []).map((i) => ({
    key: i.id,
    userId: null as string | null,
    invitationId: i.id as string | null,
    name: "",
    email: i.email,
    status:
      invitationStatus(i) === "expired"
        ? ("invitation_expired" as const)
        : ("invitation_pending" as const),
    university: i.university_id ? (uni.get(i.university_id) ?? "") : "",
    specialties: "",
    last_login_at: null as string | null,
    since: i.created_at,
    emailSent: Boolean(i.email_sent_at),
    students: 0,
    cases: 0,
    awaiting: 0,
    published: 0,
  }));
  return [...active.sort((a, b) => a.email.localeCompare(b.email)), ...pending];
}

export async function saveDoctorSettings(
  ctx: Ctx,
  input: {
    doctorId: string;
    specialties: string;
    can_view_all_students: boolean;
    can_publish_cases: boolean;
    can_review_assessments: boolean;
  },
) {
  await requireSuperAdmin(ctx);
  const target = await profileOf(input.doctorId);
  const { doctorId, ...values } = input;
  const { error } = await admin.from("doctor_settings").upsert(
    {
      doctor_id: doctorId,
      ...values,
      updated_by: ctx.userId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "doctor_id" },
  );
  if (error) throw new Error("Could not save the permissions.");
  await audit({
    actor: ctx.userId,
    action: "doctor.permissions_changed",
    targetType: "user",
    targetId: doctorId,
    targetLabel: target.email,
    details: values,
  });
  return { saved: true };
}

/* ---------- Doctor–student assignments ---------- */

async function hasRole(userId: string, roles: Role[]) {
  const { count: n } = await admin
    .from("user_roles")
    .select("id", head)
    .eq("user_id", userId)
    .in("role", roles);
  return (n ?? 0) > 0;
}

export async function assignmentBoard(ctx: Ctx) {
  await requireSuperAdmin(ctx);
  const [doctorIds, studentIds, links] = await Promise.all([
    idsWithRole("doctor"),
    idsWithRole("student"),
    admin
      .from("doctor_students")
      .select("id,doctor_id,student_id,created_at")
      .is("ended_at", null)
      .order("created_at", { ascending: false })
      .limit(5000),
  ]);
  const everyone = [...new Set([...doctorIds, ...studentIds])];
  const { data: people } = everyone.length
    ? await admin
        .from("profiles")
        .select("id,display_name,email,status")
        .in("id", everyone)
        .order("email")
        .limit(5000)
    : { data: [] };
  const person = (id: string) => {
    const p = (people ?? []).find((x) => x.id === id);
    return {
      id,
      name: p?.display_name || p?.email || "—",
      email: p?.email ?? "",
      suspended: p?.status === "suspended",
    };
  };
  return {
    doctors: doctorIds.map(person).sort((a, b) => a.name.localeCompare(b.name)),
    students: studentIds.map(person).sort((a, b) => a.name.localeCompare(b.name)),
    links: (links.data ?? []).map((l) => ({
      id: l.id,
      doctor: person(l.doctor_id),
      student: person(l.student_id),
      since: l.created_at,
    })),
  };
}

export async function assignStudent(
  ctx: Ctx,
  input: { doctorId: string; studentId: string; note: string },
) {
  await requireSuperAdmin(ctx);
  if (input.doctorId === input.studentId) throw new Error("Choose two different people.");
  const [doctor, student] = await Promise.all([
    profileOf(input.doctorId),
    profileOf(input.studentId),
  ]);
  if (!(await hasRole(input.doctorId, ["doctor"])))
    throw new Error("That account is not a doctor.");
  if (!(await hasRole(input.studentId, ["student"])))
    throw new Error("That account is not a student.");
  const { error } = await admin.from("doctor_students").insert({
    doctor_id: input.doctorId,
    student_id: input.studentId,
    assigned_by: ctx.userId,
    note: input.note,
  });
  if (error)
    throw new Error(
      error.code === "23505"
        ? "That student is already assigned to this doctor."
        : "Could not save the assignment.",
    );
  await audit({
    actor: ctx.userId,
    action: "assignment.created",
    targetType: "user",
    targetId: input.studentId,
    targetLabel: student.email,
    notes: `Assigned to ${doctor.email}. ${input.note}`.trim(),
    details: { doctor: input.doctorId },
  });
  return { saved: true };
}

/** Ends the link but keeps the row and every clinical record, so history survives reassignment. */
export async function endAssignment(ctx: Ctx, id: string, note = "") {
  await requireSuperAdmin(ctx);
  const { data, error } = await admin
    .from("doctor_students")
    .update({ ended_at: new Date().toISOString(), ended_by: ctx.userId })
    .eq("id", id)
    .is("ended_at", null)
    .select("doctor_id,student_id");
  if (error) throw new Error("Could not remove the assignment.");
  const row = data[0];
  if (row) {
    const names = await nameMap([row.doctor_id, row.student_id]);
    await audit({
      actor: ctx.userId,
      action: "assignment.ended",
      targetType: "user",
      targetId: row.student_id,
      targetLabel: names.get(row.student_id) ?? "",
      notes: `Removed from ${names.get(row.doctor_id) ?? "doctor"}. ${note}`.trim(),
      details: { doctor: row.doctor_id },
    });
  }
  return { saved: true };
}

export async function transferStudent(
  ctx: Ctx,
  input: { assignmentId: string; toDoctorId: string },
) {
  await requireSuperAdmin(ctx);
  const { data: link } = await admin
    .from("doctor_students")
    .select("id,doctor_id,student_id")
    .eq("id", input.assignmentId)
    .is("ended_at", null)
    .maybeSingle();
  if (!link) throw new Error("That assignment is no longer active.");
  if (link.doctor_id === input.toDoctorId)
    throw new Error("The student is already with that doctor.");
  await assignStudent(ctx, {
    doctorId: input.toDoctorId,
    studentId: link.student_id,
    note: "Transfer",
  });
  await endAssignment(ctx, link.id, "Transfer");
  return { saved: true };
}

/* ---------- Clinical groups ---------- */

export async function listGroups(ctx: Ctx) {
  await requireSuperAdmin(ctx);
  const [groups, members, unis] = await Promise.all([
    admin
      .from("clinical_groups")
      .select("id,name,description,university_id,created_at,archived_at")
      .order("created_at", { ascending: false })
      .limit(500),
    admin.from("clinical_group_members").select("group_id,user_id,member_role").limit(10000),
    admin.from("universities").select("id,name").order("name"),
  ]);
  if (groups.error) throw new Error("Could not load the groups.");
  const names = await nameMap((members.data ?? []).map((m) => m.user_id));
  const uni = new Map((unis.data ?? []).map((u) => [u.id, u.name]));
  return {
    universities: unis.data ?? [],
    groups: groups.data.map((g) => ({
      ...g,
      university: uni.get(g.university_id) ?? "",
      members: (members.data ?? [])
        .filter((m) => m.group_id === g.id)
        .map((m) => ({
          userId: m.user_id,
          role: m.member_role,
          name: names.get(m.user_id) ?? "—",
        })),
    })),
  };
}

export async function saveGroup(
  ctx: Ctx,
  input: { id: string | null; name: string; description: string; universityId: string },
) {
  await requireSuperAdmin(ctx);
  if (input.id) {
    const { error } = await admin
      .from("clinical_groups")
      .update({ name: input.name, description: input.description })
      .eq("id", input.id);
    if (error) throw new Error("Could not save the group.");
  } else {
    const { error } = await admin.from("clinical_groups").insert({
      name: input.name,
      description: input.description,
      university_id: input.universityId,
      created_by: ctx.userId,
    });
    if (error) throw new Error("Could not create the group.");
  }
  await audit({
    actor: ctx.userId,
    action: input.id ? "group.updated" : "group.created",
    targetType: "group",
    targetId: input.id ?? "",
    targetLabel: input.name,
  });
  return { saved: true };
}

export async function setGroupMember(
  ctx: Ctx,
  input: { groupId: string; userId: string; add: boolean },
) {
  await requireSuperAdmin(ctx);
  const { data: group } = await admin
    .from("clinical_groups")
    .select("id,name")
    .eq("id", input.groupId)
    .maybeSingle();
  if (!group) throw new Error("That group was not found.");
  const target = await profileOf(input.userId);
  if (input.add) {
    const role = (await hasRole(input.userId, ["doctor"]))
      ? "doctor"
      : (await hasRole(input.userId, ["student"]))
        ? "student"
        : null;
    if (!role) throw new Error("Only doctors and students can join a clinical group.");
    const { error } = await admin
      .from("clinical_group_members")
      .upsert(
        { group_id: group.id, user_id: input.userId, member_role: role, added_by: ctx.userId },
        { onConflict: "group_id,user_id" },
      );
    if (error) throw new Error("Could not add the member.");
  } else {
    const { error } = await admin
      .from("clinical_group_members")
      .delete()
      .eq("group_id", group.id)
      .eq("user_id", input.userId);
    if (error) throw new Error("Could not remove the member.");
  }
  await audit({
    actor: ctx.userId,
    action: input.add ? "group.member_added" : "group.member_removed",
    targetType: "user",
    targetId: input.userId,
    targetLabel: target.email,
    notes: `Group: ${group.name}`,
  });
  return { saved: true };
}

/* ---------- Universities, audit log, settings ---------- */

export async function listUniversities(ctx: Ctx) {
  await requireSuperAdmin(ctx);
  const [unis, profiles, cases] = await Promise.all([
    admin.from("universities").select("id,name,join_code,created_at").order("name"),
    admin.from("profiles").select("university_id").limit(10000),
    admin.from("clinical_cases").select("university_id").limit(5000),
  ]);
  if (unis.error) throw new Error("Could not load the universities.");
  return unis.data.map((u) => ({
    ...u,
    members: (profiles.data ?? []).filter((p) => p.university_id === u.id).length,
    cases: (cases.data ?? []).filter((c) => c.university_id === u.id).length,
  }));
}

export async function saveUniversity(ctx: Ctx, input: { id: string | null; name: string }) {
  await requireSuperAdmin(ctx);
  const { error } = input.id
    ? await admin.from("universities").update({ name: input.name }).eq("id", input.id)
    : await admin.from("universities").insert({ name: input.name, created_by: ctx.userId });
  if (error) throw new Error("Could not save the university.");
  await audit({
    actor: ctx.userId,
    action: input.id ? "university.renamed" : "university.created",
    targetType: "university",
    targetId: input.id ?? "",
    targetLabel: input.name,
  });
  return { saved: true };
}

export async function auditLog(ctx: Ctx, input: { q: string; page: number }) {
  await requireSuperAdmin(ctx);
  const size = 40;
  let query = admin
    .from("audit_logs")
    .select("id,actor_id,action,target_type,target_id,target_label,notes,created_at", {
      count: "exact",
    });
  const q = esc(input.q);
  if (q) query = query.or(`action.ilike.%${q}%,target_label.ilike.%${q}%,notes.ilike.%${q}%`);
  const from = Math.max(0, input.page - 1) * size;
  const {
    data,
    error,
    count: total,
  } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + size - 1);
  if (error) throw new Error("Could not load the audit log.");
  const names = await nameMap(data.map((l) => l.actor_id ?? ""));
  return {
    total: total ?? 0,
    pageSize: size,
    entries: data.map((l) => ({
      ...l,
      actor: l.actor_id ? (names.get(l.actor_id) ?? "—") : "System",
    })),
  };
}

export async function getSettings(ctx: Ctx) {
  await requireSuperAdmin(ctx);
  const { data } = await admin
    .from("platform_settings")
    .select("student_signup_open,invitation_expiry_days,updated_at")
    .maybeSingle();
  return (
    data ?? {
      student_signup_open: true,
      invitation_expiry_days: 14,
      updated_at: new Date().toISOString(),
    }
  );
}

export async function saveSettings(
  ctx: Ctx,
  input: { student_signup_open: boolean; invitation_expiry_days: number },
) {
  await requireSuperAdmin(ctx);
  const { error } = await admin
    .from("platform_settings")
    .upsert(
      { id: true, ...input, updated_by: ctx.userId, updated_at: new Date().toISOString() },
      { onConflict: "id" },
    );
  if (error) throw new Error("Could not save the settings.");
  await audit({
    actor: ctx.userId,
    action: "settings.changed",
    targetType: "settings",
    targetLabel: "Platform settings",
    details: input,
  });
  return { saved: true };
}
