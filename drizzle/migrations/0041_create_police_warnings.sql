CREATE TABLE public.police_warnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES public.people(id),
  warning_number text NOT NULL DEFAULT ((('PW-'::text || to_char(now(), 'YYYYMMDD'::text)) || '-'::text) || upper(substr(replace((gen_random_uuid())::text, '-'::text, ''::text), 1, 6))),
  warning_type text NOT NULL,
  issued_date date NOT NULL DEFAULT CURRENT_DATE,
  location text,
  summary text NOT NULL,
  officer_name text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.police_warnings TO authenticated;
GRANT ALL ON public.police_warnings TO service_role;
ALTER TABLE public.police_warnings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff full access" ON public.police_warnings AS PERMISSIVE FOR ALL TO authenticated USING (is_staff(auth.uid())) WITH CHECK (is_staff(auth.uid()));
CREATE POLICY "Admin or manager deletion only" ON public.police_warnings AS RESTRICTIVE FOR DELETE TO authenticated USING (can_delete_records(auth.uid()));