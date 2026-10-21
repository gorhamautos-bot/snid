CREATE SEQUENCE public.traffic_ticket_number_sequence AS integer MINVALUE 1 MAXVALUE 9999 START WITH 1 NO CYCLE;
REVOKE ALL ON SEQUENCE public.traffic_ticket_number_sequence FROM PUBLIC, anon, authenticated;
GRANT ALL ON SEQUENCE public.traffic_ticket_number_sequence TO service_role;
COMMENT ON SEQUENCE public.traffic_ticket_number_sequence IS 'Global non-repeating four-digit ticket identifiers; never cycle or restart, including after ticket deletion.';
CREATE FUNCTION public.assign_traffic_ticket_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ticket_serial integer; ticket_date date;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.ticket_number := OLD.ticket_number;
    RETURN NEW;
  END IF;
  BEGIN
    ticket_serial := nextval('public.traffic_ticket_number_sequence');
  EXCEPTION WHEN SQLSTATE '2200H' THEN
    RAISE EXCEPTION 'All 9,999 four-digit ticket identifiers have been used. No ticket number can be reused.';
  END;
  ticket_date := coalesce(NEW.violation_date, (NEW.created_at AT TIME ZONE 'UTC')::date, (now() AT TIME ZONE 'UTC')::date);
  NEW.ticket_number := to_char(ticket_date, 'YYYY-MM') || '-' || lpad(ticket_serial::text, 4, '0');
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.assign_traffic_ticket_number() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER assign_ticket_number BEFORE INSERT OR UPDATE ON public.traffic_tickets FOR EACH ROW EXECUTE FUNCTION public.assign_traffic_ticket_number();
ALTER TABLE public.traffic_tickets ALTER COLUMN ticket_number DROP DEFAULT;