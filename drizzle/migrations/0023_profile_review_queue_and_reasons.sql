CREATE TABLE public.profile_change_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), person_id uuid NOT NULL, record_id uuid NOT NULL,
 target_table text NOT NULL CHECK (target_table IN ('people','person_files')),
 person_name text NOT NULL, requested_by uuid NOT NULL DEFAULT auth.uid(), requester_name text NOT NULL,
 reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 2000),
 before_values jsonb NOT NULL, proposed_values jsonb NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
 requested_at timestamptz NOT NULL DEFAULT now(), reviewed_by uuid, reviewer_name text, reviewed_at timestamptz, review_note text
);
GRANT SELECT ON public.profile_change_requests TO authenticated;
GRANT ALL ON public.profile_change_requests TO service_role;
ALTER TABLE public.profile_change_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read own or reviewer requests" ON public.profile_change_requests FOR SELECT TO authenticated USING (public.is_staff(auth.uid()) AND (requested_by=auth.uid() OR public.can_delete_records(auth.uid())));
CREATE INDEX profile_request_queue ON public.profile_change_requests(status,requested_at);
ALTER TABLE public.file_deletion_requests ADD COLUMN reason text NOT NULL DEFAULT 'Legacy request — no reason recorded', ADD COLUMN requester_name text, ADD COLUMN reviewer_name text, ADD COLUMN review_note text;
CREATE FUNCTION public.submit_profile_change(_record_id uuid, _target_table text, _values jsonb, _reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE original jsonb; prior jsonb; p_id uuid; p_name text; actor text; request_id uuid; allowed text[];
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 IF _reason IS NULL OR length(btrim(_reason)) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'A reason is required'; END IF;
 IF _target_table='people' THEN
 allowed:=ARRAY['first_name','middle_name','last_name','full_name','date_of_birth','date_of_death','gender','national_id','national_id_issued_date','national_id_expiry_date','driver_license_number','driver_license_issued_date','driver_license_expiry_date','phone','email','house_number','apartment_number','address','city','state','zip_code','country','notes','wanted_level','photo_path'];
 SELECT to_jsonb(p),p.id,p.full_name INTO original,p_id,p_name FROM public.people p WHERE id=_record_id;
 ELSIF _target_table='person_files' THEN
 allowed:=ARRAY['document_type','document_date','expiry_date','case_status','criminal_record_id'];
 SELECT to_jsonb(f),f.person_id,p.full_name INTO original,p_id,p_name FROM public.person_files f JOIN public.people p ON p.id=f.person_id WHERE f.id=_record_id;
 ELSE RAISE EXCEPTION 'Unsupported change type'; END IF;
 IF original IS NULL THEN RAISE EXCEPTION 'Record not found'; END IF;
 IF jsonb_typeof(_values)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(_values) k WHERE NOT k=ANY(allowed)) THEN RAISE EXCEPTION 'Unsupported fields'; END IF;
 SELECT coalesce(jsonb_object_agg(k,v),'{}'::jsonb) INTO _values FROM jsonb_each(_values) e(k,v) WHERE v IS DISTINCT FROM original->k;
 IF _values='{}'::jsonb THEN RETURN NULL; END IF;
 SELECT jsonb_object_agg(k,original->k) INTO prior FROM jsonb_object_keys(_values) k;
 SELECT coalesce(nullif(full_name,''),email,auth.uid()::text) INTO actor FROM public.profiles WHERE id=auth.uid();
 INSERT INTO public.profile_change_requests(person_id,record_id,target_table,person_name,requester_name,reason,before_values,proposed_values) VALUES(p_id,_record_id,_target_table,p_name,coalesce(actor,auth.uid()::text),btrim(_reason),prior,_values) RETURNING id INTO request_id;
 RETURN request_id;
