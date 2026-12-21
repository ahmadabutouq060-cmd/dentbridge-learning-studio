CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

CREATE TABLE public.case_search_vectors (
  case_id uuid PRIMARY KEY REFERENCES public.clinical_cases(id) ON DELETE CASCADE,
  content_hash text NOT NULL,
  embedding extensions.vector(3072) NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.case_search_vectors TO service_role;
ALTER TABLE public.case_search_vectors ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.case_search_vectors IS 'Server-only search vectors for symptom search. No user policies on purpose.';

CREATE FUNCTION public.match_case_vectors(query text, case_ids uuid[])
RETURNS TABLE (case_id uuid, similarity double precision)
LANGUAGE sql STABLE
SET search_path = public, extensions
AS $$
  SELECT v.case_id, 1 - (v.embedding <=> query::extensions.vector(3072)) AS similarity
  FROM public.case_search_vectors v
  WHERE v.case_id = ANY(case_ids)
  ORDER BY v.embedding <=> query::extensions.vector(3072)
$$;
REVOKE ALL ON FUNCTION public.match_case_vectors(text, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_case_vectors(text, uuid[]) TO service_role;