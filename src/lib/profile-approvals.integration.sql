-- Rollback-only integration checks: no saved records are changed.
BEGIN;
SELECT set_config('test.actor',(SELECT user_id::text FROM public.user_roles WHERE role='admin' LIMIT 1),true);
SELECT set_config('request.jwt.claim.sub',current_setting('test.actor'),true);
SELECT set_config('request.jwt.claims',json_build_object('sub',current_setting('test.actor'),'role','authenticated')::text,true);
SELECT set_config('test.person',(SELECT id::text FROM public.people LIMIT 1),true);
DELETE FROM public.user_roles WHERE user_id=current_setting('test.actor')::uuid;
INSERT INTO public.user_roles(user_id,role) VALUES(current_setting('test.actor')::uuid,'user');
SET LOCAL ROLE authenticated;
DO $$ DECLARE r uuid; blocked boolean:=false; prior text; BEGIN
 SELECT city INTO prior FROM public.people WHERE id=current_setting('test.person')::uuid;
 BEGIN PERFORM public.submit_profile_change(current_setting('test.person')::uuid,'people','{"city":"Test approval city"}',' '); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'A reason must be required'; END IF;
 r:=public.submit_profile_change(current_setting('test.person')::uuid,'people','{"city":"Test approval city"}','Correct entry');
 PERFORM set_config('test.request',r::text,true);
 IF (SELECT city FROM public.people WHERE id=current_setting('test.person')::uuid) IS DISTINCT FROM prior THEN RAISE EXCEPTION 'Pending edits must not affect profile'; END IF;
 blocked:=false;
 BEGIN UPDATE public.people SET city='Bypass' WHERE id=current_setting('test.person')::uuid; EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Direct edits must be blocked'; END IF;
 blocked:=false;
 BEGIN PERFORM public.review_profile_change(r,true,''); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Staff cannot approve'; END IF;
END $$;
RESET ROLE;
DELETE FROM public.user_roles WHERE user_id=current_setting('test.actor')::uuid;
INSERT INTO public.user_roles(user_id,role) VALUES(current_setting('test.actor')::uuid,'manager');
SET LOCAL ROLE authenticated;
DO $$ DECLARE r uuid; prior text; BEGIN
 PERFORM public.review_profile_change(current_setting('test.request')::uuid,true,'Verified');
 IF (SELECT city FROM public.people WHERE id=current_setting('test.person')::uuid)<>'Test approval city' THEN RAISE EXCEPTION 'Approved edit must be applied'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profile_change_requests WHERE id=current_setting('test.request')::uuid AND status='approved' AND reviewed_by=auth.uid() AND review_note='Verified') THEN RAISE EXCEPTION 'Approval log must retain decision and message'; END IF;
 SELECT city INTO prior FROM public.people WHERE id=current_setting('test.person')::uuid;
 r:=public.submit_profile_change(current_setting('test.person')::uuid,'people','{"city":"Declined city"}','Decline regression');
 PERFORM public.review_profile_change(r,false,'Declined for test');
 IF (SELECT city FROM public.people WHERE id=current_setting('test.person')::uuid) IS DISTINCT FROM prior THEN RAISE EXCEPTION 'Decline must retain current profile'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profile_change_requests WHERE id=r AND status='rejected' AND reviewed_by=auth.uid()) THEN RAISE EXCEPTION 'Decline log must be retained'; END IF;
END $$;
ROLLBACK;