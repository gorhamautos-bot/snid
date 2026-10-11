ALTER TABLE public.person_files ADD COLUMN IF NOT EXISTS document_type text;
ALTER TABLE public.person_files ADD COLUMN IF NOT EXISTS document_date date;

CREATE TABLE public.family_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  related_person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  relationship text NOT NULL CHECK (relationship IN ('spouse','child','parent')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (person_id <> related_person_id),
  UNIQUE (person_id, related_person_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.family_relationships TO anon, authenticated;
GRANT ALL ON public.family_relationships TO service_role;
ALTER TABLE public.family_relationships ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_all_family ON public.family_relationships FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);