CREATE TABLE public.file_deletion_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 file_id uuid NOT NULL,
 person_id uuid NOT NULL REFERENCES public.people(id),
 file_name text NOT NULL,
 file_path text NOT NULL,
 requested_by uuid NOT NULL DEFAULT auth.uid(),
 requested_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
 reviewed_by uuid,
 reviewed_at timestamptz
);
GRANT SELECT ON public.file_deletion_requests TO authenticated;
GRANT ALL ON public.file_deletion_requests TO service_role;
ALTER TABLE public.file_deletion_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read removal requests" ON public.file_deletion_requests FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE UNIQUE INDEX one_pending_file_deletion ON public.file_deletion_requests(file_id) WHERE status = 'pending';
CREATE FUNCTION public.request_file_deletion(_file_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.person_files; request_id uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT * INTO f FROM public.person_files WHERE id = _file_id FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'File not found'; END IF;
 INSERT INTO public.file_deletion_requests(file_id,person_id,file_name,file_path,requested_by)
 VALUES(f.id,f.person_id,f.file_name,f.file_path,auth.uid())
 ON CONFLICT (file_id) WHERE status = 'pending' DO NOTHING RETURNING id INTO request_id;
 IF request_id IS NULL THEN SELECT id INTO request_id FROM public.file_deletion_requests WHERE file_id = _file_id AND status = 'pending'; END IF;
 RETURN request_id;
END $$;
REVOKE ALL ON FUNCTION public.request_file_deletion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_file_deletion(uuid) TO authenticated;
CREATE FUNCTION public.review_file_deletion(_request_id uuid, _approve boolean) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.file_deletion_requests;
BEGIN
 IF auth.uid() IS NULL OR NOT public.can_delete_records(auth.uid()) THEN RAISE EXCEPTION 'Only admins or managers can approve removal'; END IF;
 SELECT * INTO r FROM public.file_deletion_requests WHERE id = _request_id FOR UPDATE;
 IF NOT FOUND OR r.status <> 'pending' THEN RAISE EXCEPTION 'Request is no longer pending'; END IF;
 IF _approve THEN DELETE FROM public.person_files WHERE id = r.file_id AND file_path = r.file_path; END IF;
 UPDATE public.file_deletion_requests SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END, reviewed_by = auth.uid(), reviewed_at = now() WHERE id = r.id;
 RETURN CASE WHEN _approve THEN r.file_path ELSE NULL END;
END $$;
REVOKE ALL ON FUNCTION public.review_file_deletion(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_file_deletion(uuid,boolean) TO authenticated;