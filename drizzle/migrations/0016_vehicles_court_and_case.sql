ALTER TABLE public.vehicles
  ADD COLUMN jurisdiction text,
  ADD COLUMN case_number text;

COMMENT ON COLUMN public.vehicles.jurisdiction IS 'Court Names associated with this vehicle, used by the per-person vehicle search';
COMMENT ON COLUMN public.vehicles.case_number IS 'Optional case number linked to this vehicle, used by the per-person vehicle search';