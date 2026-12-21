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
