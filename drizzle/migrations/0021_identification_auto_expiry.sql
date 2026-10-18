COMMENT ON COLUMN public.people.driver_license_number IS 'Driver license number; expiry derived from issued date (+3 years).';
COMMENT ON COLUMN public.people.driver_license_issued_date IS 'Driver license issue date.';
COMMENT ON COLUMN public.people.driver_license_expiry_date IS 'Derived automatically: issued date + 3 years.';
COMMENT ON COLUMN public.people.national_id_expiry_date IS 'Derived automatically: issued date + 10 years.';

CREATE OR REPLACE FUNCTION public.set_identification_expiry()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.national_id_issued_date IS NOT NULL THEN
    NEW.national_id_expiry_date := (NEW.national_id_issued_date + interval '10 years')::date;
  END IF;
  IF NEW.driver_license_issued_date IS NOT NULL THEN
    NEW.driver_license_expiry_date := (NEW.driver_license_issued_date + interval '3 years')::date;
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.set_identification_expiry() FROM PUBLIC;

CREATE TRIGGER people_identification_expiry
BEFORE INSERT OR UPDATE ON public.people
FOR EACH ROW EXECUTE FUNCTION public.set_identification_expiry();

UPDATE public.people SET national_id_expiry_date = (national_id_issued_date + interval '10 years')::date WHERE national_id_issued_date IS NOT NULL;
UPDATE public.people SET driver_license_expiry_date = (driver_license_issued_date + interval '3 years')::date WHERE driver_license_issued_date IS NOT NULL;