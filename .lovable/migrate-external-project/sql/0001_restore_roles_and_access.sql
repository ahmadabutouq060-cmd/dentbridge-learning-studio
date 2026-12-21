-- ===== accounts =====
ALTER TABLE public.profiles
  ADD COLUMN status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  ADD COLUMN status_reason text NOT NULL DEFAULT '',
  ADD COLUMN status_changed_at timestamptz,
  ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN last_login_at timestamptz;
CREATE INDEX profiles_email_idx ON public.profiles (lower(email));

ALTER TABLE public.role_invitations
  ADD COLUMN expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  ADD COLUMN note text NOT NULL DEFAULT '',
  ADD COLUMN email_sent_at timestamptz;
CREATE INDEX role_invitations_email_idx ON public.role_invitations (lower(email));

-- A suspended account keeps its records but loses every role power.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM public.user_roles r JOIN public.profiles p ON p.id=r.user_id WHERE r.user_id=_user_id AND r.role=_role AND p.status='active') $$;
CREATE OR REPLACE FUNCTION public.is_clinician() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM public.user_roles r JOIN public.profiles p ON p.id=r.user_id WHERE r.user_id=auth.uid() AND r.role IN ('doctor','admin','super_admin') AND p.status='active') $$;
CREATE FUNCTION public.is_super_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM public.user_roles r JOIN public.profiles p ON p.id=r.user_id WHERE r.user_id=auth.uid() AND r.role='super_admin' AND p.status='active') $$;
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.my_university() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT university_id FROM public.profiles WHERE id=auth.uid() AND status='active' $$;

-- ===== new tables =====
CREATE TABLE public.doctor_settings (
  doctor_id uuid PRIMARY KEY,
  specialties text NOT NULL DEFAULT '',
  can_view_all_students boolean NOT NULL DEFAULT false,
  can_publish_cases boolean NOT NULL DEFAULT true,
  can_review_assessments boolean NOT NULL DEFAULT true,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.clinical_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);
CREATE INDEX clinical_groups_university_idx ON public.clinical_groups(university_id);
CREATE TABLE public.clinical_group_members (
  group_id uuid NOT NULL REFERENCES public.clinical_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  member_role text NOT NULL CHECK (member_role IN ('doctor','student')),
  added_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX clinical_group_members_user_idx ON public.clinical_group_members(user_id, group_id);
CREATE TABLE public.doctor_students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL,
  student_id uuid NOT NULL,
  assigned_by uuid,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  ended_by uuid,
  CHECK (doctor_id <> student_id)
);
CREATE UNIQUE INDEX doctor_students_active_idx ON public.doctor_students(doctor_id, student_id) WHERE ended_at IS NULL;
CREATE INDEX doctor_students_student_idx ON public.doctor_students(student_id);
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  target_type text NOT NULL DEFAULT '',
  target_id text NOT NULL DEFAULT '',
  target_label text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created_idx ON public.audit_logs(created_at DESC, id);
CREATE INDEX audit_logs_actor_idx ON public.audit_logs(actor_id, created_at DESC);
CREATE INDEX audit_logs_target_idx ON public.audit_logs(target_id, created_at DESC);
CREATE TABLE public.role_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  change text NOT NULL CHECK (change IN ('granted','revoked')),
  actor_id uuid,
  source text NOT NULL DEFAULT '',
  reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX role_history_user_idx ON public.role_history(user_id, created_at DESC);
CREATE TABLE public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'assignment' CHECK (kind IN ('assignment','challenge')),
  title text NOT NULL,
  instructions text NOT NULL DEFAULT '',
  case_id uuid REFERENCES public.clinical_cases(id) ON DELETE SET NULL,
  group_id uuid REFERENCES public.clinical_groups(id) ON DELETE CASCADE,
  student_id uuid,
  due_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  CHECK (group_id IS NOT NULL OR student_id IS NOT NULL)
);
CREATE INDEX assignments_doctor_idx ON public.assignments(doctor_id, created_at DESC);
CREATE INDEX assignments_group_idx ON public.assignments(group_id);
CREATE INDEX assignments_student_idx ON public.assignments(student_id);
CREATE INDEX assignments_case_idx ON public.assignments(case_id);
CREATE INDEX assignments_university_idx ON public.assignments(university_id);
CREATE TABLE public.student_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL,
  student_id uuid NOT NULL,
  encounter_id uuid REFERENCES public.encounters(id) ON DELETE SET NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX student_feedback_student_idx ON public.student_feedback(student_id, created_at DESC);
CREATE INDEX student_feedback_doctor_idx ON public.student_feedback(doctor_id, created_at DESC);
CREATE INDEX student_feedback_encounter_idx ON public.student_feedback(encounter_id);
CREATE TABLE public.platform_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  student_signup_open boolean NOT NULL DEFAULT true,
  invitation_expiry_days integer NOT NULL DEFAULT 14 CHECK (invitation_expiry_days BETWEEN 1 AND 90),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.doctor_settings, public.clinical_groups, public.clinical_group_members, public.doctor_students, public.audit_logs, public.role_history, public.assignments, public.student_feedback, public.platform_settings TO authenticated;
