-- Transactional regression checks for the reporting hierarchy and delegated
-- access control. Every temporary row is rolled back.
BEGIN;
SELECT set_config('test.actor', (SELECT user_id::text FROM public.user_roles WHERE role::text = 'admin' LIMIT 1), true);
SELECT set_config('request.jwt.claim.sub', current_setting('test.actor'), true);
SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('test.actor'), 'role', 'authenticated')::text, true);
DO $$
DECLARE actor uuid := current_setting('test.actor')::uuid; rid uuid; affected integer;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'An admin user is required for the regression check'; END IF;
  IF public.staff_role(actor) IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'staff_role must report the admin role'; END IF;
  IF public.can_manage_user(actor, actor) THEN RAISE EXCEPTION 'Nobody may manage themselves'; END IF;

  -- A reason is required for every restriction.
  BEGIN
    PERFORM public.apply_access_restriction(actor, 'suspend', NULL, '', NULL, NULL);
    RAISE EXCEPTION 'Empty reason must be rejected';
  EXCEPTION WHEN check_violation THEN NULL; END;

  -- Unknown restriction types are rejected.
  BEGIN
    PERFORM public.apply_access_restriction(actor, 'unknown', NULL, 'Test', NULL, NULL);
    RAISE EXCEPTION 'Unknown restriction type must be rejected';
  EXCEPTION WHEN check_violation THEN NULL; END;

  -- Restriction history is immutable: no deletes, no direct updates.
  INSERT INTO public.access_restrictions (target_user_id, restriction_type, reason, created_by, created_by_name)
  VALUES (actor, 'suspend', 'Regression check', actor, 'Regression') RETURNING id INTO rid;
  BEGIN
    DELETE FROM public.access_restrictions WHERE id = rid;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 0 THEN RAISE EXCEPTION 'Restriction history must not be deletable'; END IF;
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE public.access_restrictions SET reason = 'Tampered' WHERE id = rid;
    RAISE EXCEPTION 'Restriction history must not be editable';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- An active suspension is detected; after revocation it is not.
  IF NOT public.is_user_suspended(actor) THEN RAISE EXCEPTION 'Active suspension must be detected'; END IF;
  PERFORM set_config('app.allow_revoke', 'on', true);
  UPDATE public.access_restrictions SET revoked_by = actor, revoked_at = now() WHERE id = rid;
  IF public.is_user_suspended(actor) THEN RAISE EXCEPTION 'Revoked suspension must not apply'; END IF;

  -- Page and privilege checks follow the same active window.
  INSERT INTO public.access_restrictions (target_user_id, restriction_type, value, reason, created_by, created_by_name)
  VALUES (actor, 'page', '/cases', 'Regression check', actor, 'Regression') RETURNING id INTO rid;
  IF NOT public.is_page_restricted(actor, '/cases') THEN RAISE EXCEPTION 'Restricted page must be detected'; END IF;
  IF NOT public.is_page_restricted(actor, '/cases/abc') THEN RAISE EXCEPTION 'Restricted sub-pages must be detected'; END IF;
  IF public.is_page_restricted(actor, '/people') THEN RAISE EXCEPTION 'Unrelated pages must stay open'; END IF;

  INSERT INTO public.access_restrictions (target_user_id, restriction_type, value, reason, created_by, created_by_name)
  VALUES (actor, 'privilege', 'delete', 'Regression check', actor, 'Regression');
  IF NOT public.has_active_privilege_restriction(actor, 'delete') THEN RAISE EXCEPTION 'Delete restriction must be detected'; END IF;
  IF public.can_delete_records(actor) THEN RAISE EXCEPTION 'Deny-overrides: delete restriction must remove deletion rights'; END IF;

  -- Administrators need no manager or supervisor, and self-assignment is rejected.
  BEGIN
    INSERT INTO public.org_assignments (user_id, employee_id, department, manager_id, supervisor_id)
    VALUES (actor, 'REG-1', 'Regression', actor, NULL);
    RAISE EXCEPTION 'Self-assignment must be rejected';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO public.org_assignments (user_id, employee_id, department, manager_id, supervisor_id)
  VALUES (actor, 'REG-1', 'Regression', NULL, NULL);
  IF EXISTS (SELECT 1 FROM public.org_assignments WHERE user_id = actor AND (manager_id IS NOT NULL OR supervisor_id IS NOT NULL)) THEN
    RAISE EXCEPTION 'Admin assignment must keep manager and supervisor empty';
  END IF;
END $$;
ROLLBACK;
