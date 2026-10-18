-- All test rows and role changes are rolled back.
BEGIN;
SELECT set_config('test.actor', (SELECT user_id::text FROM public.user_roles WHERE role = 'admin' LIMIT 1), true);
SELECT set_config('request.jwt.claim.sub', current_setting('test.actor'), true);
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('test.actor'), 'role', 'authenticated')::text, true);
INSERT INTO public.person_files(id,person_id,file_name,file_path) VALUES ('11111111-2222-4333-8444-555555555555',(SELECT id FROM public.people LIMIT 1),'Approval regression.txt','approval-regression.txt');
DELETE FROM public.user_roles WHERE user_id = current_setting('test.actor')::uuid;
INSERT INTO public.user_roles(user_id,role) VALUES(current_setting('test.actor')::uuid,'user');
SET LOCAL ROLE authenticated;
DO $$ DECLARE r uuid; blocked boolean := false; BEGIN
 r := public.request_file_deletion('11111111-2222-4333-8444-555555555555','Regression removal reason');
 IF NOT EXISTS (SELECT 1 FROM public.person_files WHERE id = '11111111-2222-4333-8444-555555555555') THEN RAISE EXCEPTION 'Request must retain the file'; END IF;
 IF public.request_file_deletion('11111111-2222-4333-8444-555555555555','Regression removal reason') <> r THEN RAISE EXCEPTION 'Duplicate requests must reuse pending request'; END IF;
 BEGIN PERFORM public.review_file_deletion(r,true); EXCEPTION WHEN raise_exception THEN blocked := true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Ordinary staff must not approve deletion'; END IF;
END $$;
RESET ROLE;
DELETE FROM public.user_roles WHERE user_id = current_setting('test.actor')::uuid;
INSERT INTO public.user_roles(user_id,role) VALUES(current_setting('test.actor')::uuid,'manager');
SET LOCAL ROLE authenticated;
DO $$ DECLARE r uuid; BEGIN
 SELECT id INTO r FROM public.file_deletion_requests WHERE file_id = '11111111-2222-4333-8444-555555555555' AND status = 'pending';
 PERFORM public.review_file_deletion(r,false);
 IF NOT EXISTS (SELECT 1 FROM public.person_files WHERE id = '11111111-2222-4333-8444-555555555555') THEN RAISE EXCEPTION 'Rejection must retain the file'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.file_deletion_requests WHERE id = r AND status = 'rejected' AND reviewed_by = auth.uid()) THEN RAISE EXCEPTION 'Rejection must retain reviewer'; END IF;
 r := public.request_file_deletion('11111111-2222-4333-8444-555555555555','Regression removal reason');
 PERFORM public.review_file_deletion(r,true);
 IF EXISTS (SELECT 1 FROM public.person_files WHERE id = '11111111-2222-4333-8444-555555555555') THEN RAISE EXCEPTION 'Approval must remove the file'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.file_deletion_requests WHERE id = r AND status = 'approved' AND reviewed_by = auth.uid()) THEN RAISE EXCEPTION 'Approval must retain reviewer'; END IF;
END $$;
ROLLBACK;