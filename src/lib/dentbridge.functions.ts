import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "./cloud-auth.middleware";
import { requireAccount } from "./account-middleware";
import * as account from "./account.server";
import * as encounters from "./encounter.server";
import * as casework from "./casework.server";
import * as sa from "./admin.server";
import * as doc from "./doctor.server";
import * as handover from "./handover.server";
import * as caseSearch from "./case-search.server";
import { HANDOVER_MAX, HANDOVER_MIN, handoverSummarySchema } from "./handover";
import { AiError } from "./clinical-ai.server";
import { studyRequestSchema } from "./assistant-attachments";
import {
  SYMPTOM_QUERY_MAX,
  SYMPTOM_QUERY_MIN,
  CASE_TYPES,
  CLINICAL_RATINGS,
  DIFFICULTIES,
  LANGS,
  MODES,
  SPECIALTIES,
  USER_TABS,
  WORK_KINDS,
  casePayloadSchema,
  submissionDraftSchema,
} from "./clinical";

const id = z.object({ id: z.string().uuid() });
const lang = z.enum(LANGS);
type Result<T> = ({ ok: true } & T) | { ok: false; error: string };
/** AI outages are an expected, recoverable state: report them as data so the screen can explain and keep the student's work. */
async function recoverable<T extends object>(run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, ...(await run()) };
  } catch (error) {
    if (error instanceof AiError) return { ok: false, error: error.message };
    throw error;
  }
}

/* Account */
export const syncAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) => account.loadAccount(context));
export const joinUniversity = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ code: z.string().trim().min(4).max(20) }))
  .handler(({ data, context }) => account.joinUniversity(context, data.code));
export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => account.adminOverview(context));
export const inviteMember = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ email: z.string().trim().email().max(255), role: z.enum(["doctor"]) }))
  .handler(({ data, context }) => account.inviteMember(context, data.email, data.role));
export const resendMemberInvitation = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => account.resendMemberInvitation(context, data.id));
export const revokeInvitation = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => account.revokeInvitation(context, data.id));
export const removeRole = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ userId: z.string().uuid(), role: z.enum(["doctor"]) }))
  .handler(({ data, context }) => account.removeRole(context, data.userId, data.role));

/* Student */
export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => encounters.studentDashboard(context));
export const findCasesBySymptoms = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({ description: z.string().trim().min(SYMPTOM_QUERY_MIN).max(SYMPTOM_QUERY_MAX) }),
  )
  .handler(({ data, context }) =>
    recoverable(() => caseSearch.findCasesBySymptoms(context, data.description)),
  );
export const startEncounter = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      caseId: z.string().uuid(),
      lang,
      preview: z.boolean().default(false),
      mode: z.enum(MODES).default("Independent"),
    }),
  )
  .handler(({ data, context }) => encounters.startEncounter(context, data));
export const getEncounter = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => encounters.encounterView(context, data.id));
export const sendPatientMessage = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ id: z.string().uuid(), question: z.string().trim().min(1).max(1500) }))
  .handler(({ data, context }) => recoverable(() => encounters.sendMessage(context, data)));
export const requestExamination = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ id: z.string().uuid(), examination: z.string().min(1).max(40) }))
  .handler(({ data, context }) => encounters.requestExamination(context, data));
export const requestHint = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ id: z.string().uuid(), question: z.string().trim().max(600).default("") }))
  .handler(({ data, context }) => recoverable(() => encounters.requestHint(context, data)));
export const saveExamNote = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({ id: z.string().uuid(), actionId: z.string().uuid(), note: z.string().max(2000) }),
  )
  .handler(({ data, context }) => encounters.saveExamNote(context, data));
export const saveNotes = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ id: z.string().uuid(), notes: z.string().max(20000) }))
  .handler(({ data, context }) => encounters.saveNotes(context, data));
export const setEncounterLanguage = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ id: z.string().uuid(), lang }))
  .handler(({ data, context }) => encounters.setLanguage(context, data));
export const endInterview = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => encounters.endInterview(context, data.id));
export const saveSubmissionDraft = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ id: z.string().uuid(), data: submissionDraftSchema }))
  .handler(({ data, context }) => encounters.saveDraft(context, data));
export const submitEncounter = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ id: z.string().uuid(), data: submissionDraftSchema }))
  .handler(({ data, context }) => recoverable(() => encounters.submitEncounter(context, data)));
