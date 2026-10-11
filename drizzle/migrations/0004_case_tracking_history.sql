ALTER TABLE public.person_files ADD COLUMN IF NOT EXISTS criminal_record_id uuid REFERENCES public.criminal_records(id) ON DELETE SET NULL;
ALTER TABLE public.family_relationships ADD COLUMN IF NOT EXISTS marriage_date date;

CREATE TABLE public.case_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  criminal_record_id uuid NOT NULL REFERENCES public.criminal_records(id) ON DELETE CASCADE,
  status text,
  status_date date,
  sentence text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.case_status_history (criminal_record_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_status_history TO anon, authenticated;
GRANT ALL ON public.case_status_history TO service_role;
ALTER TABLE public.case_status_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_all_case_history ON public.case_status_history FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Starting point for existing cases
INSERT INTO public.case_status_history (criminal_record_id, status, status_date, sentence, notes)
SELECT id, status, offense_date, sentence, 'Initial record' FROM public.criminal_records;