END $$;
REVOKE ALL ON FUNCTION public.submit_profile_change(uuid,text,jsonb,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_profile_change(uuid,text,jsonb,text) TO authenticated;
CREATE FUNCTION public.guard_approved_profile_update() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NOT NULL AND (to_jsonb(NEW)-'updated_at') IS DISTINCT FROM (to_jsonb(OLD)-'updated_at') AND (coalesce(current_setting('app.approved_profile_update',true),'')<>'yes' OR NOT public.can_delete_records(auth.uid())) THEN RAISE EXCEPTION 'Submit changes with a reason for admin or manager approval' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_approved_profile_update() FROM PUBLIC;
CREATE TRIGGER approval_guard BEFORE UPDATE ON public.people FOR EACH ROW EXECUTE FUNCTION public.guard_approved_profile_update();
CREATE TRIGGER approval_guard BEFORE UPDATE ON public.person_files FOR EACH ROW EXECUTE FUNCTION public.guard_approved_profile_update();
CREATE FUNCTION public.review_profile_change(_request_id uuid,_approve boolean,_note text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.profile_change_requests; original jsonb; actor text; assignments text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.can_delete_records(auth.uid()) THEN RAISE EXCEPTION 'Only admins or managers can review requests'; END IF;
 IF length(_note)>2000 THEN RAISE EXCEPTION 'Review note is too long'; END IF;
 SELECT * INTO r FROM public.profile_change_requests WHERE id=_request_id FOR UPDATE;
 IF NOT FOUND OR r.status<>'pending' THEN RAISE EXCEPTION 'Request is no longer pending'; END IF;
 IF _approve THEN
 EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id=$1 FOR UPDATE',r.target_table) INTO original USING r.record_id;
 IF original IS NULL THEN RAISE EXCEPTION 'Record no longer exists; decline this request'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_each(r.before_values) e(k,v) WHERE original->k IS DISTINCT FROM v) THEN RAISE EXCEPTION 'Record changed since this request; decline it and submit a new request'; END IF;
 SELECT string_agg(format('%I = p.%I',k,k),',') INTO assignments FROM jsonb_object_keys(r.proposed_values) k;
 PERFORM set_config('app.approved_profile_update','yes',true);
 EXECUTE format('UPDATE public.%I t SET %s FROM jsonb_populate_record(NULL::public.%I,$1) p WHERE t.id=$2',r.target_table,assignments,r.target_table) USING original||r.proposed_values,r.record_id;
 PERFORM set_config('app.approved_profile_update','',true);
 END IF;
 SELECT coalesce(nullif(full_name,''),email,auth.uid()::text) INTO actor FROM public.profiles WHERE id=auth.uid();
 UPDATE public.profile_change_requests SET status=CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,reviewed_by=auth.uid(),reviewer_name=coalesce(actor,auth.uid()::text),reviewed_at=now(),review_note=nullif(btrim(_note),'') WHERE id=r.id;
END $$;
REVOKE ALL ON FUNCTION public.review_profile_change(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_profile_change(uuid,boolean,text) TO authenticated;
CREATE TRIGGER retain_review_log BEFORE DELETE ON public.profile_change_requests FOR EACH ROW EXECUTE FUNCTION public.keep_change_history();
CREATE FUNCTION public.request_file_deletion(_file_id uuid,_reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f public.person_files; request_id uuid; actor text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 IF _reason IS NULL OR length(btrim(_reason)) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'A reason is required'; END IF;
 SELECT * INTO f FROM public.person_files WHERE id=_file_id FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'File not found'; END IF;
 SELECT coalesce(nullif(full_name,''),email,auth.uid()::text) INTO actor FROM public.profiles WHERE id=auth.uid();
 INSERT INTO public.file_deletion_requests(file_id,person_id,file_name,file_path,requested_by,reason,requester_name) VALUES(f.id,f.person_id,f.file_name,f.file_path,auth.uid(),btrim(_reason),coalesce(actor,auth.uid()::text)) ON CONFLICT(file_id) WHERE status='pending' DO NOTHING RETURNING id INTO request_id;
 IF request_id IS NULL THEN SELECT id INTO request_id FROM public.file_deletion_requests WHERE file_id=_file_id AND status='pending'; END IF;
 RETURN request_id;
END $$;
REVOKE ALL ON FUNCTION public.request_file_deletion(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_file_deletion(uuid,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.request_file_deletion(_file_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN RAISE EXCEPTION 'A reason is required'; END $$;
CREATE FUNCTION public.guard_approved_file_delete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NOT NULL AND (coalesce(current_setting('app.approved_file_delete',true),'')<>OLD.id::text OR NOT public.can_delete_records(auth.uid())) THEN RAISE EXCEPTION 'An approved removal request is required' USING ERRCODE='42501'; END IF;
 RETURN OLD; END $$;
REVOKE ALL ON FUNCTION public.guard_approved_file_delete() FROM PUBLIC;
CREATE TRIGGER approval_delete_guard BEFORE DELETE ON public.person_files FOR EACH ROW EXECUTE FUNCTION public.guard_approved_file_delete();
CREATE FUNCTION public.review_file_deletion(_request_id uuid,_approve boolean,_note text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.file_deletion_requests; actor text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.can_delete_records(auth.uid()) THEN RAISE EXCEPTION 'Only admins or managers can approve removal'; END IF;
 IF length(_note)>2000 THEN RAISE EXCEPTION 'Review note is too long'; END IF;
 SELECT * INTO r FROM public.file_deletion_requests WHERE id=_request_id FOR UPDATE;
 IF NOT FOUND OR r.status<>'pending' THEN RAISE EXCEPTION 'Request is no longer pending'; END IF;
 IF _approve THEN
 PERFORM set_config('app.approved_file_delete',r.file_id::text,true);
 DELETE FROM public.person_files WHERE id=r.file_id AND file_path=r.file_path;
 IF NOT FOUND THEN RAISE EXCEPTION 'File no longer exists; decline this request'; END IF;
 PERFORM set_config('app.approved_file_delete','',true);
 END IF;
 SELECT coalesce(nullif(full_name,''),email,auth.uid()::text) INTO actor FROM public.profiles WHERE id=auth.uid();
 UPDATE public.file_deletion_requests SET status=CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,reviewed_by=auth.uid(),reviewed_at=now(),reviewer_name=coalesce(actor,auth.uid()::text),review_note=nullif(btrim(_note),'') WHERE id=r.id;
 RETURN CASE WHEN _approve THEN r.file_path ELSE NULL END;
END $$;
REVOKE ALL ON FUNCTION public.review_file_deletion(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_file_deletion(uuid,boolean,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.review_file_deletion(_request_id uuid,_approve boolean) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN RETURN public.review_file_deletion(_request_id,_approve,''); END $$;
CREATE TRIGGER retain_file_review_log BEFORE DELETE ON public.file_deletion_requests FOR EACH ROW EXECUTE FUNCTION public.keep_change_history();
CREATE POLICY "Approved removal required for stored files" ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING (bucket_id<>'person-files' OR EXISTS(SELECT 1 FROM public.file_deletion_requests r WHERE r.file_path=name AND r.status='approved' AND r.reviewed_by=auth.uid()));
CREATE POLICY "No replacement of stored originals" ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING (bucket_id<>'person-files') WITH CHECK (bucket_id<>'person-files');