export const speakMessage = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ id: z.string().uuid(), messageId: z.string().uuid() }))
  .handler(({ data, context }) => recoverable(() => encounters.speakMessage(context, data)));
export const transcribeVoice = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator((input) => {
    if (!(input instanceof FormData)) throw new Error("Expected a recording.");
    const file = input.get("file");
    if (
      !(file instanceof Blob) ||
      file.size === 0 ||
      file.size > 15 * 1024 * 1024 ||
      !/^audio\//.test(file.type)
    )
      throw new Error(
        "Choose an audio recording under 15 MB / اختر تسجيلًا صوتيًا أقل من 15 ميغابايت.",
      );
    return { file, lang: lang.parse(input.get("lang")) };
  })
  .handler(({ data }) => recoverable(() => encounters.transcribeVoice(data.file, data.lang)));

/* Doctor */
export const getDoctorDashboard = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => casework.doctorDashboard(context));
export const getCaseEditor = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => casework.caseEditor(context, data.id));
export const saveCase = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ id: z.string().uuid().nullable(), payload: casePayloadSchema }))
  .handler(({ data, context }) => casework.saveCase(context, data.id, data.payload));
export const transitionCase = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      id: z.string().uuid(),
      version: z.number().int().positive(),
      action: z.enum(["submit", "request_revision", "approve", "publish", "unpublish"]),
      note: z.string().max(5000),
    }),
  )
  .handler(({ data, context }) => casework.transitionCase(context, data));
export const generateCaseDraft = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      brief: z.string().trim().min(10).max(1500),
      specialty: z.enum(SPECIALTIES).default("Endodontics"),
      difficulty: z.enum(DIFFICULTIES).default("Intermediate"),
      caseType: z.enum(CASE_TYPES).default("Routine consultation"),
    }),
  )
  .handler(({ data, context }) => recoverable(() => casework.generateDraft(context, data)));
export const adjustAssessment = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      assessmentId: z.string().uuid(),
      key: z.string().min(1).max(40),
      score: z.number().min(0).max(100),
      reason: z.string().trim().min(5).max(2000),
    }),
  )
  .handler(({ data, context }) => casework.adjustAssessment(context, data));
export const rateAssessment = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      assessmentId: z.string().uuid(),
      rating: z.enum(CLINICAL_RATINGS).nullable(),
      note: z.string().max(2000),
    }),
  )
  .handler(({ data, context }) => casework.rateAssessment(context, data));
export const renameUniversity = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ name: z.string().trim().min(2).max(120) }))
  .handler(({ data, context }) => account.renameUniversity(context, data.name));

/* Super Admin: every function checks the role as the caller before doing anything. */
const uuid = z.string().uuid();
const reason = z.string().trim().max(1000);
const role = z.enum(["student", "doctor", "admin", "super_admin"]);
export const getAdminHome = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => sa.overview(context));
export const getAnalytics = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => sa.analytics(context));
export const listUsers = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .validator(
    z.object({
      tab: z.enum(USER_TABS),
      q: z.string().max(100),
      page: z.number().int().min(1).max(10000),
    }),
  )
  .handler(({ data, context }) => sa.listUsers(context, data));
export const getUserDetail = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => sa.userDetail(context, data.id));
export const setAccountStatus = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({ userId: uuid, status: z.enum(["active", "suspended"]), reason: reason.min(3) }),
  )
  .handler(({ data, context }) => sa.setStatus(context, data));
export const changeUserRole = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ userId: uuid, role, grant: z.boolean(), reason: reason.min(3) }))
  .handler(({ data, context }) => sa.changeRole(context, data));
export const moveUserUniversity = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ userId: uuid, universityId: uuid }))
  .handler(({ data, context }) => sa.moveUniversity(context, data));
export const listInvitations = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => sa.listInvitations(context));
export const inviteUser = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      email: z.string().trim().email().max(255),
      role: z.enum(["student", "doctor", "admin"]),
      universityId: uuid,
      note: reason,
    }),
  )
  .handler(({ data, context }) => sa.invite(context, data));
export const resendInvitation = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => sa.resendInvitation(context, data.id));
export const revokeUserInvitation = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => sa.revokeInvitation(context, data.id));
export const listDoctors = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => sa.listDoctors(context));
export const saveDoctorSettings = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      doctorId: uuid,
      specialties: z.string().trim().max(500),
      can_view_all_students: z.boolean(),
      can_publish_cases: z.boolean(),
      can_review_assessments: z.boolean(),
    }),
  )
  .handler(({ data, context }) => sa.saveDoctorSettings(context, data));
