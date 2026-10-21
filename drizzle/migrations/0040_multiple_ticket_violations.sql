ALTER TABLE public.traffic_tickets ADD COLUMN violations jsonb;
COMMENT ON COLUMN public.traffic_tickets.violations IS 'Structured violations on one ticket; null preserves legacy single-violation tickets.';
CREATE OR REPLACE FUNCTION public.validate_ticket_violations() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE item jsonb; first_item jsonb;
BEGIN
 IF NEW.violations IS NULL THEN RETURN NEW; END IF;
 IF jsonb_typeof(NEW.violations) <> 'array' THEN RAISE EXCEPTION 'Violations must be a list'; END IF;
 IF jsonb_array_length(NEW.violations) NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'Each ticket requires 1 to 20 violations'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(NEW.violations) LOOP
  IF jsonb_typeof(item) <> 'object' OR jsonb_typeof(item->'violation') IS DISTINCT FROM 'string' OR length(btrim(item->>'violation')) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Enter a violation of 1 to 200 characters'; END IF;
  IF item->>'enhancement' IS NOT NULL AND item->>'enhancement' NOT IN ('Reckless driving','Careless driving','Driving without insurance','Overloading','Phone use while driving') THEN RAISE EXCEPTION 'Invalid enhancement'; END IF;
  IF (item->>'violation') ~* '^speed' AND (item->>'speed_limit' IS NULL OR item->>'recorded_speed' IS NULL) THEN RAISE EXCEPTION 'Speeding requires posted and recorded speeds'; END IF;
  IF item->>'speed_limit' IS NOT NULL THEN
   IF (item->>'speed_limit') !~ '^[0-9]{1,3}$' THEN RAISE EXCEPTION 'Invalid speed limit'; END IF;
   IF (item->>'speed_limit')::integer NOT BETWEEN 1 AND 400 THEN RAISE EXCEPTION 'Invalid speed limit'; END IF;
  END IF;
  IF item->>'recorded_speed' IS NOT NULL THEN
   IF (item->>'recorded_speed') !~ '^[0-9]{1,3}$' THEN RAISE EXCEPTION 'Invalid recorded speed'; END IF;
   IF (item->>'recorded_speed')::integer NOT BETWEEN 1 AND 400 THEN RAISE EXCEPTION 'Invalid recorded speed'; END IF;
  END IF;
 END LOOP;
 SELECT string_agg(value->>'violation', '; ' ORDER BY ord) INTO NEW.violation FROM jsonb_array_elements(NEW.violations) WITH ORDINALITY AS entries(value, ord);
 first_item := NEW.violations->0;
 NEW.speed_limit := (first_item->>'speed_limit')::integer;
 NEW.recorded_speed := (first_item->>'recorded_speed')::integer;
 NEW.enhancement := first_item->>'enhancement';
 RETURN NEW;
END $$;
CREATE TRIGGER validate_ticket_violations BEFORE INSERT OR UPDATE ON public.traffic_tickets FOR EACH ROW EXECUTE FUNCTION public.validate_ticket_violations();