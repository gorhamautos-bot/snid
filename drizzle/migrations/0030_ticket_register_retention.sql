CREATE INDEX IF NOT EXISTS traffic_tickets_issued_at_idx ON public.traffic_tickets(created_at);
CREATE INDEX IF NOT EXISTS traffic_tickets_status_date_idx ON public.traffic_tickets(status, violation_date DESC);
CREATE INDEX IF NOT EXISTS traffic_tickets_officer_name_idx ON public.traffic_tickets(lower(officer_name));
CREATE OR REPLACE FUNCTION public.cleanup_expired_traffic_tickets()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public SET timezone = 'UTC'
AS $$
DECLARE removed integer;
BEGIN
  DELETE FROM public.traffic_tickets WHERE created_at < now() - interval '36 months';
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;
REVOKE ALL ON FUNCTION public.cleanup_expired_traffic_tickets() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_traffic_tickets() TO service_role;
COMMENT ON FUNCTION public.cleanup_expired_traffic_tickets() IS 'Daily system-only retention: remove tickets strictly more than 36 calendar months after issuance, preserving deletion audit triggers and human role guards.';