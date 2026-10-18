CREATE OR REPLACE FUNCTION public.set_annual_plate_expiry()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$ BEGIN
  IF NEW.plate_renew_date IS NOT NULL THEN
    NEW.plate_expiry_date := (NEW.plate_renew_date + interval '1 year')::date;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.plate_renew_date IS NOT NULL THEN NEW.plate_expiry_date := NULL; END IF;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.set_annual_plate_expiry() FROM PUBLIC;
CREATE TRIGGER set_annual_plate_expiry BEFORE INSERT OR UPDATE ON public.vehicles
FOR EACH ROW EXECUTE FUNCTION public.set_annual_plate_expiry();
COMMENT ON FUNCTION public.set_annual_plate_expiry() IS 'Derives expiry one calendar year after renewal, clamping February 29 to February 28. Preserves existing expiry-only records until a renewal date is entered.';