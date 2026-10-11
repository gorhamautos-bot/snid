ALTER TABLE public.people
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS middle_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS date_of_death date,
  ADD COLUMN IF NOT EXISTS house_number text,
  ADD COLUMN IF NOT EXISTS apartment_number text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS zip_code text,
  ADD COLUMN IF NOT EXISTS country text;

CREATE INDEX IF NOT EXISTS people_last_name_idx ON public.people (last_name);

CREATE TABLE public.criminal_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  offense text NOT NULL,
  offense_date date,
  case_number text,
  jurisdiction text,
  status text,
  sentence text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX criminal_records_person_idx ON public.criminal_records (person_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.criminal_records TO authenticated;
GRANT ALL ON public.criminal_records TO service_role;
ALTER TABLE public.criminal_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can view criminal records" ON public.criminal_records FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff can add criminal records" ON public.criminal_records FOR INSERT TO authenticated WITH CHECK (auth.uid() = created_by);
CREATE POLICY "Staff can update criminal records" ON public.criminal_records FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Staff can delete criminal records" ON public.criminal_records FOR DELETE TO authenticated USING (true);