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