ALTER TABLE public.people
  ADD COLUMN national_id_issued_date date,
  ADD COLUMN national_id_expiry_date date,
  ADD COLUMN driver_license_number text,
  ADD COLUMN driver_license_issued_date date,
  ADD COLUMN driver_license_expiry_date date;
COMMENT ON COLUMN public.people.national_id_issued_date IS 'Staff-only national identification issue date';
COMMENT ON COLUMN public.people.national_id_expiry_date IS 'Staff-only national identification expiry date';
COMMENT ON COLUMN public.people.driver_license_number IS 'Staff-only driver license number';