REVOKE ALL ON public.doctor_settings, public.clinical_groups, public.clinical_group_members, public.doctor_students, public.audit_logs, public.role_history, public.assignments, public.student_feedback, public.platform_settings FROM anon, authenticated;
GRANT SELECT ON public.doctor_settings, public.clinical_groups, public.clinical_group_members, public.doctor_students, public.audit_logs, public.role_history, public.assignments, public.student_feedback, public.platform_settings TO authenticated;
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.my_group_ids() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.visible_student_ids() FROM PUBLIC, anon;