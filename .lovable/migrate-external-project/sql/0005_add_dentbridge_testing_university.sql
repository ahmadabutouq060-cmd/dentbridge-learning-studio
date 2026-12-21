INSERT INTO public.universities (id, name, join_code)
SELECT '33333333-3333-4333-8333-333333333333', 'DENTBRIDGE Testing University', '1111'
WHERE NOT EXISTS (
  SELECT 1 FROM public.universities
  WHERE id = '33333333-3333-4333-8333-333333333333'
     OR join_code = '1111'
     OR name = 'DENTBRIDGE Testing University'
);