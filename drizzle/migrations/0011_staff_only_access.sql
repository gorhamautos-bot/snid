CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
INSERT INTO public.profiles (id, email) SELECT id, email FROM auth.users ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.grant_staff_access(_target uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only admins can grant access'; END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (_target, 'user') ON CONFLICT DO NOTHING;
END $$;
CREATE OR REPLACE FUNCTION public.revoke_staff_access(_target uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only admins can remove access'; END IF;
  IF _target = auth.uid() THEN RAISE EXCEPTION 'You cannot remove your own access'; END IF;
  DELETE FROM public.user_roles WHERE user_id = _target;
END $$;
REVOKE EXECUTE ON FUNCTION public.grant_staff_access(uuid), public.revoke_staff_access(uuid), public.is_staff(uuid), public.claim_first_admin() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.grant_staff_access(uuid), public.revoke_staff_access(uuid), public.is_staff(uuid), public.claim_first_admin() TO authenticated;

DO $$
DECLARE t text; p record;
BEGIN
  FOREACH t IN ARRAY ARRAY['people','criminal_records','family_relationships','person_files','vehicles','case_status_history','courts'] LOOP
    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=t LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
    END LOOP;
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('CREATE POLICY "Staff full access" ON public.%I FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()))', t);
  END LOOP;
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname IN (
    'public_delete_person_files_storage','public_write_person_files_storage','public_read_person_files_storage',
    'Signed-in users can remove files','Signed-in users can upload files','Signed-in users can read files') LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', p.policyname);
  END LOOP;
END $$;

CREATE POLICY "Staff manage person files" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'person-files' AND public.is_staff(auth.uid()))
  WITH CHECK (bucket_id = 'person-files' AND public.is_staff(auth.uid()));