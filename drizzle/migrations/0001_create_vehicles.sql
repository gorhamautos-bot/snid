CREATE TABLE public.vehicles (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people(id) on delete cascade,
  make text,
  model text,
  year text,
  color text,
  plate_number text,
  insurance text,
  created_at timestamptz not null default now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vehicles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vehicles TO anon;
GRANT ALL ON public.vehicles TO service_role;

ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view vehicles"
  ON public.vehicles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Staff can add vehicles"
  ON public.vehicles FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Staff can update vehicles"
  ON public.vehicles FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Staff can delete vehicles"
  ON public.vehicles FOR DELETE
  TO authenticated
  USING (true);

CREATE POLICY "Public can view vehicles"
  ON public.vehicles FOR ALL
  TO anon
  USING (true)
  WITH CHECK (true);
