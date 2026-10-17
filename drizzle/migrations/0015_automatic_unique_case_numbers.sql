ALTER TABLE public.criminal_records ADD COLUMN legacy_case_number text;
COMMENT ON COLUMN public.criminal_records.legacy_case_number IS 'Original case number retained for reference after conversion to automatic numbering.';
CREATE SEQUENCE public.criminal_case_number_sequence AS integer MINVALUE 1 MAXVALUE 9999 START WITH 1 NO CYCLE;
REVOKE ALL ON SEQUENCE public.criminal_case_number_sequence FROM PUBLIC, anon, authenticated;
GRANT ALL ON SEQUENCE public.criminal_case_number_sequence TO service_role;
CREATE FUNCTION public.assign_criminal_case_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE case_serial integer; case_date date;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.case_number ~ '^[0-9]{4}-(0[1-9]|1[0-2])-[0-9]{4}$' THEN
    case_serial := right(OLD.case_number, 4)::integer;
  ELSE
    BEGIN
      case_serial := nextval('public.criminal_case_number_sequence');
    EXCEPTION WHEN SQLSTATE '2200H' THEN
      RAISE EXCEPTION 'All 9,999 four-digit case identifiers have been used. No case number can be reused.';
    END;
  END IF;
  case_date := coalesce(NEW.offense_date, (NEW.created_at AT TIME ZONE 'UTC')::date, (now() AT TIME ZONE 'UTC')::date);
  NEW.case_number := to_char(case_date, 'YYYY-MM') || '-' || lpad(case_serial::text, 4, '0');
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.assign_criminal_case_number() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER assign_case_number BEFORE INSERT OR UPDATE ON public.criminal_records FOR EACH ROW EXECUTE FUNCTION public.assign_criminal_case_number();
DO $$ DECLARE existing_id uuid; BEGIN
  FOR existing_id IN SELECT id FROM public.criminal_records ORDER BY coalesce(offense_date, created_at::date), created_at, id LOOP
    UPDATE public.criminal_records SET legacy_case_number = case_number, case_number = NULL WHERE id = existing_id;
  END LOOP;
END $$;
ALTER TABLE public.criminal_records ADD CONSTRAINT criminal_records_case_number_format CHECK (case_number IS NOT NULL AND case_number ~ '^[0-9]{4}-(0[1-9]|1[0-2])-[0-9]{4}$' AND right(case_number, 4) <> '0000');
CREATE UNIQUE INDEX criminal_records_case_number_unique ON public.criminal_records(case_number);
CREATE UNIQUE INDEX criminal_records_case_serial_unique ON public.criminal_records ((right(case_number, 4)));
COMMENT ON SEQUENCE public.criminal_case_number_sequence IS 'Global non-repeating four-digit case identifiers; never cycle or restart, including after case deletion.';