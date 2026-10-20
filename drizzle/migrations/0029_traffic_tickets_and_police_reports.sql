CREATE TABLE public.traffic_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  ticket_number text NOT NULL DEFAULT ('TT-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  violation text NOT NULL,
  violation_date date NOT NULL DEFAULT current_date,
  location text,
  plate_number text,
  fine_amount numeric(10,2),
  officer_name text,
  status text NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','paid','contested','dismissed')),
  notes text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX traffic_tickets_number_idx ON public.traffic_tickets(ticket_number);
CREATE INDEX traffic_tickets_person_idx ON public.traffic_tickets(person_id, violation_date DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.traffic_tickets TO authenticated;
GRANT ALL ON public.traffic_tickets TO service_role;
ALTER TABLE public.traffic_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff full access" ON public.traffic_tickets FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TABLE public.police_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  report_number text NOT NULL DEFAULT ('PR-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  report_type text NOT NULL,
  incident_date date NOT NULL DEFAULT current_date,
  location text,
  person_role text NOT NULL DEFAULT 'subject' CHECK (person_role IN ('subject','suspect','victim','witness','complainant')),
  summary text NOT NULL,
  officer_name text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','under_investigation','closed')),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX police_reports_number_idx ON public.police_reports(report_number);
CREATE INDEX police_reports_person_idx ON public.police_reports(person_id, incident_date DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.police_reports TO authenticated;
GRANT ALL ON public.police_reports TO service_role;
ALTER TABLE public.police_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff full access" ON public.police_reports FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['traffic_tickets','police_reports'] LOOP
  EXECUTE format('CREATE POLICY "Admin or manager deletion only" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (public.can_delete_records(auth.uid()))', t);
  EXECUTE format('CREATE TRIGGER audit_record_changes AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.capture_record_change()', t);
  EXECUTE format('CREATE TRIGGER guard_record_deletion BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.guard_record_delete()', t);
 END LOOP;
END $$;