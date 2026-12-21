-- ===== 0000_restore_dentbridge_base.sql =====
CREATE TYPE public.app_role AS ENUM ('student','doctor','admin','super_admin');
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, role public.app_role NOT NULL, UNIQUE(user_id,role));
GRANT SELECT ON public.user_roles TO authenticated; GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY roles_read ON public.user_roles FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;
REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
CREATE TABLE public.profiles (id uuid PRIMARY KEY, display_name text NOT NULL DEFAULT '', avatar_url text NOT NULL DEFAULT '', university text NOT NULL DEFAULT '', academic_year text NOT NULL DEFAULT '', interests text NOT NULL DEFAULT '', specialties text NOT NULL DEFAULT '', preferred_language text NOT NULL DEFAULT 'English' CHECK(preferred_language IN ('English','Arabic')), learning_preferences text NOT NULL DEFAULT '', large_text boolean NOT NULL DEFAULT false, reduced_motion boolean NOT NULL DEFAULT false, email_notifications boolean NOT NULL DEFAULT false);
GRANT SELECT,INSERT,UPDATE ON public.profiles TO authenticated; GRANT ALL ON public.profiles TO service_role; ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING(id=(select auth.uid())); CREATE POLICY profiles_create ON public.profiles FOR INSERT TO authenticated WITH CHECK(id=(select auth.uid())); CREATE POLICY profiles_edit ON public.profiles FOR UPDATE TO authenticated USING(id=(select auth.uid())) WITH CHECK(id=(select auth.uid()));
CREATE TABLE public.clinical_cases (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, specialty text NOT NULL DEFAULT 'Endodontics', difficulty text NOT NULL DEFAULT 'Intermediate', status text NOT NULL DEFAULT 'Pending Doctor Approval' CHECK(status IN ('Pending Doctor Approval','Approved')), version integer NOT NULL DEFAULT 1, ai_generated boolean NOT NULL DEFAULT true, approved_by uuid, approved_at timestamptz, review_comments text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.clinical_cases TO authenticated; GRANT ALL ON public.clinical_cases TO service_role; ALTER TABLE public.clinical_cases ENABLE ROW LEVEL SECURITY;
CREATE POLICY cases_read ON public.clinical_cases FOR SELECT TO authenticated USING(status='Approved' OR (select public.has_role((select auth.uid()),'doctor')));
CREATE INDEX clinical_cases_status_idx ON public.clinical_cases(status);
CREATE TABLE public.patient_facts (case_id uuid PRIMARY KEY REFERENCES public.clinical_cases(id) ON DELETE CASCADE, identity jsonb NOT NULL, personality text NOT NULL, facts jsonb NOT NULL);
GRANT SELECT ON public.patient_facts TO authenticated; GRANT ALL ON public.patient_facts TO service_role; ALTER TABLE public.patient_facts ENABLE ROW LEVEL SECURITY;
CREATE POLICY patient_facts_doctor ON public.patient_facts FOR SELECT TO authenticated USING((select public.has_role((select auth.uid()),'doctor')));
CREATE TABLE public.clinical_keys (case_id uuid PRIMARY KEY REFERENCES public.clinical_cases(id) ON DELETE CASCADE, diagnosis text NOT NULL, differentials jsonb NOT NULL, reasoning text NOT NULL, expected_findings text NOT NULL, treatment_plan text NOT NULL, objectives jsonb NOT NULL, rubric jsonb NOT NULL);
GRANT SELECT ON public.clinical_keys TO authenticated; GRANT ALL ON public.clinical_keys TO service_role; ALTER TABLE public.clinical_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY clinical_keys_doctor ON public.clinical_keys FOR SELECT TO authenticated USING((select public.has_role((select auth.uid()),'doctor')));
CREATE TABLE public.examinations (id text NOT NULL, case_id uuid NOT NULL REFERENCES public.clinical_cases(id) ON DELETE CASCADE, name text NOT NULL, result text NOT NULL, PRIMARY KEY(case_id,id));
GRANT SELECT ON public.examinations TO authenticated; GRANT ALL ON public.examinations TO service_role; ALTER TABLE public.examinations ENABLE ROW LEVEL SECURITY;
CREATE POLICY examinations_doctor ON public.examinations FOR SELECT TO authenticated USING((select public.has_role((select auth.uid()),'doctor')));
CREATE TABLE public.case_approvals(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),case_id uuid NOT NULL REFERENCES public.clinical_cases(id), version integer NOT NULL, doctor_id uuid NOT NULL, decision text NOT NULL, comments text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.case_approvals TO authenticated; GRANT ALL ON public.case_approvals TO service_role; ALTER TABLE public.case_approvals ENABLE ROW LEVEL SECURITY;
CREATE POLICY approvals_doctor ON public.case_approvals FOR SELECT TO authenticated USING((select public.has_role((select auth.uid()),'doctor'))); CREATE INDEX case_approvals_case_idx ON public.case_approvals(case_id,created_at DESC);
CREATE TABLE public.encounters(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,case_id uuid NOT NULL REFERENCES public.clinical_cases(id),case_version integer NOT NULL,title text NOT NULL,mode text NOT NULL DEFAULT 'Learning' CHECK(mode IN ('Learning','Assessment')),status text NOT NULL DEFAULT 'Active',created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.encounters TO authenticated; GRANT ALL ON public.encounters TO service_role; ALTER TABLE public.encounters ENABLE ROW LEVEL SECURITY;
CREATE POLICY encounters_owner ON public.encounters FOR SELECT TO authenticated USING(user_id=(select auth.uid())); CREATE INDEX encounters_user_idx ON public.encounters(user_id,created_at DESC); CREATE INDEX encounters_case_idx ON public.encounters(case_id);
CREATE TABLE public.encounter_messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),encounter_id uuid NOT NULL REFERENCES public.encounters(id) ON DELETE CASCADE,role text NOT NULL CHECK(role IN ('user','assistant')),content text NOT NULL,parts jsonb NOT NULL DEFAULT '[]',fact_ids jsonb NOT NULL DEFAULT '[]',created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.encounter_messages TO authenticated; GRANT ALL ON public.encounter_messages TO service_role; ALTER TABLE public.encounter_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY messages_owner ON public.encounter_messages FOR SELECT TO authenticated USING(encounter_id IN(SELECT id FROM public.encounters WHERE user_id=(select auth.uid()))); CREATE INDEX messages_encounter_idx ON public.encounter_messages(encounter_id,created_at,id);
CREATE TABLE public.encounter_actions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),encounter_id uuid NOT NULL REFERENCES public.encounters(id) ON DELETE CASCADE,kind text NOT NULL,description text NOT NULL,details jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.encounter_actions TO authenticated; GRANT ALL ON public.encounter_actions TO service_role; ALTER TABLE public.encounter_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY actions_owner ON public.encounter_actions FOR SELECT TO authenticated USING(encounter_id IN(SELECT id FROM public.encounters WHERE user_id=(select auth.uid()))); CREATE INDEX actions_encounter_idx ON public.encounter_actions(encounter_id,created_at);
CREATE TABLE public.assessment_results(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),encounter_id uuid NOT NULL UNIQUE REFERENCES public.encounters(id) ON DELETE CASCADE,submission jsonb NOT NULL,report jsonb NOT NULL,status text NOT NULL DEFAULT 'Pending Doctor Review',created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.assessment_results TO authenticated; GRANT ALL ON public.assessment_results TO service_role; ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY assessment_owner ON public.assessment_results FOR SELECT TO authenticated USING(encounter_id IN(SELECT id FROM public.encounters WHERE user_id=(select auth.uid())));
INSERT INTO public.clinical_cases(id,title) VALUES('11111111-1111-4111-8111-111111111111','When a toothache lingers');
INSERT INTO public.patient_facts(case_id,identity,personality,facts) VALUES('11111111-1111-4111-8111-111111111111','{"name":"Omar Hassan","age":42,"chiefComplaint":"My lower right tooth has been hurting for a few days."}','Anxious about dental treatment; responds politely in short first-person sentences. Becomes more comfortable when reassured. Communication style never changes facts.','[{"id":"identity","topic":"Name and age","answer":"My name is Omar Hassan. I am 42 years old.","visibility":"natural"},{"id":"complaint","topic":"Chief complaint and location","answer":"My lower right back tooth has been hurting for the past four days.","visibility":"natural"},{"id":"duration","topic":"Onset and progression","answer":"It started four days ago and has been getting worse over the last two days.","visibility":"asked"},{"id":"quality","topic":"Pain quality and severity","answer":"It is a sharp pain that sometimes becomes a throbbing ache. At its worst I would rate it seven out of ten.","visibility":"asked"},{"id":"cold","topic":"Cold trigger and duration after cold","answer":"Cold drinks bring on the pain, and it keeps hurting for about a minute after I stop drinking.","visibility":"asked"},{"id":"spontaneous","topic":"Spontaneous pain and sleep","answer":"Sometimes it starts hurting without me eating or drinking anything. It woke me up last night.","visibility":"asked"},{"id":"biting","topic":"Pain when chewing","answer":"That tooth is sore when I bite down, so I have been chewing on the other side.","visibility":"asked"},{"id":"relief","topic":"Pain relief and medication","answer":"I took 400 mg of ibuprofen yesterday. It helped a little, but the pain came back.","visibility":"asked"},{"id":"red_flags","topic":"Swelling, fever, swallowing and breathing","answer":"I have not noticed any swelling or fever. I have no trouble swallowing or breathing.","visibility":"asked"},{"id":"medical","topic":"Medical conditions and regular medicines","answer":"I have no known ongoing medical conditions and I do not take regular medicines.","visibility":"asked"},{"id":"allergies","topic":"Medication allergies","answer":"I have no known medication allergies.","visibility":"asked"},{"id":"dental","topic":"Previous treatment and dental attendance","answer":"I had a filling in that tooth about three years ago. My last dental check-up was about two years ago.","visibility":"asked"},{"id":"concerns","topic":"Patient concerns and expectations","answer":"I am nervous about treatment and worried I might lose the tooth. I would like to keep it if possible.","visibility":"asked"}]');
INSERT INTO public.clinical_keys(case_id,diagnosis,differentials,reasoning,expected_findings,treatment_plan,objectives,rubric) VALUES('11111111-1111-4111-8111-111111111111','Symptomatic irreversible pulpitis with symptomatic apical periodontitis of tooth 46','["Reversible pulpitis","Pulp necrosis with symptomatic apical periodontitis","Cracked tooth","Acute apical abscess"]','Lingering cold pain, spontaneous pain, and sleep disturbance support irreversible pulpal inflammation. Tenderness to percussion and biting supports apical inflammation. Positive sensibility response argues against complete pulp necrosis. No swelling, fever, or purulence supports absence of an acute apical abscess. Diagnosis requires combined history and examination, not radiography alone.','Deep recurrent distal caries adjacent to the restoration in tooth 46, lingering cold response, percussion tenderness, no swelling, normal isolated probing, slight apical periodontal ligament widening.','Discuss findings and options, confirm restorability and obtain informed consent. Provide urgent endodontic pain management under local anesthesia and rubber dam, such as pulpotomy or pulpectomy as clinically appropriate; plan completion of root canal treatment and definitive coronal restoration if the tooth is restorable. Discuss extraction if non-restorable or elected. Give individualized analgesic advice after checking contraindications. Do not prescribe antibiotics solely for pulpal pain without spreading infection or systemic involvement. Provide safety-net advice and follow-up.','["Take a systematic pain history","Identify medical and medication safety issues","Select and interpret pulp sensibility and apical tests","Formulate pulpal and apical diagnoses","Explain a justified treatment plan and safety net","Communicate empathetically"]','[{"category":"History taking","weight":20,"criteria":"Elicit onset, location, quality, severity, lingering cold pain, spontaneous/night pain, biting pain, medical history, medicines, allergies, and red flags."},{"category":"Examination selection","weight":15,"criteria":"Request visual inspection, cold test with controls, percussion, periodontal probing and periapical radiography."},{"category":"Clinical reasoning","weight":20,"criteria":"Connect lingering cold and spontaneous pain to pulpal inflammation and percussion tenderness to apical inflammation; consider test limitations."},{"category":"Diagnosis","weight":15,"criteria":"State both pulpal and apical diagnoses and identify tooth 46."},{"category":"Differential diagnosis","weight":10,"criteria":"Discuss plausible alternatives and explain evidence against them."},{"category":"Treatment planning","weight":15,"criteria":"Check restorability, obtain consent, address pain, plan appropriate endodontic treatment and restoration, avoid unjustified antibiotics and provide safety-net advice."},{"category":"Communication","weight":5,"criteria":"Introduce self, check identity, ask open questions, acknowledge anxiety, explain options without jargon, and close with understanding checked."}]');
INSERT INTO public.examinations(case_id,id,name,result) VALUES
('11111111-1111-4111-8111-111111111111','visual','Visual inspection','Tooth 46 has an existing occlusodistal restoration with distal recurrent caries. No intraoral or extraoral swelling or sinus tract.'),
('11111111-1111-4111-8111-111111111111','cold','Cold sensibility test','Tooth 46: exaggerated painful response persisting for 60 seconds after stimulus removal. Control teeth 45 and 47: brief response resolving within 2 seconds. Sensibility does not directly measure pulpal blood flow.'),
('11111111-1111-4111-8111-111111111111','percussion','Percussion','Tooth 46 is tender to vertical percussion. Teeth 45 and 47 are not tender.'),
('11111111-1111-4111-8111-111111111111','palpation','Apical palpation','No tenderness to apical palpation and no fluctuance over tooth 46.'),
('11111111-1111-4111-8111-111111111111','probing','Periodontal probing','Tooth 46: probing depths 2–3 mm at six sites, no isolated deep pocket and no abnormal mobility.'),
('11111111-1111-4111-8111-111111111111','radiograph','Periapical radiograph','Predefined educational description only; no image supplied. Tooth 46 shows deep distal caries approaching the pulp and slight apical periodontal ligament widening. No well-defined periapical radiolucency. This is AI-generated demonstration content, not an actual radiograph.');
CREATE FUNCTION public.revoke_case_approval() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN UPDATE public.clinical_cases SET status='Pending Doctor Approval',version=version+1,approved_by=NULL,approved_at=NULL WHERE id=NEW.case_id; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.revoke_case_approval() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER changed_patient_facts AFTER UPDATE ON public.patient_facts FOR EACH ROW EXECUTE FUNCTION public.revoke_case_approval(); CREATE TRIGGER changed_clinical_keys AFTER UPDATE ON public.clinical_keys FOR EACH ROW EXECUTE FUNCTION public.revoke_case_approval(); CREATE TRIGGER changed_examinations AFTER UPDATE ON public.examinations FOR EACH ROW EXECUTE FUNCTION public.revoke_case_approval();
GRANT INSERT,DELETE ON public.encounters TO authenticated;
CREATE POLICY encounters_create ON public.encounters FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND case_id IN(SELECT id FROM public.clinical_cases WHERE status='Approved' AND version=encounters.case_version));
CREATE POLICY encounters_delete ON public.encounters FOR DELETE TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY assessments_doctor_read ON public.assessment_results FOR SELECT TO authenticated USING((select public.has_role((select auth.uid()),'doctor')) OR (select public.has_role((select auth.uid()),'admin')));
GRANT UPDATE(status) ON public.assessment_results TO authenticated;
CREATE POLICY assessments_doctor_update ON public.assessment_results FOR UPDATE TO authenticated USING((select public.has_role((select auth.uid()),'doctor')) OR (select public.has_role((select auth.uid()),'admin'))) WITH CHECK((select public.has_role((select auth.uid()),'doctor')) OR (select public.has_role((select auth.uid()),'admin')));
CREATE INDEX case_approvals_doctor_idx ON public.case_approvals(doctor_id);
CREATE INDEX clinical_cases_approved_by_idx ON public.clinical_cases(approved_by);
CREATE OR REPLACE FUNCTION public.decide_clinical_case(case_uuid uuid, expected_version integer, approve boolean, review_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE current_case public.clinical_cases; BEGIN
IF NOT public.has_role(auth.uid(),'doctor') AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Doctor access required'; END IF;
SELECT * INTO current_case FROM public.clinical_cases WHERE id=case_uuid FOR UPDATE;
IF current_case.id IS NULL OR current_case.version<>expected_version THEN RAISE EXCEPTION 'Case changed; review the latest version'; END IF;
UPDATE public.clinical_cases SET status=CASE WHEN approve THEN 'Approved' ELSE 'Pending Doctor Approval' END,approved_by=CASE WHEN approve THEN auth.uid() ELSE NULL END,approved_at=CASE WHEN approve THEN now() ELSE NULL END,review_comments=review_note WHERE id=case_uuid;
INSERT INTO public.case_approvals(case_id,version,doctor_id,decision,comments) VALUES(case_uuid,expected_version,auth.uid(),CASE WHEN approve THEN 'Approved' ELSE 'Changes requested' END,review_note);
END $$;
REVOKE ALL ON FUNCTION public.decide_clinical_case(uuid,integer,boolean,text) FROM public,anon; GRANT EXECUTE ON FUNCTION public.decide_clinical_case(uuid,integer,boolean,text) TO authenticated;
CREATE FUNCTION public.create_demo_case(payload jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE new_id uuid; exam jsonb; BEGIN
IF NOT public.has_role(auth.uid(),'doctor') AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Doctor access required'; END IF;
INSERT INTO public.clinical_cases(title) VALUES(payload->>'title') RETURNING id INTO new_id;
INSERT INTO public.patient_facts(case_id,identity,personality,facts) VALUES(new_id,payload->'identity',payload->>'personality',payload->'facts');
INSERT INTO public.clinical_keys(case_id,diagnosis,differentials,reasoning,expected_findings,treatment_plan,objectives,rubric) VALUES(new_id,payload->>'diagnosis',payload->'differentials',payload->>'reasoning',payload->>'expected_findings',payload->>'treatment_plan',payload->'objectives',payload->'rubric');
FOR exam IN SELECT value FROM jsonb_array_elements(payload->'examinations') LOOP INSERT INTO public.examinations(case_id,id,name,result) VALUES(new_id,exam->>'id',exam->>'name',exam->>'result'); END LOOP;
RETURN new_id; END $$;
REVOKE ALL ON FUNCTION public.create_demo_case(jsonb) FROM public,anon; GRANT EXECUTE ON FUNCTION public.create_demo_case(jsonb) TO authenticated;
-- ===== helpers =====
CREATE TABLE public.universities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  join_code text NOT NULL UNIQUE DEFAULT upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.universities TO service_role;
ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.profiles ADD COLUMN university_id uuid REFERENCES public.universities(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD COLUMN email text NOT NULL DEFAULT '';
COMMENT ON COLUMN public.profiles.university IS 'DEPRECATED: replaced by university_id';
CREATE INDEX profiles_university_idx ON public.profiles(university_id);

CREATE FUNCTION public.my_university() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT university_id FROM public.profiles WHERE id=auth.uid() $$;
REVOKE ALL ON FUNCTION public.my_university() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.my_university() TO authenticated,service_role;
CREATE FUNCTION public.is_clinician() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role IN ('doctor','admin')) $$;
REVOKE ALL ON FUNCTION public.is_clinician() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.is_clinician() TO authenticated,service_role;

-- profiles: students edit personal details only
REVOKE INSERT, UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (display_name, avatar_url, academic_year, interests, specialties, preferred_language, learning_preferences, large_text, reduced_motion, email_notifications) ON public.profiles TO authenticated;
DROP POLICY profiles_create ON public.profiles;
DROP POLICY profiles_read ON public.profiles;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING (id=(select auth.uid()) OR ((select public.is_clinician()) AND university_id=(select public.my_university())));

GRANT SELECT ON public.universities TO authenticated;
REVOKE SELECT ON public.universities FROM authenticated;
GRANT SELECT (id, name) ON public.universities TO authenticated;
CREATE POLICY universities_member_read ON public.universities FOR SELECT TO authenticated USING (id=(select public.my_university()));

-- ===== invitations =====
CREATE TABLE public.role_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  role public.app_role NOT NULL,
  university_id uuid REFERENCES public.universities(id) ON DELETE CASCADE,
  invited_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted_by uuid,
  accepted_at timestamptz,
  revoked_at timestamptz
);
CREATE UNIQUE INDEX role_invitations_open_idx ON public.role_invitations (lower(email), role) WHERE accepted_at IS NULL AND revoked_at IS NULL;
CREATE INDEX role_invitations_university_idx ON public.role_invitations(university_id);
GRANT SELECT ON public.role_invitations TO authenticated; GRANT ALL ON public.role_invitations TO service_role;
ALTER TABLE public.role_invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY invitations_admin_read ON public.role_invitations FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'admin')) AND university_id=(select public.my_university()));