GRANT ALL ON public.doctor_settings, public.clinical_groups, public.clinical_group_members, public.doctor_students, public.audit_logs, public.role_history, public.assignments, public.student_feedback, public.platform_settings TO service_role;
ALTER TABLE public.doctor_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinical_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinical_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- ===== who a signed-in person may see =====
CREATE FUNCTION public.my_group_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT m.group_id FROM public.clinical_group_members m JOIN public.profiles p ON p.id=m.user_id WHERE m.user_id=auth.uid() AND p.status='active' $$;
REVOKE ALL ON FUNCTION public.my_group_ids() FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.my_group_ids() TO authenticated, service_role;

CREATE FUNCTION public.visible_student_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT p.id FROM public.profiles p WHERE public.is_super_admin()
  UNION
  SELECT p.id FROM public.profiles p WHERE public.has_role(auth.uid(),'admin') AND p.university_id=public.my_university()
  UNION
  SELECT p.id FROM public.profiles p WHERE public.is_clinician() AND p.university_id=public.my_university()
    AND EXISTS(SELECT 1 FROM public.doctor_settings s WHERE s.doctor_id=auth.uid() AND s.can_view_all_students)
  UNION
  SELECT ds.student_id FROM public.doctor_students ds WHERE ds.doctor_id=auth.uid() AND ds.ended_at IS NULL AND public.is_clinician()
  UNION
  SELECT m.user_id FROM public.clinical_group_members m WHERE m.member_role='student' AND public.is_clinician()
    AND m.group_id IN (SELECT g.group_id FROM public.clinical_group_members g WHERE g.user_id=auth.uid() AND g.member_role='doctor')
$$;
REVOKE ALL ON FUNCTION public.visible_student_ids() FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.visible_student_ids() TO authenticated, service_role;

DROP POLICY profiles_read ON public.profiles;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING (id=(select auth.uid()) OR id IN (SELECT public.visible_student_ids()));
DROP POLICY encounters_read ON public.encounters;
CREATE POLICY encounters_read ON public.encounters FOR SELECT TO authenticated USING (user_id=(select auth.uid()) OR (NOT is_preview AND user_id IN (SELECT public.visible_student_ids())));
DROP POLICY cases_read ON public.clinical_cases;
CREATE POLICY cases_read ON public.clinical_cases FOR SELECT TO authenticated USING ((select public.is_super_admin()) OR (university_id=(select public.my_university()) AND (status='Published' OR (select public.is_clinician()))));
DROP POLICY roles_read ON public.user_roles;
CREATE POLICY roles_read ON public.user_roles FOR SELECT TO authenticated USING (user_id=(select auth.uid()) OR (select public.is_super_admin()) OR ((select public.has_role((select auth.uid()),'admin')) AND user_id IN (SELECT id FROM public.profiles WHERE university_id=(select public.my_university()))));
DROP POLICY invitations_admin_read ON public.role_invitations;
CREATE POLICY invitations_admin_read ON public.role_invitations FOR SELECT TO authenticated USING ((select public.is_super_admin()) OR ((select public.has_role((select auth.uid()),'admin')) AND university_id=(select public.my_university())));
DROP POLICY universities_member_read ON public.universities;
CREATE POLICY universities_member_read ON public.universities FOR SELECT TO authenticated USING (id=(select public.my_university()) OR (select public.is_super_admin()));

CREATE POLICY doctor_settings_read ON public.doctor_settings FOR SELECT TO authenticated USING (doctor_id=(select auth.uid()) OR (select public.is_super_admin()));
CREATE POLICY clinical_groups_read ON public.clinical_groups FOR SELECT TO authenticated USING ((select public.is_super_admin()) OR id IN (SELECT public.my_group_ids()));
CREATE POLICY clinical_group_members_read ON public.clinical_group_members FOR SELECT TO authenticated USING ((select public.is_super_admin()) OR user_id=(select auth.uid()) OR ((select public.is_clinician()) AND group_id IN (SELECT public.my_group_ids())));
CREATE POLICY doctor_students_read ON public.doctor_students FOR SELECT TO authenticated USING (doctor_id=(select auth.uid()) OR student_id=(select auth.uid()) OR (select public.is_super_admin()));
CREATE POLICY audit_logs_read ON public.audit_logs FOR SELECT TO authenticated USING ((select public.is_super_admin()));
CREATE POLICY role_history_read ON public.role_history FOR SELECT TO authenticated USING (user_id=(select auth.uid()) OR (select public.is_super_admin()));
CREATE POLICY assignments_read ON public.assignments FOR SELECT TO authenticated USING ((select public.is_super_admin()) OR doctor_id=(select auth.uid()) OR (archived_at IS NULL AND (student_id=(select auth.uid()) OR group_id IN (SELECT public.my_group_ids()))));
CREATE POLICY student_feedback_read ON public.student_feedback FOR SELECT TO authenticated USING (doctor_id=(select auth.uid()) OR student_id=(select auth.uid()) OR (select public.is_super_admin()));
CREATE POLICY platform_settings_read ON public.platform_settings FOR SELECT TO authenticated USING ((select public.is_super_admin()));

