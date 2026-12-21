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