-- roles: admins see the roles of their university's members
DROP POLICY roles_read ON public.user_roles;
CREATE POLICY roles_read ON public.user_roles FOR SELECT TO authenticated USING (user_id=(select auth.uid()) OR ((select public.has_role((select auth.uid()),'admin')) AND user_id IN (SELECT id FROM public.profiles WHERE university_id=(select public.my_university()))));

-- ===== cases =====
DROP TRIGGER changed_patient_facts ON public.patient_facts;
DROP TRIGGER changed_clinical_keys ON public.clinical_keys;
DROP TRIGGER changed_examinations ON public.examinations;
DROP FUNCTION public.revoke_case_approval();
DROP FUNCTION public.create_demo_case(jsonb);
DROP FUNCTION public.decide_clinical_case(uuid,integer,boolean,text);

ALTER TABLE public.clinical_cases DROP CONSTRAINT clinical_cases_status_check;
UPDATE public.clinical_cases SET status='Under Review' WHERE status='Pending Doctor Approval';
UPDATE public.clinical_cases SET status='Published' WHERE status='Approved';
ALTER TABLE public.clinical_cases ALTER COLUMN status SET DEFAULT 'Draft';
ALTER TABLE public.clinical_cases ADD CONSTRAINT clinical_cases_status_check CHECK (status IN ('AI Draft','Draft','Under Review','Revision Required','Approved','Published'));
ALTER TABLE public.clinical_cases
  ADD COLUMN title_ar text NOT NULL DEFAULT '',
  ADD COLUMN summary text NOT NULL DEFAULT '',
  ADD COLUMN summary_ar text NOT NULL DEFAULT '',
  ADD COLUMN learning_objectives jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN patient_public jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN estimated_minutes integer NOT NULL DEFAULT 20,
  ADD COLUMN university_id uuid REFERENCES public.universities(id) ON DELETE SET NULL,
  ADD COLUMN created_by uuid,
  ADD COLUMN published_at timestamptz,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX clinical_cases_university_idx ON public.clinical_cases(university_id, status);
DROP POLICY cases_read ON public.clinical_cases;
CREATE POLICY cases_read ON public.clinical_cases FOR SELECT TO authenticated USING (university_id=(select public.my_university()) AND (status='Published' OR (select public.is_clinician())));

