CREATE TABLE public.courts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  jurisdiction text NOT NULL,
  case_prefix text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.courts TO anon, authenticated;
GRANT ALL ON public.courts TO service_role;
ALTER TABLE public.courts ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_all_courts ON public.courts FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
ALTER TABLE public.person_files ADD COLUMN expiry_date date;