export const getAssignmentBoard = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => sa.assignmentBoard(context));
export const assignStudent = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ doctorId: uuid, studentId: uuid, note: reason }))
  .handler(({ data, context }) => sa.assignStudent(context, data));
export const endStudentAssignment = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => sa.endAssignment(context, data.id));
export const transferStudent = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ assignmentId: uuid, toDoctorId: uuid }))
  .handler(({ data, context }) => sa.transferStudent(context, data));
export const listGroups = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => sa.listGroups(context));
export const saveGroup = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      id: uuid.nullable(),
      name: z.string().trim().min(2).max(120),
      description: z.string().trim().max(500),
      universityId: uuid,
    }),
  )
  .handler(({ data, context }) => sa.saveGroup(context, data));
export const setGroupMember = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ groupId: uuid, userId: uuid, add: z.boolean() }))
  .handler(({ data, context }) => sa.setGroupMember(context, data));
export const listUniversities = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => sa.listUniversities(context));
export const saveUniversity = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ id: uuid.nullable(), name: z.string().trim().min(2).max(120) }))
  .handler(({ data, context }) => sa.saveUniversity(context, data));
export const getAuditLog = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .validator(z.object({ q: z.string().max(100), page: z.number().int().min(1).max(10000) }))
  .handler(({ data, context }) => sa.auditLog(context, data));
export const getPlatformSettings = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => sa.getSettings(context));
export const savePlatformSettings = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      student_signup_open: z.boolean(),
      invitation_expiry_days: z.number().int().min(1).max(90),
    }),
  )
  .handler(({ data, context }) => sa.saveSettings(context, data));

/* Doctor: students, groups, assignments, feedback */
export const getMyStudents = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => doc.myStudents(context));
export const getStudentDetail = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => doc.studentDetail(context, data.id));
export const addStudentFeedback = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      studentId: uuid,
      encounterId: uuid.nullable(),
      body: z.string().trim().min(3).max(4000),
    }),
  )
  .handler(({ data, context }) => doc.addFeedback(context, data));
export const getMyGroups = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => doc.myGroups(context));
export const getMyAssignments = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => doc.myAssignments(context));
export const createAssignment = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      kind: z.enum(WORK_KINDS),
      title: z.string().trim().min(3).max(160),
      instructions: z.string().trim().max(4000),
      caseId: uuid.nullable(),
      groupId: uuid.nullable(),
      studentId: uuid.nullable(),
      dueAt: z.string().datetime().nullable(),
    }),
  )
  .handler(({ data, context }) => doc.createAssignment(context, data));
export const archiveAssignment = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => doc.archiveAssignment(context, data.id));

/* Student: groups, assignments, feedback, study assistant */
export const getMyLearning = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => doc.myLearning(context));
export const askStudyAssistant = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(studyRequestSchema)
  .handler(({ data, context }) => recoverable(() => doc.studyAssistant(context, data)));

/* Clinical handover (clinicians only; the role and university are checked on the server for every call) */
export const summariseHandover = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      notes: z.string().trim().min(HANDOVER_MIN).max(HANDOVER_MAX),
      lang,
      deidentified: z.literal(true),
    }),
  )
  .handler(({ data, context }) => recoverable(() => handover.summariseHandover(context, data)));
export const getHandovers = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .handler(({ context }) => handover.listHandovers(context));
export const confirmHandover = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(z.object({ id: uuid, summary: handoverSummarySchema }))
  .handler(({ data, context }) => handover.confirmHandover(context, data.id, data.summary));
export const regenerateHandover = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(
    z.object({
      id: uuid,
      notes: z.string().trim().min(HANDOVER_MIN).max(HANDOVER_MAX),
      lang,
      deidentified: z.literal(true),
    }),
  )
  .handler(({ data, context }) => recoverable(() => handover.regenerateHandover(context, data)));
export const getHandoverHistory = createServerFn({ method: "GET" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => handover.handoverHistory(context, data.id));
export const deleteHandover = createServerFn({ method: "POST" })
  .middleware([requireAccount])
  .validator(id)
  .handler(({ data, context }) => handover.deleteHandover(context, data.id));
