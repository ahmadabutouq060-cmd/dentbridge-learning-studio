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