ALTER TABLE public.patient_facts ADD COLUMN personality_type text NOT NULL DEFAULT 'calm', ADD COLUMN voice text NOT NULL DEFAULT 'Kore';
DROP POLICY patient_facts_doctor ON public.patient_facts;
CREATE POLICY patient_facts_doctor ON public.patient_facts FOR SELECT TO authenticated USING ((select public.is_clinician()) AND case_id IN (SELECT id FROM public.clinical_cases));

ALTER TABLE public.clinical_keys
  ADD COLUMN interpretation text NOT NULL DEFAULT '',
  ADD COLUMN radiographic_interpretation text NOT NULL DEFAULT '',
  ADD COLUMN follow_up text NOT NULL DEFAULT '',
  ADD COLUMN patient_education text NOT NULL DEFAULT '',
  ADD COLUMN critical_findings jsonb NOT NULL DEFAULT '[]';
DROP POLICY clinical_keys_doctor ON public.clinical_keys;
CREATE POLICY clinical_keys_doctor ON public.clinical_keys FOR SELECT TO authenticated USING ((select public.is_clinician()) AND case_id IN (SELECT id FROM public.clinical_cases));

ALTER TABLE public.examinations
  ADD COLUMN name_ar text NOT NULL DEFAULT '',
  ADD COLUMN result_ar text NOT NULL DEFAULT '',
  ADD COLUMN instructions text NOT NULL DEFAULT '',
  ADD COLUMN interpretation text NOT NULL DEFAULT '',
  ADD COLUMN image_path text NOT NULL DEFAULT '',
  ADD COLUMN recommended boolean NOT NULL DEFAULT true,
  ADD COLUMN sort_order integer NOT NULL DEFAULT 0;
DROP POLICY examinations_doctor ON public.examinations;
CREATE POLICY examinations_doctor ON public.examinations FOR SELECT TO authenticated USING ((select public.is_clinician()) AND case_id IN (SELECT id FROM public.clinical_cases));

DROP POLICY approvals_doctor ON public.case_approvals;
CREATE POLICY approvals_doctor ON public.case_approvals FOR SELECT TO authenticated USING ((select public.is_clinician()) AND case_id IN (SELECT id FROM public.clinical_cases));

-- ===== encounters =====
DROP POLICY encounters_create ON public.encounters;
DROP POLICY encounters_delete ON public.encounters;
REVOKE INSERT, DELETE ON public.encounters FROM authenticated;
ALTER TABLE public.encounters
  ADD COLUMN language text NOT NULL DEFAULT 'en' CHECK (language IN ('en','ar')),
  ADD COLUMN notes text NOT NULL DEFAULT '',
  ADD COLUMN attempt_number integer NOT NULL DEFAULT 1,
  ADD COLUMN university_id uuid,
  ADD COLUMN is_preview boolean NOT NULL DEFAULT false,
  ADD COLUMN interview_ended_at timestamptz,
  ADD COLUMN completed_at timestamptz;
ALTER TABLE public.encounters ADD CONSTRAINT encounters_status_check CHECK (status IN ('Active','Reasoning','Completed'));
CREATE INDEX encounters_university_idx ON public.encounters(university_id, created_at DESC);
DROP POLICY encounters_owner ON public.encounters;
CREATE POLICY encounters_read ON public.encounters FOR SELECT TO authenticated USING (user_id=(select auth.uid()) OR ((select public.is_clinician()) AND NOT is_preview AND university_id=(select public.my_university())));
DROP POLICY messages_owner ON public.encounter_messages;
CREATE POLICY messages_read ON public.encounter_messages FOR SELECT TO authenticated USING (encounter_id IN (SELECT id FROM public.encounters));
DROP POLICY actions_owner ON public.encounter_actions;
CREATE POLICY actions_read ON public.encounter_actions FOR SELECT TO authenticated USING (encounter_id IN (SELECT id FROM public.encounters));

CREATE TABLE public.encounter_submissions (
  encounter_id uuid PRIMARY KEY REFERENCES public.encounters(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}',
  submitted_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.encounter_submissions TO authenticated; GRANT ALL ON public.encounter_submissions TO service_role;
ALTER TABLE public.encounter_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY submissions_read ON public.encounter_submissions FOR SELECT TO authenticated USING (encounter_id IN (SELECT id FROM public.encounters));

-- ===== assessments =====
DROP POLICY assessments_doctor_update ON public.assessment_results;
REVOKE UPDATE ON public.assessment_results FROM authenticated;
REVOKE UPDATE (status) ON public.assessment_results FROM authenticated;
DROP POLICY assessments_doctor_read ON public.assessment_results;
DROP POLICY assessment_owner ON public.assessment_results;
CREATE POLICY assessments_read ON public.assessment_results FOR SELECT TO authenticated USING (encounter_id IN (SELECT id FROM public.encounters));
ALTER TABLE public.assessment_results
  ADD COLUMN score numeric NOT NULL DEFAULT 0,
  ADD COLUMN original_score numeric NOT NULL DEFAULT 0,
  ADD COLUMN clinical_rating text CHECK (clinical_rating IN ('Needs supervision','Developing','Competent','Proficient')),
  ADD COLUMN clinical_rating_note text NOT NULL DEFAULT '',
  ADD COLUMN reviewed_by uuid,
  ADD COLUMN reviewed_at timestamptz;

CREATE TABLE public.assessment_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.assessment_results(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL,
  category text NOT NULL,
  previous_score numeric NOT NULL,
  new_score numeric NOT NULL,
  previous_total numeric NOT NULL,
  new_total numeric NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assessment_adjustments_assessment_idx ON public.assessment_adjustments(assessment_id, created_at DESC);
GRANT SELECT ON public.assessment_adjustments TO authenticated; GRANT ALL ON public.assessment_adjustments TO service_role;
ALTER TABLE public.assessment_adjustments ENABLE ROW LEVEL SECURITY;
CREATE POLICY adjustments_read ON public.assessment_adjustments FOR SELECT TO authenticated USING (assessment_id IN (SELECT id FROM public.assessment_results));

-- ===== doctor case functions =====
CREATE FUNCTION public.save_clinical_case(case_uuid uuid, payload jsonb, as_ai boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid; uni uuid; old_case public.clinical_cases; old_clinical jsonb; new_clinical jsonb; exam jsonb; pos integer := 0; changed boolean;
BEGIN
  IF NOT public.is_clinician() THEN RAISE EXCEPTION 'Doctor access required'; END IF;
  uni := public.my_university();
  IF uni IS NULL THEN RAISE EXCEPTION 'Join a university first'; END IF;
  IF case_uuid IS NULL THEN
    INSERT INTO public.clinical_cases(title,status,ai_generated,university_id,created_by) VALUES(payload->>'title', CASE WHEN as_ai THEN 'AI Draft' ELSE 'Draft' END, as_ai, uni, auth.uid()) RETURNING id INTO target;
  ELSE
    SELECT * INTO old_case FROM public.clinical_cases WHERE id=case_uuid AND university_id=uni FOR UPDATE;
    IF old_case.id IS NULL THEN RAISE EXCEPTION 'Case not found'; END IF;
    target := case_uuid;
    SELECT jsonb_build_object(
      'facts',(SELECT jsonb_build_object('identity',identity,'personality',personality,'personality_type',personality_type,'facts',facts) FROM public.patient_facts WHERE case_id=target),
      'keys',(SELECT to_jsonb(k)-'case_id' FROM public.clinical_keys k WHERE case_id=target),
      'exams',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'name',name,'name_ar',name_ar,'result',result,'result_ar',result_ar,'instructions',instructions,'interpretation',interpretation,'image_path',image_path,'recommended',recommended) ORDER BY sort_order,id),'[]') FROM public.examinations WHERE case_id=target)
    ) INTO old_clinical;
  END IF;
  UPDATE public.clinical_cases SET title=payload->>'title', title_ar=COALESCE(payload->>'title_ar',''), specialty=COALESCE(payload->>'specialty','Endodontics'), difficulty=COALESCE(payload->>'difficulty','Intermediate'), summary=COALESCE(payload->>'summary',''), summary_ar=COALESCE(payload->>'summary_ar',''), learning_objectives=COALESCE(payload->'objectives','[]'), patient_public=COALESCE(payload->'patient_public','{}'), estimated_minutes=COALESCE((payload->>'estimated_minutes')::integer,20), updated_at=now() WHERE id=target;
  INSERT INTO public.patient_facts(case_id,identity,personality,personality_type,voice,facts) VALUES(target,payload->'identity',payload->>'personality',COALESCE(payload->>'personality_type','calm'),COALESCE(payload->>'voice','Kore'),payload->'facts')
    ON CONFLICT (case_id) DO UPDATE SET identity=EXCLUDED.identity, personality=EXCLUDED.personality, personality_type=EXCLUDED.personality_type, voice=EXCLUDED.voice, facts=EXCLUDED.facts;
  INSERT INTO public.clinical_keys(case_id,diagnosis,differentials,reasoning,expected_findings,treatment_plan,objectives,rubric,interpretation,radiographic_interpretation,follow_up,patient_education,critical_findings)
    VALUES(target,payload->>'diagnosis',payload->'differentials',payload->>'reasoning',COALESCE(payload->>'expected_findings',''),payload->>'treatment_plan',COALESCE(payload->'objectives','[]'),payload->'rubric',COALESCE(payload->>'interpretation',''),COALESCE(payload->>'radiographic_interpretation',''),COALESCE(payload->>'follow_up',''),COALESCE(payload->>'patient_education',''),COALESCE(payload->'critical_findings','[]'))
    ON CONFLICT (case_id) DO UPDATE SET diagnosis=EXCLUDED.diagnosis, differentials=EXCLUDED.differentials, reasoning=EXCLUDED.reasoning, expected_findings=EXCLUDED.expected_findings, treatment_plan=EXCLUDED.treatment_plan, objectives=EXCLUDED.objectives, rubric=EXCLUDED.rubric, interpretation=EXCLUDED.interpretation, radiographic_interpretation=EXCLUDED.radiographic_interpretation, follow_up=EXCLUDED.follow_up, patient_education=EXCLUDED.patient_education, critical_findings=EXCLUDED.critical_findings;
  DELETE FROM public.examinations WHERE case_id=target;
  FOR exam IN SELECT value FROM jsonb_array_elements(COALESCE(payload->'examinations','[]')) LOOP
    pos := pos + 1;
    INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES(target,exam->>'id',exam->>'name',COALESCE(exam->>'name_ar',''),exam->>'result',COALESCE(exam->>'result_ar',''),COALESCE(exam->>'instructions',''),COALESCE(exam->>'interpretation',''),COALESCE(exam->>'image_path',''),COALESCE((exam->>'recommended')::boolean,true),pos);
  END LOOP;
  IF case_uuid IS NOT NULL THEN
    SELECT jsonb_build_object(
      'facts',(SELECT jsonb_build_object('identity',identity,'personality',personality,'personality_type',personality_type,'facts',facts) FROM public.patient_facts WHERE case_id=target),
      'keys',(SELECT to_jsonb(k)-'case_id' FROM public.clinical_keys k WHERE case_id=target),
      'exams',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'name',name,'name_ar',name_ar,'result',result,'result_ar',result_ar,'instructions',instructions,'interpretation',interpretation,'image_path',image_path,'recommended',recommended) ORDER BY sort_order,id),'[]') FROM public.examinations WHERE case_id=target)
    ) INTO new_clinical;
    changed := old_clinical IS DISTINCT FROM new_clinical;
    IF changed AND old_case.status IN ('Approved','Published') THEN
      UPDATE public.clinical_cases SET status='Under Review', version=version+1, approved_by=NULL, approved_at=NULL, published_at=NULL WHERE id=target;
      INSERT INTO public.case_approvals(case_id,version,doctor_id,decision,comments) VALUES(target,old_case.version,auth.uid(),'Approval invalidated','Clinical content changed; a new review is required.');
    END IF;
  END IF;
  RETURN target;
