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
