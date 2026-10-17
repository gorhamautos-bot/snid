-- Transactional regression checks: every temporary role and edit is rolled back.
BEGIN;
SELECT set_config('test.actor', (SELECT user_id::text FROM public.user_roles WHERE role::text = 'admin' LIMIT 1), true);
SELECT set_config('request.jwt.claim.sub', current_setting('test.actor'), true);
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('test.actor'), 'role', 'authenticated')::text, true);
DELETE FROM public.user_roles WHERE user_id = current_setting('test.actor')::uuid;
INSERT INTO public.user_roles(user_id, role) VALUES (current_setting('test.actor')::uuid, 'user');
SET LOCAL ROLE authenticated;
DO $$
DECLARE vehicle_id uuid; old_color text; affected integer; audit_id uuid;
BEGIN
 IF public.can_delete_records(auth.uid()) THEN RAISE EXCEPTION 'Ordinary staff must not delete'; END IF;
 SELECT id, color INTO vehicle_id, old_color FROM public.vehicles LIMIT 1;
 IF vehicle_id IS NULL THEN RAISE EXCEPTION 'An existing vehicle is required for the regression check'; END IF;
 UPDATE public.vehicles SET color = 'Permission regression check' WHERE id = vehicle_id;
 GET DIAGNOSTICS affected = ROW_COUNT;
 IF affected <> 1 THEN RAISE EXCEPTION 'Ordinary staff must be able to edit'; END IF;
 SELECT id INTO audit_id FROM public.record_change_history WHERE record_id = vehicle_id AND changed_by = auth.uid() AND before_values->>'color' IS NOT DISTINCT FROM old_color AND after_values->>'color' = 'Permission regression check';
 IF audit_id IS NULL THEN RAISE EXCEPTION 'Edit must capture actor and before/after values'; END IF;
 DELETE FROM public.vehicles WHERE id = vehicle_id;
 GET DIAGNOSTICS affected = ROW_COUNT;
 IF affected <> 0 THEN RAISE EXCEPTION 'Ordinary staff deletion must be blocked'; END IF;
 BEGIN
   UPDATE public.record_change_history SET changed_by_name = 'Tampered' WHERE id = audit_id;
   GET DIAGNOSTICS affected = ROW_COUNT;
   IF affected <> 0 THEN RAISE EXCEPTION 'Audit must not be writable by staff'; END IF;
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DELETE FROM public.user_roles WHERE user_id = current_setting('test.actor')::uuid;
INSERT INTO public.user_roles(user_id, role) VALUES (current_setting('test.actor')::uuid, 'manager');
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF NOT public.can_delete_records(auth.uid()) THEN RAISE EXCEPTION 'Managers must be allowed to delete'; END IF;
END $$;
RESET ROLE;
DELETE FROM public.user_roles WHERE user_id = current_setting('test.actor')::uuid;
INSERT INTO public.user_roles(user_id, role) VALUES (current_setting('test.actor')::uuid, 'admin');
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 IF NOT public.can_delete_records(auth.uid()) THEN RAISE EXCEPTION 'Admins must be allowed to delete'; END IF;
END $$;
RESET ROLE;
ROLLBACK;