END $$;
REVOKE ALL ON FUNCTION public.save_clinical_case(uuid,jsonb,boolean) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.save_clinical_case(uuid,jsonb,boolean) TO authenticated;

CREATE FUNCTION public.transition_clinical_case(case_uuid uuid, expected_version integer, action text, note text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.clinical_cases; next_status text; decision text;
BEGIN
  IF NOT public.is_clinician() THEN RAISE EXCEPTION 'Doctor access required'; END IF;
  SELECT * INTO c FROM public.clinical_cases WHERE id=case_uuid AND university_id=public.my_university() FOR UPDATE;
  IF c.id IS NULL OR c.version<>expected_version THEN RAISE EXCEPTION 'Case changed; review the latest version'; END IF;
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
  RETURN next_status;
END $$;
REVOKE ALL ON FUNCTION public.transition_clinical_case(uuid,integer,text,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.transition_clinical_case(uuid,integer,text,text) TO authenticated;

-- ===== case media (private files) =====
CREATE POLICY case_media_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id='case-media' AND (select public.is_clinician()) AND (storage.foldername(name))[1]=(select public.my_university())::text);
CREATE POLICY case_media_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='case-media' AND (select public.is_clinician()) AND (storage.foldername(name))[1]=(select public.my_university())::text);
CREATE POLICY case_media_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id='case-media' AND (select public.is_clinician()) AND (storage.foldername(name))[1]=(select public.my_university())::text);
REVOKE ALL ON public.user_roles, public.profiles, public.universities, public.role_invitations, public.clinical_cases, public.patient_facts, public.clinical_keys, public.examinations, public.case_approvals, public.encounters, public.encounter_messages, public.encounter_actions, public.encounter_submissions, public.assessment_results, public.assessment_adjustments FROM anon, authenticated;
GRANT SELECT ON public.user_roles, public.profiles, public.role_invitations, public.clinical_cases, public.patient_facts, public.clinical_keys, public.examinations, public.case_approvals, public.encounters, public.encounter_messages, public.encounter_actions, public.encounter_submissions, public.assessment_results, public.assessment_adjustments TO authenticated;
GRANT SELECT (id, name) ON public.universities TO authenticated;
GRANT UPDATE (display_name, avatar_url, academic_year, interests, specialties, preferred_language, learning_preferences, large_text, reduced_motion, email_notifications) ON public.profiles TO authenticated;
GRANT ALL ON public.user_roles, public.profiles, public.universities, public.role_invitations, public.clinical_cases, public.patient_facts, public.clinical_keys, public.examinations, public.case_approvals, public.encounters, public.encounter_messages, public.encounter_actions, public.encounter_submissions, public.assessment_results, public.assessment_adjustments TO service_role;
REVOKE ALL ON FUNCTION public.save_clinical_case(uuid,jsonb,boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.transition_clinical_case(uuid,integer,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.my_university() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_clinician() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
ALTER TABLE public.clinical_cases
  ADD COLUMN topic text NOT NULL DEFAULT '',
  ADD COLUMN case_type text NOT NULL DEFAULT 'Routine consultation';
CREATE INDEX clinical_cases_library_idx ON public.clinical_cases(university_id, status, specialty, difficulty);
ALTER TABLE public.clinical_keys
  ADD COLUMN negative_findings jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN common_mistakes jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN reading_list jsonb NOT NULL DEFAULT '[]';
ALTER TABLE public.encounters ADD COLUMN time_limit_minutes integer;
ALTER TABLE public.encounters DROP CONSTRAINT encounters_mode_check;
ALTER TABLE public.encounters ADD CONSTRAINT encounters_mode_check CHECK (mode IN ('Learning','Assessment','Guided','Independent','Exam'));
CREATE OR REPLACE FUNCTION public.save_clinical_case(case_uuid uuid, payload jsonb, as_ai boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid; uni uuid; old_case public.clinical_cases; old_clinical jsonb; new_clinical jsonb; exam jsonb; pos integer := 0; changed boolean;
BEGIN
  IF NOT public.is_clinician() THEN RAISE EXCEPTION 'Doctor access required'; END IF;
  uni := public.my_university();
  IF uni IS NULL THEN RAISE EXCEPTION 'Join a university first'; END IF;
  IF case_uuid IS NULL THEN
    INSERT INTO public.clinical_cases(title,status,ai_generated,university_id,created_by) VALUES(payload->>'title', CASE WHEN as_ai THEN 'AI Draft' ELSE 'Draft' END, as_ai, uni, auth.uid()) RETURNING id INTO target;
  ELSE
    SELECT * INTO old_case FROM public.clinical_cases WHERE id=case_uuid AND university_id=uni FOR UPDATE;
    IF old_case.id IS NULL THEN RAISE EXCEPTION 'Case not found'; END IF;
    target := case_uuid;
    SELECT jsonb_build_object(
      'facts',(SELECT jsonb_build_object('identity',identity,'personality',personality,'personality_type',personality_type,'facts',facts) FROM public.patient_facts WHERE case_id=target),
      'keys',(SELECT to_jsonb(k)-'case_id' FROM public.clinical_keys k WHERE case_id=target),
      'exams',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'name',name,'name_ar',name_ar,'result',result,'result_ar',result_ar,'instructions',instructions,'interpretation',interpretation,'image_path',image_path,'recommended',recommended) ORDER BY sort_order,id),'[]') FROM public.examinations WHERE case_id=target)
    ) INTO old_clinical;
  END IF;
  UPDATE public.clinical_cases SET title=payload->>'title', title_ar=COALESCE(payload->>'title_ar',''), specialty=COALESCE(payload->>'specialty','Endodontics'), difficulty=COALESCE(payload->>'difficulty','Intermediate'), topic=COALESCE(payload->>'topic',''), case_type=COALESCE(payload->>'case_type','Routine consultation'), summary=COALESCE(payload->>'summary',''), summary_ar=COALESCE(payload->>'summary_ar',''), learning_objectives=COALESCE(payload->'objectives','[]'), patient_public=COALESCE(payload->'patient_public','{}'), estimated_minutes=COALESCE((payload->>'estimated_minutes')::integer,20), updated_at=now() WHERE id=target;
  INSERT INTO public.patient_facts(case_id,identity,personality,personality_type,voice,facts) VALUES(target,payload->'identity',payload->>'personality',COALESCE(payload->>'personality_type','calm'),COALESCE(payload->>'voice','Kore'),payload->'facts')
    ON CONFLICT (case_id) DO UPDATE SET identity=EXCLUDED.identity, personality=EXCLUDED.personality, personality_type=EXCLUDED.personality_type, voice=EXCLUDED.voice, facts=EXCLUDED.facts;
  INSERT INTO public.clinical_keys(case_id,diagnosis,differentials,reasoning,expected_findings,treatment_plan,objectives,rubric,interpretation,radiographic_interpretation,follow_up,patient_education,critical_findings,negative_findings,common_mistakes,reading_list)
    VALUES(target,payload->>'diagnosis',payload->'differentials',payload->>'reasoning',COALESCE(payload->>'expected_findings',''),payload->>'treatment_plan',COALESCE(payload->'objectives','[]'),payload->'rubric',COALESCE(payload->>'interpretation',''),COALESCE(payload->>'radiographic_interpretation',''),COALESCE(payload->>'follow_up',''),COALESCE(payload->>'patient_education',''),COALESCE(payload->'critical_findings','[]'),COALESCE(payload->'negative_findings','[]'),COALESCE(payload->'common_mistakes','[]'),COALESCE(payload->'references','[]'))
    ON CONFLICT (case_id) DO UPDATE SET diagnosis=EXCLUDED.diagnosis, differentials=EXCLUDED.differentials, reasoning=EXCLUDED.reasoning, expected_findings=EXCLUDED.expected_findings, treatment_plan=EXCLUDED.treatment_plan, objectives=EXCLUDED.objectives, rubric=EXCLUDED.rubric, interpretation=EXCLUDED.interpretation, radiographic_interpretation=EXCLUDED.radiographic_interpretation, follow_up=EXCLUDED.follow_up, patient_education=EXCLUDED.patient_education, critical_findings=EXCLUDED.critical_findings, negative_findings=EXCLUDED.negative_findings, common_mistakes=EXCLUDED.common_mistakes, reading_list=EXCLUDED.reading_list;
  DELETE FROM public.examinations WHERE case_id=target;
  FOR exam IN SELECT value FROM jsonb_array_elements(COALESCE(payload->'examinations','[]')) LOOP
    pos := pos + 1;
    INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES(target,exam->>'id',exam->>'name',COALESCE(exam->>'name_ar',''),exam->>'result',COALESCE(exam->>'result_ar',''),COALESCE(exam->>'instructions',''),COALESCE(exam->>'interpretation',''),COALESCE(exam->>'image_path',''),COALESCE((exam->>'recommended')::boolean,true),pos);
  END LOOP;
  IF case_uuid IS NOT NULL THEN
    SELECT jsonb_build_object(
      'facts',(SELECT jsonb_build_object('identity',identity,'personality',personality,'personality_type',personality_type,'facts',facts) FROM public.patient_facts WHERE case_id=target),
      'keys',(SELECT to_jsonb(k)-'case_id' FROM public.clinical_keys k WHERE case_id=target),
      'exams',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'name',name,'name_ar',name_ar,'result',result,'result_ar',result_ar,'instructions',instructions,'interpretation',interpretation,'image_path',image_path,'recommended',recommended) ORDER BY sort_order,id),'[]') FROM public.examinations WHERE case_id=target)
    ) INTO new_clinical;
    changed := old_clinical IS DISTINCT FROM new_clinical;
    IF changed AND old_case.status IN ('Approved','Published') THEN
      UPDATE public.clinical_cases SET status='Under Review', version=version+1, approved_by=NULL, approved_at=NULL, published_at=NULL WHERE id=target;
      INSERT INTO public.case_approvals(case_id,version,doctor_id,decision,comments) VALUES(target,old_case.version,auth.uid(),'Approval invalidated','Clinical content changed; a new review is required.');
    END IF;
  END IF;
  RETURN target;
END $$;


-- ===== 0001_restore_roles_and_access.sql =====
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

