CREATE TABLE public.ticket_templates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
 violation text NOT NULL CHECK (length(btrim(violation)) BETWEEN 1 AND 200),
 fine_amount numeric(10,2) NOT NULL CHECK (fine_amount >= 0),
 location text NOT NULL DEFAULT '' CHECK (length(location) <= 200),
 notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
 active boolean NOT NULL DEFAULT true,
 created_by uuid NOT NULL DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.ticket_templates TO authenticated;
GRANT ALL ON public.ticket_templates TO service_role;
ALTER TABLE public.ticket_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read ticket templates" ON public.ticket_templates FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff create ticket templates" ON public.ticket_templates FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()) AND created_by = auth.uid());
CREATE POLICY "Staff update ticket templates" ON public.ticket_templates FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER audit_record_changes AFTER INSERT OR UPDATE OR DELETE ON public.ticket_templates FOR EACH ROW EXECUTE FUNCTION public.capture_record_change();