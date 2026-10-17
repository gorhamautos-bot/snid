ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'manager';
CREATE OR REPLACE FUNCTION public.can_delete_records(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role::text IN ('admin', 'manager')); $$;
REVOKE ALL ON FUNCTION public.can_delete_records(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_delete_records(uuid) TO authenticated, service_role;
CREATE TABLE public.record_change_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 table_name text NOT NULL,
 record_id uuid NOT NULL,
 person_id uuid,
 criminal_record_id uuid,
 action text NOT NULL,
 changed_by uuid,
 changed_by_name text NOT NULL,
 changed_at timestamptz NOT NULL DEFAULT now(),
 before_values jsonb,
 after_values jsonb
);
GRANT SELECT ON public.record_change_history TO authenticated;
GRANT ALL ON public.record_change_history TO service_role;
ALTER TABLE public.record_change_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read change history" ON public.record_change_history FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE INDEX record_change_person_idx ON public.record_change_history(person_id, changed_at DESC);
CREATE INDEX record_change_case_idx ON public.record_change_history(criminal_record_id, changed_at DESC);
CREATE OR REPLACE FUNCTION public.capture_record_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE old_row jsonb; new_row jsonb; row_data jsonb; subject_id uuid; case_id uuid; actor_name text;
BEGIN
 IF TG_OP = 'UPDATE' AND (to_jsonb(OLD) - 'updated_at') IS NOT DISTINCT FROM (to_jsonb(NEW) - 'updated_at') THEN RETURN NEW; END IF;
 IF TG_OP <> 'INSERT' THEN old_row := to_jsonb(OLD); END IF;
 IF TG_OP <> 'DELETE' THEN new_row := to_jsonb(NEW); END IF;
 row_data := COALESCE(new_row, old_row);
 IF TG_TABLE_NAME = 'people' THEN subject_id := (row_data->>'id')::uuid;
 ELSIF TG_TABLE_NAME <> 'courts' THEN subject_id := (row_data->>'person_id')::uuid; END IF;
 IF TG_TABLE_NAME = 'criminal_records' THEN case_id := (row_data->>'id')::uuid;
 ELSIF TG_TABLE_NAME IN ('person_files', 'case_status_history') THEN case_id := (row_data->>'criminal_record_id')::uuid; END IF;
 IF subject_id IS NULL AND case_id IS NOT NULL THEN SELECT person_id INTO subject_id FROM public.criminal_records WHERE id = case_id; END IF;
 SELECT COALESCE(NULLIF(full_name,''), email) INTO actor_name FROM public.profiles WHERE id = auth.uid();
 actor_name := COALESCE(actor_name, auth.jwt()->>'email', CASE WHEN auth.uid() IS NULL THEN 'System' ELSE auth.uid()::text END);
 INSERT INTO public.record_change_history(table_name, record_id, person_id, criminal_record_id, action, changed_by, changed_by_name, before_values, after_values)
 VALUES (TG_TABLE_NAME, (row_data->>'id')::uuid, subject_id, case_id, TG_OP, auth.uid(), actor_name, old_row, new_row);
 IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.capture_record_change() FROM PUBLIC;
CREATE OR REPLACE FUNCTION public.guard_record_delete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$ BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.can_delete_records(auth.uid()) THEN RAISE EXCEPTION 'Only admins or managers can delete saved records' USING ERRCODE = '42501'; END IF;
 RETURN OLD;
END; $$;
REVOKE ALL ON FUNCTION public.guard_record_delete() FROM PUBLIC;
CREATE OR REPLACE FUNCTION public.keep_change_history()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$ BEGIN RAISE EXCEPTION 'Change history cannot be edited or deleted' USING ERRCODE = '42501'; END; $$;
CREATE TRIGGER immutable_change_history BEFORE UPDATE OR DELETE ON public.record_change_history FOR EACH ROW EXECUTE FUNCTION public.keep_change_history();
DO $$ DECLARE table_name text; BEGIN
 FOREACH table_name IN ARRAY ARRAY['people','criminal_records','vehicles','family_relationships','person_files','case_status_history','courts'] LOOP
 EXECUTE format('CREATE POLICY "Admin or manager deletion only" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (public.can_delete_records(auth.uid()))', table_name);
 EXECUTE format('CREATE TRIGGER audit_record_changes AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.capture_record_change()', table_name);
 EXECUTE format('CREATE TRIGGER guard_record_deletion BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.guard_record_delete()', table_name);
 END LOOP;
END; $$;
CREATE POLICY "Admin or manager file deletion only" ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING (bucket_id <> 'person-files' OR public.can_delete_records(auth.uid()));
CREATE POLICY "Admin or manager file replacement only" ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING (bucket_id <> 'person-files' OR public.can_delete_records(auth.uid())) WITH CHECK (bucket_id <> 'person-files' OR public.can_delete_records(auth.uid()));