-- ===== 0002_lock_restored_access_tables.sql =====
REVOKE ALL ON public.doctor_settings, public.clinical_groups, public.clinical_group_members, public.doctor_students, public.audit_logs, public.role_history, public.assignments, public.student_feedback, public.platform_settings FROM anon, authenticated;
GRANT SELECT ON public.doctor_settings, public.clinical_groups, public.clinical_group_members, public.doctor_students, public.audit_logs, public.role_history, public.assignments, public.student_feedback, public.platform_settings TO authenticated;
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.my_group_ids() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.visible_student_ids() FROM PUBLIC, anon;
-- ===== 0003_secure_case_media_uploads.sql =====
CREATE POLICY case_media_clinician_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id='case-media' AND (select public.is_clinician()) AND (storage.foldername(name))[1]=(select public.my_university())::text);
CREATE POLICY case_media_clinician_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='case-media' AND (select public.is_clinician()) AND (storage.foldername(name))[1]=(select public.my_university())::text);
CREATE POLICY case_media_clinician_update ON storage.objects FOR UPDATE TO authenticated USING (bucket_id='case-media' AND (select public.is_clinician()) AND (storage.foldername(name))[1]=(select public.my_university())::text) WITH CHECK (bucket_id='case-media' AND (select public.is_clinician()) AND (storage.foldername(name))[1]=(select public.my_university())::text);
CREATE POLICY case_media_clinician_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id='case-media' AND (select public.is_clinician()) AND (storage.foldername(name))[1]=(select public.my_university())::text);
-- ===== 0004_mark_dentbridge_schema_restored.sql =====
COMMENT ON SCHEMA public IS 'DENTBRIDGE clinical education platform';
-- ===== 0005_add_dentbridge_testing_university.sql =====
INSERT INTO public.universities (id, name, join_code)
SELECT '33333333-3333-4333-8333-333333333333', 'DENTBRIDGE Testing University', '1111'
WHERE NOT EXISTS (
  SELECT 1 FROM public.universities
  WHERE id = '33333333-3333-4333-8333-333333333333'
     OR join_code = '1111'
     OR name = 'DENTBRIDGE Testing University'
);
-- ===== 0006_create_handover_summaries.sql =====
CREATE TABLE public.handover_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL,
  university_id uuid NOT NULL REFERENCES public.universities(id),
  notes text NOT NULL,
  summary jsonb NOT NULL,
  language text NOT NULL DEFAULT 'en',
  status text NOT NULL DEFAULT 'Awaiting review',
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX handover_summaries_author_idx ON public.handover_summaries (author_id, created_at DESC);
CREATE INDEX handover_summaries_university_idx ON public.handover_summaries (university_id);
GRANT SELECT ON public.handover_summaries TO authenticated;
GRANT ALL ON public.handover_summaries TO service_role;
ALTER TABLE public.handover_summaries ENABLE ROW LEVEL SECURITY;
CREATE POLICY handover_summaries_author_read ON public.handover_summaries FOR SELECT TO authenticated
  USING (author_id = (select auth.uid()) AND (select public.is_clinician()) AND university_id = (select public.my_university()));
-- ===== 0007_separate_pulpal_apical_diagnoses.sql =====
ALTER TABLE public.clinical_keys
  ADD COLUMN pulpal_diagnosis text NOT NULL DEFAULT '',
  ADD COLUMN apical_diagnosis text NOT NULL DEFAULT '';

-- Preserve the restored legacy demonstration case while making its two diagnoses explicit.
UPDATE public.clinical_keys
SET pulpal_diagnosis = 'Symptomatic Irreversible Pulpitis',
    apical_diagnosis = 'Symptomatic Apical Periodontitis'
WHERE case_id = '11111111-1111-4111-8111-111111111111'
  AND pulpal_diagnosis = ''
  AND apical_diagnosis = ''
  AND diagnosis = 'Symptomatic irreversible pulpitis with symptomatic apical periodontitis of tooth 46';

CREATE OR REPLACE FUNCTION public.save_clinical_case(case_uuid uuid, payload jsonb, as_ai boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target uuid; uni uuid; old_case public.clinical_cases; old_clinical jsonb; new_clinical jsonb; exam jsonb; pos integer := 0; changed boolean;
BEGIN
  IF NOT public.is_clinician() THEN RAISE EXCEPTION 'Doctor access required'; END IF;
  uni := public.my_university();
  IF uni IS NULL THEN RAISE EXCEPTION 'Join a university first'; END IF;
  IF case_uuid IS NULL THEN
    INSERT INTO public.clinical_cases(title,status,ai_generated,university_id,created_by) VALUES(payload->>'title', CASE WHEN as_ai THEN 'AI Draft' ELSE 'Draft' END, as_ai, uni, auth.uid()) RETURNING id INTO target;
  ELSE
    SELECT * INTO old_case FROM public.clinical_cases WHERE id=case_uuid AND university_id=uni FOR UPDATE;
    IF old_case.id IS NULL THEN RAISE EXCEPTION 'Case not found'; END IF;
    target := case_uuid;
    SELECT jsonb_build_object(
      'facts',(SELECT jsonb_build_object('identity',identity,'personality',personality,'personality_type',personality_type,'facts',facts) FROM public.patient_facts WHERE case_id=target),
      'keys',(SELECT to_jsonb(k)-'case_id' FROM public.clinical_keys k WHERE case_id=target),
      'exams',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'name',name,'name_ar',name_ar,'result',result,'result_ar',result_ar,'instructions',instructions,'interpretation',interpretation,'image_path',image_path,'recommended',recommended) ORDER BY sort_order,id),'[]') FROM public.examinations WHERE case_id=target)
    ) INTO old_clinical;
  END IF;
  UPDATE public.clinical_cases SET title=payload->>'title', title_ar=COALESCE(payload->>'title_ar',''), specialty=COALESCE(payload->>'specialty','Endodontics'), difficulty=COALESCE(payload->>'difficulty','Intermediate'), topic=COALESCE(payload->>'topic',''), case_type=COALESCE(payload->>'case_type','Routine consultation'), summary=COALESCE(payload->>'summary',''), summary_ar=COALESCE(payload->>'summary_ar',''), learning_objectives=COALESCE(payload->'objectives','[]'), patient_public=COALESCE(payload->'patient_public','{}'), estimated_minutes=COALESCE((payload->>'estimated_minutes')::integer,20), updated_at=now() WHERE id=target;
  INSERT INTO public.patient_facts(case_id,identity,personality,personality_type,voice,facts) VALUES(target,payload->'identity',payload->>'personality',COALESCE(payload->>'personality_type','calm'),COALESCE(payload->>'voice','Kore'),payload->'facts')
    ON CONFLICT (case_id) DO UPDATE SET identity=EXCLUDED.identity, personality=EXCLUDED.personality, personality_type=EXCLUDED.personality_type, voice=EXCLUDED.voice, facts=EXCLUDED.facts;
  INSERT INTO public.clinical_keys(case_id,diagnosis,pulpal_diagnosis,apical_diagnosis,differentials,reasoning,expected_findings,treatment_plan,objectives,rubric,interpretation,radiographic_interpretation,follow_up,patient_education,critical_findings,negative_findings,common_mistakes,reading_list)
    VALUES(target,payload->>'diagnosis',COALESCE(payload->>'pulpal_diagnosis',''),COALESCE(payload->>'apical_diagnosis',''),payload->'differentials',payload->>'reasoning',COALESCE(payload->>'expected_findings',''),payload->>'treatment_plan',COALESCE(payload->'objectives','[]'),payload->'rubric',COALESCE(payload->>'interpretation',''),COALESCE(payload->>'radiographic_interpretation',''),COALESCE(payload->>'follow_up',''),COALESCE(payload->>'patient_education',''),COALESCE(payload->'critical_findings','[]'),COALESCE(payload->'negative_findings','[]'),COALESCE(payload->'common_mistakes','[]'),COALESCE(payload->'references','[]'))
    ON CONFLICT (case_id) DO UPDATE SET diagnosis=EXCLUDED.diagnosis, pulpal_diagnosis=EXCLUDED.pulpal_diagnosis, apical_diagnosis=EXCLUDED.apical_diagnosis, differentials=EXCLUDED.differentials, reasoning=EXCLUDED.reasoning, expected_findings=EXCLUDED.expected_findings, treatment_plan=EXCLUDED.treatment_plan, objectives=EXCLUDED.objectives, rubric=EXCLUDED.rubric, interpretation=EXCLUDED.interpretation, radiographic_interpretation=EXCLUDED.radiographic_interpretation, follow_up=EXCLUDED.follow_up, patient_education=EXCLUDED.patient_education, critical_findings=EXCLUDED.critical_findings, negative_findings=EXCLUDED.negative_findings, common_mistakes=EXCLUDED.common_mistakes, reading_list=EXCLUDED.reading_list;
  DELETE FROM public.examinations WHERE case_id=target;
  FOR exam IN SELECT value FROM jsonb_array_elements(COALESCE(payload->'examinations','[]')) LOOP
    pos := pos + 1;
    INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES(target,exam->>'id',exam->>'name',COALESCE(exam->>'name_ar',''),exam->>'result',COALESCE(exam->>'result_ar',''),COALESCE(exam->>'instructions',''),COALESCE(exam->>'interpretation',''),COALESCE(exam->>'image_path',''),COALESCE((exam->>'recommended')::boolean,true),pos);
  END LOOP;
  IF case_uuid IS NOT NULL THEN
    SELECT jsonb_build_object(
      'facts',(SELECT jsonb_build_object('identity',identity,'personality',personality,'personality_type',personality_type,'facts',facts) FROM public.patient_facts WHERE case_id=target),
      'keys',(SELECT to_jsonb(k)-'case_id' FROM public.clinical_keys k WHERE case_id=target),
      'exams',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'name',name,'name_ar',name_ar,'result',result,'result_ar',result_ar,'instructions',instructions,'interpretation',interpretation,'image_path',image_path,'recommended',recommended) ORDER BY sort_order,id),'[]') FROM public.examinations WHERE case_id=target)
    ) INTO new_clinical;
    changed := old_clinical IS DISTINCT FROM new_clinical;
    IF changed AND old_case.status IN ('Approved','Published') THEN
      UPDATE public.clinical_cases SET status='Under Review', version=version+1, approved_by=NULL, approved_at=NULL, published_at=NULL WHERE id=target;
      INSERT INTO public.case_approvals(case_id,version,doctor_id,decision,comments) VALUES(target,old_case.version,auth.uid(),'Approval invalidated','Clinical content changed; a new review is required.');
    END IF;
  END IF;
  RETURN target;