-- ===== case steps: honour publishing permission and record every decision =====
CREATE OR REPLACE FUNCTION public.transition_clinical_case(case_uuid uuid, expected_version integer, action text, note text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.clinical_cases; next_status text; decision text;
BEGIN
  IF NOT public.is_clinician() THEN RAISE EXCEPTION 'Doctor access required'; END IF;
  SELECT * INTO c FROM public.clinical_cases WHERE id=case_uuid AND (public.is_super_admin() OR university_id=public.my_university()) FOR UPDATE;
  IF c.id IS NULL OR c.version<>expected_version THEN RAISE EXCEPTION 'Case changed; review the latest version'; END IF;
  IF action IN ('approve','publish','unpublish') AND NOT public.is_super_admin() AND NOT public.has_role(auth.uid(),'admin')
     AND EXISTS(SELECT 1 FROM public.doctor_settings s WHERE s.doctor_id=auth.uid() AND NOT s.can_publish_cases) THEN
    RAISE EXCEPTION 'Your account is not permitted to approve or publish cases';
  END IF;
  IF action='submit' AND c.status IN ('AI Draft','Draft','Revision Required') THEN next_status:='Under Review'; decision:='Submitted for review';
  ELSIF action='request_revision' AND c.status IN ('Under Review','Approved') THEN next_status:='Revision Required'; decision:='Revision requested';
  ELSIF action='approve' AND c.status='Under Review' THEN next_status:='Approved'; decision:='Approved';
  ELSIF action='publish' AND c.status='Approved' THEN next_status:='Published'; decision:='Published';
  ELSIF action='unpublish' AND c.status='Published' THEN next_status:='Approved'; decision:='Unpublished';
  ELSE RAISE EXCEPTION 'This step is not available for a case that is %', c.status; END IF;
  IF action IN ('approve','publish') AND (NOT EXISTS(SELECT 1 FROM public.patient_facts WHERE case_id=case_uuid) OR NOT EXISTS(SELECT 1 FROM public.clinical_keys WHERE case_id=case_uuid) OR NOT EXISTS(SELECT 1 FROM public.examinations WHERE case_id=case_uuid)) THEN RAISE EXCEPTION 'The case is incomplete'; END IF;
  UPDATE public.clinical_cases SET status=next_status,
    approved_by=CASE WHEN action='approve' THEN auth.uid() WHEN action IN ('publish','unpublish') THEN approved_by ELSE NULL END,
    approved_at=CASE WHEN action='approve' THEN now() WHEN action IN ('publish','unpublish') THEN approved_at ELSE NULL END,
    published_at=CASE WHEN action='publish' THEN now() ELSE NULL END,
    review_comments=COALESCE(note,''), updated_at=now() WHERE id=case_uuid;
  INSERT INTO public.case_approvals(case_id,version,doctor_id,decision,comments) VALUES(case_uuid,expected_version,auth.uid(),decision,COALESCE(note,''));
  INSERT INTO public.audit_logs(actor_id,action,target_type,target_id,target_label,notes) VALUES(auth.uid(),'case.'||action,'case',case_uuid::text,c.title,COALESCE(note,''));
  RETURN next_status;
END $$;
REVOKE ALL ON FUNCTION public.transition_clinical_case(uuid,integer,text,text) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.transition_clinical_case(uuid,integer,text,text) TO authenticated;

-- ===== starting point: first university and the nominated accounts (roles apply only after a verified sign-in) =====
INSERT INTO public.platform_settings(id) VALUES(true);
INSERT INTO public.universities(id,name) VALUES('22222222-2222-4222-8222-222222222222','Applied Science Private University');
UPDATE public.clinical_cases SET university_id='22222222-2222-4222-8222-222222222222' WHERE university_id IS NULL;
INSERT INTO public.role_invitations(email,role,university_id,note,expires_at) VALUES
  ('202412006@students.asu.edu.jo','super_admin','22222222-2222-4222-8222-222222222222','Platform owner — initial setup', now() + interval '90 days'),
  ('d1@gmail.com','doctor','22222222-2222-4222-8222-222222222222','Doctor 1 — nominated at setup', now() + interval '90 days'),
  ('d2@gmail.com','doctor','22222222-2222-4222-8222-222222222222','Doctor 2 — nominated at setup', now() + interval '90 days');
INSERT INTO public.audit_logs(action,target_type,target_label,notes) VALUES
  ('invitation.created','invitation','202412006@students.asu.edu.jo','Super Admin nominated during initial setup'),
  ('invitation.created','invitation','d1@gmail.com','Doctor nominated during initial setup'),
  ('invitation.created','invitation','d2@gmail.com','Doctor nominated during initial setup');