END $$;
REVOKE ALL ON FUNCTION public.save_clinical_case(uuid,jsonb,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_clinical_case(uuid,jsonb,boolean) TO authenticated;

-- ===== 0008_enforce_university_isolation_for_every_case_role.sql =====
DROP POLICY cases_read ON public.clinical_cases;
CREATE POLICY cases_read ON public.clinical_cases FOR SELECT TO authenticated
  USING (university_id=(select public.my_university()) AND (status='Published' OR (select public.is_clinician())));

CREATE OR REPLACE FUNCTION public.transition_clinical_case(case_uuid uuid, expected_version integer, action text, note text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.clinical_cases; next_status text; decision text;
BEGIN
  IF NOT public.is_clinician() THEN RAISE EXCEPTION 'Doctor access required'; END IF;
  SELECT * INTO c FROM public.clinical_cases WHERE id=case_uuid AND university_id=public.my_university() FOR UPDATE;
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
REVOKE ALL ON FUNCTION public.transition_clinical_case(uuid,integer,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_clinical_case(uuid,integer,text,text) TO authenticated;

-- ===== 0009_add_handover_confirmation_and_revision_history.sql =====
ALTER TABLE public.handover_summaries
  ADD COLUMN confirmed_summary jsonb,
  ADD COLUMN confirmed_by uuid,
  ADD COLUMN confirmed_at timestamptz,
  ADD COLUMN generation_error text NOT NULL DEFAULT '',
  ADD COLUMN revision integer NOT NULL DEFAULT 0,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN archived_at timestamptz;

ALTER TABLE public.handover_summaries ALTER COLUMN status SET DEFAULT 'Pending AI generation';

UPDATE public.handover_summaries
SET status = CASE status
    WHEN 'Awaiting review' THEN 'Draft — awaiting clinician confirmation'
    WHEN 'Reviewed' THEN 'Confirmed by clinician'
    ELSE status
  END,
  confirmed_summary = CASE WHEN status = 'Reviewed' THEN summary ELSE confirmed_summary END,
  confirmed_by = CASE WHEN status = 'Reviewed' THEN author_id ELSE confirmed_by END,
  confirmed_at = CASE WHEN status = 'Reviewed' THEN reviewed_at ELSE confirmed_at END,
  revision = 1,
  updated_at = created_at;

CREATE TABLE public.handover_summary_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  handover_id uuid NOT NULL REFERENCES public.handover_summaries(id),
  revision integer NOT NULL,
  kind text NOT NULL,
  notes text NOT NULL,
  summary jsonb NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (handover_id, revision)
);
CREATE INDEX handover_summary_revisions_handover_idx ON public.handover_summary_revisions (handover_id, created_at DESC);
GRANT SELECT ON public.handover_summary_revisions TO authenticated;
GRANT ALL ON public.handover_summary_revisions TO service_role;
ALTER TABLE public.handover_summary_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY handover_summary_revisions_author_read ON public.handover_summary_revisions FOR SELECT TO authenticated
  USING (
    (select public.is_clinician())
    AND EXISTS (
      SELECT 1 FROM public.handover_summaries h
      WHERE h.id = handover_id
        AND h.author_id = (select auth.uid())
        AND h.university_id = (select public.my_university())
    )
  );

INSERT INTO public.handover_summary_revisions (handover_id, revision, kind, notes, summary, actor_id, created_at)
SELECT id, 1, 'ai_draft', notes, summary, author_id, created_at FROM public.handover_summaries;

INSERT INTO public.handover_summary_revisions (handover_id, revision, kind, notes, summary, actor_id, created_at)
SELECT id, 2, 'clinician_confirmation', notes, confirmed_summary, author_id, COALESCE(confirmed_at, created_at)
FROM public.handover_summaries WHERE confirmed_at IS NOT NULL;

UPDATE public.handover_summaries SET revision = 2 WHERE confirmed_at IS NOT NULL;
-- ===== 0010_harden_access_and_add_three_cases.sql =====
-- A person may ask only about their own roles; the Super Admin may ask about anyone's.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT (_user_id = auth.uid() OR auth.uid() IS NULL OR public.is_super_admin())
    AND EXISTS(SELECT 1 FROM public.user_roles r JOIN public.profiles p ON p.id=r.user_id WHERE r.user_id=_user_id AND r.role=_role AND p.status='active') $$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- Handover summaries are written by the server only; signed-in clinicians may read their own, visitors nothing.
REVOKE ALL ON public.handover_summaries, public.handover_summary_revisions FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.handover_summaries, public.handover_summary_revisions FROM authenticated;

-- The three fictional educational cases (Omar 36, Fatima 11, Yousef 46) for Applied Science Private University.
-- Fixed identifiers and ON CONFLICT keep them single; they wait Under Review for a doctor and are not published.
INSERT INTO public.clinical_cases(id,title,title_ar,specialty,difficulty,status,ai_generated,university_id,summary,summary_ar,learning_objectives,patient_public,estimated_minutes,topic,case_type)
VALUES('44444444-4444-4444-8444-000000000036',$dbt$Omar, 27 — tooth 36$dbt$,$dbt$عمر، 27 — السن 36$dbt$,$dbt$Endodontics$dbt$,$dbt$Intermediate$dbt$,'Under Review',true,'22222222-2222-4222-8222-222222222222',$dbt$Fictional educational patient. A 27-year-old man with a painful mandibular left first molar (tooth 36).$dbt$,$dbt$مريض افتراضي تعليمي. رجل عمره 27 عامًا يشكو من ألم في الرحى الأولى السفلية اليسرى (السن 36).$dbt$,$dbj$["Take a focused pain and dental history","Select and interpret pulp sensibility and apical tests","State the pulpal and the apical diagnosis separately","Plan justified management and follow-up"]$dbj$::jsonb,$dbj${"name":"Omar","name_ar":"عمر","age":27,"sex":"male","portrait":"","personality_type":"calm","chiefComplaint":"I have pain in my lower left back tooth.","chiefComplaint_ar":"عندي ألم في ضرسي السفلي الأيسر الخلفي."}$dbj$::jsonb,20,$dbt$Pulpal and apical diagnosis$dbt$,$dbt$Simulated / Educational$dbt$) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.patient_facts(case_id,identity,personality,personality_type,voice,facts) VALUES('44444444-4444-4444-8444-000000000036',$dbj${"name":"Omar","name_ar":"عمر","age":27,"sex":"male","occupation":"","chiefComplaint":"I have pain in my lower left back tooth.","chiefComplaint_ar":"عندي ألم في ضرسي السفلي الأيسر الخلفي.","portrait":""}$dbj$::jsonb,$dbt$Answers politely in short first-person sentences and only shares what is asked. Communication style never changes the facts.$dbt$,$dbt$calm$dbt$,$dbt$Kore$dbt$,$dbj$[{"id":"identity","category":"chief_complaint","topic":"Name and age","answer":"My name is Omar. I am 27 years old.","answer_ar":"اسمي عمر وعمري 27 سنة.","visibility":"natural","critical":false},{"id":"complaint","category":"chief_complaint","topic":"Chief complaint and location","answer":"I have pain in my lower left back tooth.","answer_ar":"عندي ألم في ضرسي السفلي الأيسر الخلفي.","visibility":"natural","critical":false},{"id":"caries","category":"hpi","topic":"Cavity in the tooth","answer":"That tooth has a deep cavity.","answer_ar":"في هذا الضرس تسوّس عميق.","visibility":"asked","critical":false},{"id":"spontaneous","category":"pain","topic":"Spontaneous pain","answer":"The pain starts on its own, without anything setting it off.","answer_ar":"الألم يبدأ من تلقاء نفسه دون أي سبب.","visibility":"asked","critical":true},{"id":"night","category":"pain","topic":"Night pain","answer":"It hurts at night.","answer_ar":"يؤلمني في الليل.","visibility":"asked","critical":true},{"id":"thermal","category":"pain","topic":"Cold and heat, and how long the pain lasts","answer":"Cold and hot things bring on the pain, and it lingers after they are gone.","answer_ar":"الأشياء الباردة والساخنة تثير الألم، ويستمر بعد زوالها.","visibility":"asked","critical":true},{"id":"radiation","category":"pain","topic":"Radiating pain","answer":"Sometimes the pain spreads beyond the tooth.","answer_ar":"أحيانًا ينتشر الألم خارج حدود السن.","visibility":"asked","critical":false},{"id":"chewing","category":"pain","topic":"Pain when chewing","answer":"It hurts when I chew on it.","answer_ar":"يؤلمني عند المضغ عليه.","visibility":"asked","critical":true}]$dbj$::jsonb) ON CONFLICT (case_id) DO NOTHING;
INSERT INTO public.clinical_keys(case_id,diagnosis,pulpal_diagnosis,apical_diagnosis,differentials,reasoning,expected_findings,treatment_plan,objectives,rubric,interpretation,radiographic_interpretation,follow_up,patient_education,critical_findings,negative_findings,common_mistakes,reading_list)
VALUES('44444444-4444-4444-8444-000000000036',$dbt$Symptomatic Irreversible Pulpitis with Symptomatic Apical Periodontitis$dbt$,$dbt$Symptomatic Irreversible Pulpitis$dbt$,$dbt$Symptomatic Apical Periodontitis$dbt$,$dbj$["Reversible pulpitis","Pulp necrosis"]$dbj$::jsonb,$dbt$Spontaneous pain, night pain and lingering pain after cold and heat, with an exaggerated lingering cold response and a positive EPT, indicate a vital but irreversibly inflamed pulp. Pain on chewing with positive percussion and painful biting indicates symptomatic apical periodontitis. Periodontal probing and mobility are normal. Interpret the history and all tests together.$dbt$,$dbt$Cold: exaggerated, lingering. Heat: lingering pain. EPT: positive. Percussion: positive. Palpation: may be mildly tender. Biting: painful. Probing: within normal limits. Mobility: normal.$dbt$,$dbt$Confirm the diagnosis using the full clinical examination. Assess restorability. Consider vital pulp therapy only when appropriate based on clinical findings and current evidence; otherwise, consider nonsurgical root canal treatment. Document isolation, working length, canal preparation, irrigation, obturation and the definitive coronal restoration when applicable. Refer complex cases when indicated.$dbt$,$dbj$["Take a focused pain and dental history","Select and interpret pulp sensibility and apical tests","State the pulpal and the apical diagnosis separately","Plan justified management and follow-up"]$dbj$::jsonb,$dbj$[{"key":"history","category":"History Taking","weight":20,"criteria":"Scored from the patient facts the student actually elicited. Critical facts count double.","items":[]},{"key":"examination","category":"Examination Selection","weight":15,"criteria":"Scored from the indicated examinations the student requested.","items":[]},{"key":"reasoning","category":"Clinical Reasoning","weight":20,"criteria":"","items":[{"id":"reasoning_1","text":"Links spontaneous, night and lingering thermal pain to irreversible pulpal inflammation."},{"id":"reasoning_2","text":"Links pain on chewing, percussion and biting to apical inflammation."}]},{"key":"diagnosis","category":"Diagnosis","weight":20,"criteria":"","items":[{"id":"diagnosis_1","text":"States the pulpal diagnosis: Symptomatic Irreversible Pulpitis."},{"id":"diagnosis_2","text":"States the apical diagnosis: Symptomatic Apical Periodontitis."},{"id":"diagnosis_3","text":"Identifies tooth 36."}]},{"key":"radiograph","category":"Radiographic Interpretation","weight":10,"criteria":"","items":[{"id":"radiograph_1","text":"Identifies deep caries approaching the pulp."},{"id":"radiograph_2","text":"Does not require a definite periapical radiolucency for the diagnosis."}]},{"key":"treatment","category":"Treatment Planning","weight":10,"criteria":"","items":[{"id":"treatment_1","text":"Assesses restorability."},{"id":"treatment_2","text":"Considers vital pulp therapy only when appropriate, otherwise nonsurgical root canal treatment."},{"id":"treatment_3","text":"Plans a definitive coronal restoration and follow-up."}]},{"key":"communication","category":"Patient Communication","weight":5,"criteria":"","items":[{"id":"communication_1","text":"Explains the findings and the options to the patient in plain language."}]}]$dbj$::jsonb,$dbt$$dbt$,$dbt$Deep caries approaching the pulp. Possible periodontal ligament space widening. A definite periapical radiolucency is not required for this diagnosis.$dbt$,$dbt$Review symptoms and clinical findings. Monitor tenderness, function, swelling and restoration integrity. Perform radiographic follow-up when clinically indicated.$dbt$,$dbt$$dbt$,$dbj$["Spontaneous pain and night pain","Lingering pain after cold and heat","Positive percussion and painful biting"]$dbj$::jsonb,$dbj$["Periodontal probing within normal limits","Normal mobility"]$dbj$::jsonb,$dbj$[]$dbj$::jsonb,$dbj$[]$dbj$::jsonb) ON CONFLICT (case_id) DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000036',$dbt$cold$dbt$,$dbt$Cold test$dbt$,$dbt$اختبار البرودة$dbt$,$dbt$Tooth 36: exaggerated response with lingering pain.$dbt$,$dbt$السن 36: استجابة مبالغ فيها مع ألم مستمر.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,1) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000036',$dbt$heat$dbt$,$dbt$Heat test$dbt$,$dbt$اختبار الحرارة$dbt$,$dbt$Tooth 36: lingering painful response.$dbt$,$dbt$السن 36: استجابة مؤلمة مستمرة.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,2) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000036',$dbt$ept$dbt$,$dbt$Electric pulp test$dbt$,$dbt$اختبار اللب الكهربائي$dbt$,$dbt$Tooth 36: positive response.$dbt$,$dbt$السن 36: استجابة إيجابية.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,3) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000036',$dbt$percussion$dbt$,$dbt$Percussion test$dbt$,$dbt$اختبار القرع$dbt$,$dbt$Tooth 36: positive (tender to percussion).$dbt$,$dbt$السن 36: إيجابي (ألم عند القرع).$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,4) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000036',$dbt$palpation$dbt$,$dbt$Palpation$dbt$,$dbt$الجس$dbt$,$dbt$Tooth 36: may be mildly tender to palpation.$dbt$,$dbt$السن 36: قد يوجد ألم خفيف عند الجس.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,5) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000036',$dbt$bite$dbt$,$dbt$Bite test$dbt$,$dbt$اختبار العض$dbt$,$dbt$Tooth 36: painful on biting.$dbt$,$dbt$السن 36: مؤلم عند العض.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,6) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000036',$dbt$probing$dbt$,$dbt$Periodontal probing$dbt$,$dbt$سبر اللثة$dbt$,$dbt$Tooth 36: probing depths within normal limits.$dbt$,$dbt$السن 36: أعماق السبر ضمن الحدود الطبيعية.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,7) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000036',$dbt$mobility$dbt$,$dbt$Mobility assessment$dbt$,$dbt$تقييم حركة السن$dbt$,$dbt$Tooth 36: normal mobility.$dbt$,$dbt$السن 36: الحركة طبيعية.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,8) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000036',$dbt$radiograph$dbt$,$dbt$Radiographic examination$dbt$,$dbt$الفحص الشعاعي$dbt$,$dbt$Predefined educational description only; no image supplied. Tooth 36: deep caries approaching the pulp. Possible widening of the periodontal ligament space. A definite periapical radiolucency is not required for this diagnosis.$dbt$,$dbt$وصف تعليمي محدد مسبقًا فقط؛ لا توجد صورة. السن 36: تسوّس عميق يقترب من اللب. احتمال توسّع في مسافة الرباط حول السني. لا يُشترط وجود شفافية ذروية واضحة لهذا التشخيص.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,9) ON CONFLICT DO NOTHING;
INSERT INTO public.clinical_cases(id,title,title_ar,specialty,difficulty,status,ai_generated,university_id,summary,summary_ar,learning_objectives,patient_public,estimated_minutes,topic,case_type)
VALUES('44444444-4444-4444-8444-000000000011',$dbt$Fatima, 32 — tooth 11$dbt$,$dbt$فاطمة، 32 — السن 11$dbt$,$dbt$Endodontics$dbt$,$dbt$Intermediate$dbt$,'Under Review',true,'22222222-2222-4222-8222-222222222222',$dbt$Fictional educational patient. A 32-year-old woman with a previously traumatised maxillary right central incisor (tooth 11) and no current symptoms.$dbt$,$dbt$مريضة افتراضية تعليمية. امرأة عمرها 32 عامًا لديها قاطعة مركزية علوية يمنى (السن 11) تعرّضت لرضّ سابق ولا توجد أعراض حالية.$dbt$,$dbj$["Take a focused pain and dental history","Select and interpret pulp sensibility and apical tests","State the pulpal and the apical diagnosis separately","Plan justified management and follow-up"]$dbj$::jsonb,$dbj${"name":"Fatima","name_ar":"فاطمة","age":32,"sex":"female","portrait":"","personality_type":"calm","chiefComplaint":"My upper right front tooth was injured in the past and I would like it checked.","chiefComplaint_ar":"تعرّض سنّي الأمامي العلوي الأيمن لإصابة في الماضي وأريد فحصه."}$dbj$::jsonb,20,$dbt$Pulpal and apical diagnosis$dbt$,$dbt$Simulated / Educational$dbt$) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.patient_facts(case_id,identity,personality,personality_type,voice,facts) VALUES('44444444-4444-4444-8444-000000000011',$dbj${"name":"Fatima","name_ar":"فاطمة","age":32,"sex":"female","occupation":"","chiefComplaint":"My upper right front tooth was injured in the past and I would like it checked.","chiefComplaint_ar":"تعرّض سنّي الأمامي العلوي الأيمن لإصابة في الماضي وأريد فحصه.","portrait":""}$dbj$::jsonb,$dbt$Answers politely in short first-person sentences and only shares what is asked. Communication style never changes the facts.$dbt$,$dbt$calm$dbt$,$dbt$Kore$dbt$,$dbj$[{"id":"identity","category":"chief_complaint","topic":"Name and age","answer":"My name is Fatima. I am 32 years old.","answer_ar":"اسمي فاطمة وعمري 32 سنة.","visibility":"natural","critical":false},{"id":"trauma","category":"hpi","topic":"Previous dental trauma","answer":"That upper right front tooth was injured in the past.","answer_ar":"هذا السن الأمامي العلوي الأيمن تعرّض لإصابة في الماضي.","visibility":"natural","critical":true},{"id":"spontaneous","category":"pain","topic":"Spontaneous pain","answer":"I have no pain at the moment; it never hurts on its own.","answer_ar":"لا يوجد ألم حاليًا، ولا يؤلمني من تلقاء نفسه.","visibility":"asked","critical":true},{"id":"chewing","category":"pain","topic":"Pain when chewing","answer":"It does not hurt when I chew.","answer_ar":"لا يؤلمني عند المضغ.","visibility":"asked","critical":false},{"id":"swelling","category":"hpi","topic":"Swelling or discharge","answer":"I have not had any swelling or discharge.","answer_ar":"لم يظهر أي تورّم أو إفرازات.","visibility":"asked","critical":true},{"id":"previous_rct","category":"hpi","topic":"Previous root canal treatment","answer":"That tooth has never had root canal treatment.","answer_ar":"لم يُجرَ لهذا السن علاج عصب من قبل.","visibility":"asked","critical":true}]$dbj$::jsonb) ON CONFLICT (case_id) DO NOTHING;
INSERT INTO public.clinical_keys(case_id,diagnosis,pulpal_diagnosis,apical_diagnosis,differentials,reasoning,expected_findings,treatment_plan,objectives,rubric,interpretation,radiographic_interpretation,follow_up,patient_education,critical_findings,negative_findings,common_mistakes,reading_list)
VALUES('44444444-4444-4444-8444-000000000011',$dbt$Pulp Necrosis with Asymptomatic Apical Periodontitis$dbt$,$dbt$Pulp Necrosis$dbt$,$dbt$Asymptomatic Apical Periodontitis$dbt$,$dbj$["Previously treated tooth (excluded: no previous root canal treatment)","Symptomatic apical periodontitis (excluded: percussion, palpation and biting negative)"]$dbj$::jsonb,$dbt$Previous trauma with no response to cold, heat and EPT supports pulp necrosis. Do not diagnose pulp necrosis from one negative sensibility test alone: compare responses with adjacent and contralateral control teeth and interpret all findings together. Negative percussion, palpation and biting with a periapical radiolucency and no symptoms indicate asymptomatic apical periodontitis.$dbt$,$dbt$Cold: no response. Heat: no response. EPT: no response. Percussion: negative. Palpation: negative. Biting: negative. Probing: within normal limits. Mobility: normal.$dbt$,$dbt$Confirm the diagnosis using history, clinical tests and radiographic findings. Assess restorability and the periapical lesion. Consider nonsurgical root canal treatment when indicated. Document rubber dam isolation, working length, canal preparation, irrigation, obturation and the definitive restoration. Refer if the case is complex.$dbt$,$dbj$["Take a focused pain and dental history","Select and interpret pulp sensibility and apical tests","State the pulpal and the apical diagnosis separately","Plan justified management and follow-up"]$dbj$::jsonb,$dbj$[{"key":"history","category":"History Taking","weight":20,"criteria":"Scored from the patient facts the student actually elicited. Critical facts count double.","items":[]},{"key":"examination","category":"Examination Selection","weight":15,"criteria":"Scored from the indicated examinations the student requested.","items":[]},{"key":"reasoning","category":"Clinical Reasoning","weight":20,"criteria":"","items":[{"id":"reasoning_1","text":"Compares sensibility responses with adjacent and contralateral control teeth."},{"id":"reasoning_2","text":"Does not rely on a single negative sensibility test; interprets all findings together."}]},{"key":"diagnosis","category":"Diagnosis","weight":20,"criteria":"","items":[{"id":"diagnosis_1","text":"States the pulpal diagnosis: Pulp Necrosis."},{"id":"diagnosis_2","text":"States the apical diagnosis: Asymptomatic Apical Periodontitis."},{"id":"diagnosis_3","text":"Identifies tooth 11."}]},{"key":"radiograph","category":"Radiographic Interpretation","weight":10,"criteria":"","items":[{"id":"radiograph_1","text":"Identifies the periapical radiolucency associated with tooth 11."}]},{"key":"treatment","category":"Treatment Planning","weight":10,"criteria":"","items":[{"id":"treatment_1","text":"Assesses restorability and the periapical lesion."},{"id":"treatment_2","text":"Considers nonsurgical root canal treatment when indicated."},{"id":"treatment_3","text":"Plans radiographic follow-up at approximately 12 months and monitoring until healing."}]},{"key":"communication","category":"Patient Communication","weight":5,"criteria":"","items":[{"id":"communication_1","text":"Explains the findings and the options to the patient in plain language."}]}]$dbj$::jsonb,$dbt$$dbt$,$dbt$Periapical radiolucency associated with tooth 11.$dbt$,$dbt$Clinical review. Radiographic follow-up at approximately 12 months when appropriate. Continue monitoring until healing or a clear healing trend is established. Record whether the lesion resolves, decreases, remains unchanged or progresses.$dbt$,$dbt$$dbt$,$dbj$["Previous dental trauma","No response to cold, heat and EPT","Periapical radiolucency associated with tooth 11"]$dbj$::jsonb,$dbj$["No spontaneous pain and no pain during chewing","No swelling or discharge","No previous root canal treatment","Percussion, palpation and biting negative"]$dbj$::jsonb,$dbj$["Diagnosing pulp necrosis from a single negative sensibility test without comparing control teeth."]$dbj$::jsonb,$dbj$[]$dbj$::jsonb) ON CONFLICT (case_id) DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000011',$dbt$cold$dbt$,$dbt$Cold test$dbt$,$dbt$اختبار البرودة$dbt$,$dbt$Tooth 11: no response. Compare with adjacent and contralateral control teeth.$dbt$,$dbt$السن 11: لا توجد استجابة. قارن مع الأسنان المجاورة والمقابلة كأسنان شاهدة.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,1) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000011',$dbt$heat$dbt$,$dbt$Heat test$dbt$,$dbt$اختبار الحرارة$dbt$,$dbt$Tooth 11: no response.$dbt$,$dbt$السن 11: لا توجد استجابة.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,2) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000011',$dbt$ept$dbt$,$dbt$Electric pulp test$dbt$,$dbt$اختبار اللب الكهربائي$dbt$,$dbt$Tooth 11: no response.$dbt$,$dbt$السن 11: لا توجد استجابة.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,3) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000011',$dbt$percussion$dbt$,$dbt$Percussion test$dbt$,$dbt$اختبار القرع$dbt$,$dbt$Tooth 11: negative.$dbt$,$dbt$السن 11: سلبي.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,4) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000011',$dbt$palpation$dbt$,$dbt$Palpation$dbt$,$dbt$الجس$dbt$,$dbt$Tooth 11: negative.$dbt$,$dbt$السن 11: سلبي.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,5) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000011',$dbt$bite$dbt$,$dbt$Bite test$dbt$,$dbt$اختبار العض$dbt$,$dbt$Tooth 11: negative.$dbt$,$dbt$السن 11: سلبي.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,6) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000011',$dbt$probing$dbt$,$dbt$Periodontal probing$dbt$,$dbt$سبر اللثة$dbt$,$dbt$Tooth 11: probing depths within normal limits.$dbt$,$dbt$السن 11: أعماق السبر ضمن الحدود الطبيعية.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,7) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000011',$dbt$mobility$dbt$,$dbt$Mobility assessment$dbt$,$dbt$تقييم حركة السن$dbt$,$dbt$Tooth 11: normal mobility.$dbt$,$dbt$السن 11: الحركة طبيعية.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,8) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000011',$dbt$radiograph$dbt$,$dbt$Radiographic examination$dbt$,$dbt$الفحص الشعاعي$dbt$,$dbt$Predefined educational description only; no image supplied. Periapical radiolucency associated with tooth 11.$dbt$,$dbt$وصف تعليمي محدد مسبقًا فقط؛ لا توجد صورة. شفافية ذروية مرتبطة بالسن 11.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,9) ON CONFLICT DO NOTHING;
INSERT INTO public.clinical_cases(id,title,title_ar,specialty,difficulty,status,ai_generated,university_id,summary,summary_ar,learning_objectives,patient_public,estimated_minutes,topic,case_type)
VALUES('44444444-4444-4444-8444-000000000046',$dbt$Yousef, 24 — tooth 46$dbt$,$dbt$يوسف، 24 — السن 46$dbt$,$dbt$Endodontics$dbt$,$dbt$Intermediate$dbt$,'Under Review',true,'22222222-2222-4222-8222-222222222222',$dbt$Fictional educational patient. A 24-year-old man with brief sensitivity in the mandibular right first molar (tooth 46).$dbt$,$dbt$مريض افتراضي تعليمي. رجل عمره 24 عامًا يشكو من حساسية قصيرة في الرحى الأولى السفلية اليمنى (السن 46).$dbt$,$dbj$["Take a focused pain and dental history","Select and interpret pulp sensibility and apical tests","State the pulpal and the apical diagnosis separately","Plan justified management and follow-up"]$dbj$::jsonb,$dbj${"name":"Yousef","name_ar":"يوسف","age":24,"sex":"male","portrait":"","personality_type":"calm","chiefComplaint":"My lower right back tooth is sensitive to cold and sweet things for a moment.","chiefComplaint_ar":"ضرسي السفلي الأيمن الخلفي يتحسّس من البارد والحلويات للحظة."}$dbj$::jsonb,20,$dbt$Pulpal and apical diagnosis$dbt$,$dbt$Simulated / Educational$dbt$) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.patient_facts(case_id,identity,personality,personality_type,voice,facts) VALUES('44444444-4444-4444-8444-000000000046',$dbj${"name":"Yousef","name_ar":"يوسف","age":24,"sex":"male","occupation":"","chiefComplaint":"My lower right back tooth is sensitive to cold and sweet things for a moment.","chiefComplaint_ar":"ضرسي السفلي الأيمن الخلفي يتحسّس من البارد والحلويات للحظة.","portrait":""}$dbj$::jsonb,$dbt$Answers politely in short first-person sentences and only shares what is asked. Communication style never changes the facts.$dbt$,$dbt$calm$dbt$,$dbt$Kore$dbt$,$dbj$[{"id":"identity","category":"chief_complaint","topic":"Name and age","answer":"My name is Yousef. I am 24 years old.","answer_ar":"اسمي يوسف وعمري 24 سنة.","visibility":"natural","critical":false},{"id":"sensitivity","category":"chief_complaint","topic":"Triggers","answer":"I get a brief sensitivity with cold and sweet things.","answer_ar":"أشعر بحساسية قصيرة مع الأشياء الباردة والحلوة.","visibility":"natural","critical":true},{"id":"duration","category":"pain","topic":"How long the pain lasts","answer":"It disappears quickly once the cold or sweet thing is gone. It does not linger.","answer_ar":"تزول بسرعة بعد زوال الشيء البارد أو الحلو، ولا تستمر.","visibility":"asked","critical":true},{"id":"spontaneous","category":"pain","topic":"Spontaneous pain","answer":"It never hurts on its own.","answer_ar":"لا يؤلمني أبدًا من تلقاء نفسه.","visibility":"asked","critical":true},{"id":"night","category":"pain","topic":"Night pain","answer":"It does not hurt at night.","answer_ar":"لا يؤلمني في الليل.","visibility":"asked","critical":true},{"id":"chewing","category":"pain","topic":"Pain when chewing","answer":"It does not hurt when I chew.","answer_ar":"لا يؤلمني عند المضغ.","visibility":"asked","critical":false}]$dbj$::jsonb) ON CONFLICT (case_id) DO NOTHING;
INSERT INTO public.clinical_keys(case_id,diagnosis,pulpal_diagnosis,apical_diagnosis,differentials,reasoning,expected_findings,treatment_plan,objectives,rubric,interpretation,radiographic_interpretation,follow_up,patient_education,critical_findings,negative_findings,common_mistakes,reading_list)
VALUES('44444444-4444-4444-8444-000000000046',$dbt$Reversible Pulpitis with Normal Apical Tissues$dbt$,$dbt$Reversible Pulpitis$dbt$,$dbt$Normal Apical Tissues$dbt$,$dbj$["Symptomatic irreversible pulpitis (excluded: no spontaneous, night or lingering pain)"]$dbj$::jsonb,$dbt$Brief sensitivity to cold and sweet that disappears quickly after the stimulus is removed, with no spontaneous, night or lingering pain, a brief cold response and an EPT response comparable to control teeth, indicates reversible pulpitis. Negative percussion, palpation and biting with normal periapical tissues on the radiograph indicate normal apical tissues.$dbt$,$dbt$Cold: brief sharp response that disappears within seconds. Heat: no significant or lingering painful response. EPT: positive, comparable to control teeth. Percussion: negative. Palpation: negative. Biting: negative. Probing: within normal limits. Mobility: normal.$dbt$,$dbt$Conservative caries management. Selective caries removal when indicated. Protect the pulp and provide a well-sealed, durable restoration. Avoid unnecessary root canal treatment. Reassess if symptoms persist or worsen.$dbt$,$dbj$["Take a focused pain and dental history","Select and interpret pulp sensibility and apical tests","State the pulpal and the apical diagnosis separately","Plan justified management and follow-up"]$dbj$::jsonb,$dbj$[{"key":"history","category":"History Taking","weight":20,"criteria":"Scored from the patient facts the student actually elicited. Critical facts count double.","items":[]},{"key":"examination","category":"Examination Selection","weight":15,"criteria":"Scored from the indicated examinations the student requested.","items":[]},{"key":"reasoning","category":"Clinical Reasoning","weight":20,"criteria":"","items":[{"id":"reasoning_1","text":"Uses the short duration of pain after the stimulus to distinguish reversible from irreversible pulpitis."},{"id":"reasoning_2","text":"Notes the absence of spontaneous, night and chewing pain."}]},{"key":"diagnosis","category":"Diagnosis","weight":20,"criteria":"","items":[{"id":"diagnosis_1","text":"States the pulpal diagnosis: Reversible Pulpitis."},{"id":"diagnosis_2","text":"States the apical diagnosis: Normal Apical Tissues."},{"id":"diagnosis_3","text":"Identifies tooth 46."}]},{"key":"radiograph","category":"Radiographic Interpretation","weight":10,"criteria":"","items":[{"id":"radiograph_1","text":"Identifies caries extending into dentin."},{"id":"radiograph_2","text":"Recognises normal periapical tissues with no radiolucency."}]},{"key":"treatment","category":"Treatment Planning","weight":10,"criteria":"","items":[{"id":"treatment_1","text":"Plans conservative caries management with a well-sealed restoration."},{"id":"treatment_2","text":"Avoids unnecessary root canal treatment."},{"id":"treatment_3","text":"Plans review and reassessment if symptoms persist."}]},{"key":"communication","category":"Patient Communication","weight":5,"criteria":"","items":[{"id":"communication_1","text":"Explains the findings and the options to the patient in plain language."}]}]$dbj$::jsonb,$dbt$$dbt$,$dbt$Caries extending into dentin or deep dentin. Normal periapical tissues. No periapical radiolucency.$dbt$,$dbt$Clinical review after restoration. Reassess cold sensitivity. Repeat pulp sensibility tests if symptoms persist. Consider a six-month review when clinically appropriate.$dbt$,$dbt$$dbt$,$dbj$["Pain disappears quickly after the stimulus is removed","No spontaneous, night or lingering pain","Normal periapical tissues"]$dbj$::jsonb,$dbj$["No pain during chewing","Percussion, palpation and biting negative","No periapical radiolucency"]$dbj$::jsonb,$dbj$["Planning root canal treatment when the findings support a reversible condition."]$dbj$::jsonb,$dbj$[]$dbj$::jsonb) ON CONFLICT (case_id) DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000046',$dbt$cold$dbt$,$dbt$Cold test$dbt$,$dbt$اختبار البرودة$dbt$,$dbt$Tooth 46: brief sharp response that disappears within seconds.$dbt$,$dbt$السن 46: استجابة حادة قصيرة تزول خلال ثوانٍ.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,1) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000046',$dbt$heat$dbt$,$dbt$Heat test$dbt$,$dbt$اختبار الحرارة$dbt$,$dbt$Tooth 46: no significant or lingering painful response.$dbt$,$dbt$السن 46: لا توجد استجابة مؤلمة مهمة أو مستمرة.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,2) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000046',$dbt$ept$dbt$,$dbt$Electric pulp test$dbt$,$dbt$اختبار اللب الكهربائي$dbt$,$dbt$Tooth 46: positive response comparable to control teeth.$dbt$,$dbt$السن 46: استجابة إيجابية مماثلة للأسنان الشاهدة.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,3) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000046',$dbt$percussion$dbt$,$dbt$Percussion test$dbt$,$dbt$اختبار القرع$dbt$,$dbt$Tooth 46: negative.$dbt$,$dbt$السن 46: سلبي.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,4) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000046',$dbt$palpation$dbt$,$dbt$Palpation$dbt$,$dbt$الجس$dbt$,$dbt$Tooth 46: negative.$dbt$,$dbt$السن 46: سلبي.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,5) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000046',$dbt$bite$dbt$,$dbt$Bite test$dbt$,$dbt$اختبار العض$dbt$,$dbt$Tooth 46: negative.$dbt$,$dbt$السن 46: سلبي.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,6) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000046',$dbt$probing$dbt$,$dbt$Periodontal probing$dbt$,$dbt$سبر اللثة$dbt$,$dbt$Tooth 46: probing depths within normal limits.$dbt$,$dbt$السن 46: أعماق السبر ضمن الحدود الطبيعية.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,7) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000046',$dbt$mobility$dbt$,$dbt$Mobility assessment$dbt$,$dbt$تقييم حركة السن$dbt$,$dbt$Tooth 46: normal mobility.$dbt$,$dbt$السن 46: الحركة طبيعية.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,8) ON CONFLICT DO NOTHING;
INSERT INTO public.examinations(case_id,id,name,name_ar,result,result_ar,instructions,interpretation,image_path,recommended,sort_order) VALUES('44444444-4444-4444-8444-000000000046',$dbt$radiograph$dbt$,$dbt$Radiographic examination$dbt$,$dbt$الفحص الشعاعي$dbt$,$dbt$Predefined educational description only; no image supplied. Tooth 46: caries extending into dentin or deep dentin. Normal periapical tissues. No periapical radiolucency.$dbt$,$dbt$وصف تعليمي محدد مسبقًا فقط؛ لا توجد صورة. السن 46: تسوّس يمتد إلى العاج أو العاج العميق. الأنسجة حول الذروية طبيعية. لا توجد شفافية ذروية.$dbt$,$dbt$$dbt$,$dbt$$dbt$,'',true,9) ON CONFLICT DO NOTHING;

