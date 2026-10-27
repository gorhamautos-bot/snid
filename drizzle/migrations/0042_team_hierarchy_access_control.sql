-- Employee reporting hierarchy: Administrator -> Manager -> Supervisor -> Employee
CREATE TABLE public.org_assignments (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  employee_id text NOT NULL UNIQUE,
  department text NOT NULL,
  manager_id uuid REFERENCES public.profiles(id),
  supervisor_id uuid REFERENCES public.profiles(id),
  schedule jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.org_assignments TO authenticated;
GRANT ALL ON public.org_assignments TO service_role;
ALTER TABLE public.org_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can view team assignments" ON public.org_assignments
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

-- Delegated access restrictions (suspend / page / privilege / schedule).
CREATE TABLE public.access_restrictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  restriction_type text NOT NULL,
  value text,
  reason text NOT NULL,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  created_by uuid NOT NULL,
  created_by_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_by uuid,
  revoked_at timestamptz
);
GRANT SELECT ON public.access_restrictions TO authenticated;
GRANT ALL ON public.access_restrictions TO service_role;
ALTER TABLE public.access_restrictions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can view restriction history" ON public.access_restrictions
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

-- Highest role held by a user, as text.
CREATE OR REPLACE FUNCTION public.staff_role(_user_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT role::text FROM public.user_roles WHERE user_id = _user_id
  ORDER BY CASE role::text WHEN 'admin' THEN 0 WHEN 'manager' THEN 1 WHEN 'supervisor' THEN 2 ELSE 3 END
  LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.staff_role(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_role(uuid) TO authenticated, service_role;

-- Hierarchy validation: employees need a supervisor (manager derived from the
-- supervisor), supervisors need a manager, nobody reports to themselves and
-- reporting chains cannot loop.
CREATE OR REPLACE FUNCTION public.validate_org_assignment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE target_role text; sup_manager uuid; walk uuid; depth integer;
BEGIN
  target_role := public.staff_role(NEW.user_id);
  IF NEW.manager_id = NEW.user_id OR NEW.supervisor_id = NEW.user_id THEN
    RAISE EXCEPTION 'A team member cannot report to themselves' USING ERRCODE = '23514';
  END IF;
  IF target_role = 'user' THEN
    IF NEW.supervisor_id IS NULL THEN
      RAISE EXCEPTION 'Every employee must be assigned to a supervisor' USING ERRCODE = '23514';
    END IF;
    IF public.staff_role(NEW.supervisor_id) IS DISTINCT FROM 'supervisor' THEN
      RAISE EXCEPTION 'The assigned supervisor must have the supervisor role' USING ERRCODE = '23514';
    END IF;
    SELECT manager_id INTO sup_manager FROM public.org_assignments WHERE user_id = NEW.supervisor_id;
    IF sup_manager IS NULL THEN
      RAISE EXCEPTION 'The selected supervisor is not assigned to a manager' USING ERRCODE = '23514';
    END IF;
    IF NEW.manager_id IS NOT NULL AND NEW.manager_id IS DISTINCT FROM sup_manager THEN
      RAISE EXCEPTION 'The selected supervisor does not report to the selected manager' USING ERRCODE = '23514';
    END IF;
    NEW.manager_id := sup_manager;
  ELSIF target_role = 'supervisor' THEN
    IF NEW.manager_id IS NULL THEN
      RAISE EXCEPTION 'Every supervisor must be assigned to a manager' USING ERRCODE = '23514';
    END IF;
    IF public.staff_role(NEW.manager_id) IS DISTINCT FROM 'manager' THEN
      RAISE EXCEPTION 'The assigned manager must have the manager role' USING ERRCODE = '23514';
    END IF;
    NEW.supervisor_id := NULL;
  ELSE
    NEW.manager_id := NULL;
    NEW.supervisor_id := NULL;
  END IF;
  walk := NEW.manager_id;
  depth := 0;
  WHILE walk IS NOT NULL AND depth < 20 LOOP
    IF walk = NEW.user_id THEN
      RAISE EXCEPTION 'Circular reporting relationships are not allowed' USING ERRCODE = '23514';
    END IF;
    SELECT manager_id INTO walk FROM public.org_assignments WHERE user_id = walk;
    depth := depth + 1;
  END LOOP;
  RETURN NEW;
END;
$$;
CREATE TRIGGER validate_org_assignment BEFORE INSERT OR UPDATE ON public.org_assignments
  FOR EACH ROW EXECUTE FUNCTION public.validate_org_assignment();
CREATE TRIGGER set_org_assignments_updated_at BEFORE UPDATE ON public.org_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Who may manage whom: admins everyone below them, managers their own
-- supervisors and those supervisors' employees, supervisors their direct employees.
CREATE OR REPLACE FUNCTION public.can_manage_user(_actor uuid, _target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT CASE public.staff_role(_actor)
    WHEN 'admin' THEN _actor <> _target AND public.staff_role(_target) IS NOT NULL
    WHEN 'manager' THEN EXISTS (
      SELECT 1 FROM public.org_assignments t
      LEFT JOIN public.org_assignments s ON s.user_id = t.supervisor_id
      WHERE t.user_id = _target AND t.user_id <> _actor
        AND (t.manager_id = _actor OR s.manager_id = _actor)
    )
    WHEN 'supervisor' THEN EXISTS (
      SELECT 1 FROM public.org_assignments t
      WHERE t.user_id = _target AND t.supervisor_id = _actor
    )
    ELSE false
  END
$$;
REVOKE ALL ON FUNCTION public.can_manage_user(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_manage_user(uuid, uuid) TO authenticated, service_role;

-- Admin-only assignment / reassignment with audit history preserved.
CREATE OR REPLACE FUNCTION public.assign_team_member(
  _target uuid, _employee_id text, _department text, _manager uuid, _supervisor uuid, _schedule jsonb
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE before_row public.org_assignments; actor_name text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only administrators can assign team members' USING ERRCODE = '42501';
  END IF;
  IF public.staff_role(_target) IS NULL THEN
    RAISE EXCEPTION 'The selected person is not a staff member' USING ERRCODE = '23514';
  END IF;
  SELECT * INTO before_row FROM public.org_assignments WHERE user_id = _target;
  INSERT INTO public.org_assignments (user_id, employee_id, department, manager_id, supervisor_id, schedule, created_by)
  VALUES (_target, _employee_id, _department, _manager, _supervisor, _schedule, auth.uid())
  ON CONFLICT (user_id) DO UPDATE SET
    employee_id = EXCLUDED.employee_id,
    department = EXCLUDED.department,
    manager_id = EXCLUDED.manager_id,
    supervisor_id = EXCLUDED.supervisor_id,
    schedule = EXCLUDED.schedule;
  SELECT COALESCE(full_name, email, 'Unknown') INTO actor_name FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.record_change_history (table_name, record_id, action, changed_by, changed_by_name, before_values, after_values)
  VALUES (
    'org_assignments', _target,
    CASE WHEN before_row.user_id IS NULL THEN 'assign' ELSE 'reassign' END,
    auth.uid(), COALESCE(actor_name, 'Unknown'),
    CASE WHEN before_row.user_id IS NULL THEN NULL ELSE to_jsonb(before_row) END,
    jsonb_build_object('employee_id', _employee_id, 'department', _department, 'manager_id', _manager, 'supervisor_id', _supervisor, 'schedule', _schedule)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.assign_team_member(uuid, text, text, uuid, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_team_member(uuid, text, text, uuid, uuid, jsonb) TO authenticated, service_role;

-- Restriction rows are immutable history: no deletes, updates only through
-- the revoke function below.
CREATE OR REPLACE FUNCTION public.guard_access_restriction()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Restriction history cannot be deleted' USING ERRCODE = '42501';
  END IF;
  IF current_setting('app.allow_revoke', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Restrictions can only be restored through the access control function' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_access_restriction BEFORE UPDATE OR DELETE ON public.access_restrictions
  FOR EACH ROW EXECUTE FUNCTION public.guard_access_restriction();

CREATE OR REPLACE FUNCTION public.apply_access_restriction(
  _target uuid, _type text, _value text, _reason text, _starts_at timestamptz, _ends_at timestamptz
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE new_id uuid; actor_name text;
BEGIN
  IF _type NOT IN ('suspend', 'page', 'privilege', 'schedule') THEN
    RAISE EXCEPTION 'Unknown restriction type' USING ERRCODE = '23514';
  END IF;
  IF _reason IS NULL OR btrim(_reason) = '' THEN
    RAISE EXCEPTION 'A reason is required for every access restriction' USING ERRCODE = '23514';
  END IF;
  IF _type IN ('page', 'privilege') AND (_value IS NULL OR btrim(_value) = '') THEN
    RAISE EXCEPTION 'This restriction needs a page or privilege selection' USING ERRCODE = '23514';
  END IF;
  IF _ends_at IS NOT NULL AND _ends_at <= COALESCE(_starts_at, now()) THEN
    RAISE EXCEPTION 'The restriction end must be after its start' USING ERRCODE = '23514';
  END IF;
  IF NOT public.can_manage_user(auth.uid(), _target) THEN
    RAISE EXCEPTION 'You can only restrict users within your own reporting hierarchy' USING ERRCODE = '42501';
  END IF;
  SELECT COALESCE(full_name, email, 'Unknown') INTO actor_name FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.access_restrictions (target_user_id, restriction_type, value, reason, starts_at, ends_at, created_by, created_by_name)
  VALUES (_target, _type, _value, btrim(_reason), COALESCE(_starts_at, now()), _ends_at, auth.uid(), COALESCE(actor_name, 'Unknown'))
  RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_access_restriction(uuid, text, text, text, timestamptz, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_access_restriction(uuid, text, text, text, timestamptz, timestamptz) TO authenticated, service_role;

-- Restore access: the creator, anyone who manages the creator, or an admin.
CREATE OR REPLACE FUNCTION public.revoke_access_restriction(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE row public.access_restrictions;
BEGIN
  SELECT * INTO row FROM public.access_restrictions WHERE id = _id;
  IF row.id IS NULL THEN RAISE EXCEPTION 'Restriction not found' USING ERRCODE = 'P0002'; END IF;
  IF row.revoked_at IS NOT NULL THEN RETURN; END IF;
  IF NOT (row.created_by = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.can_manage_user(auth.uid(), row.created_by)) THEN
    RAISE EXCEPTION 'You can only restore restrictions you are authorized to manage' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('app.allow_revoke', 'on', true);
  UPDATE public.access_restrictions SET revoked_by = auth.uid(), revoked_at = now() WHERE id = _id;
END;
$$;
REVOKE ALL ON FUNCTION public.revoke_access_restriction(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_access_restriction(uuid) TO authenticated, service_role;

-- Effective-access checks (deny-overrides: any active restriction applies).
CREATE OR REPLACE FUNCTION public.is_user_suspended(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.access_restrictions
    WHERE target_user_id = _user_id AND restriction_type = 'suspend' AND revoked_at IS NULL
      AND starts_at <= now() AND (ends_at IS NULL OR ends_at > now())
  )
$$;
REVOKE ALL ON FUNCTION public.is_user_suspended(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_user_suspended(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_page_restricted(_user_id uuid, _path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.access_restrictions
    WHERE target_user_id = _user_id AND restriction_type = 'page' AND revoked_at IS NULL
      AND starts_at <= now() AND (ends_at IS NULL OR ends_at > now())
      AND (_path = value OR _path LIKE value || '/%')
  )
$$;
REVOKE ALL ON FUNCTION public.is_page_restricted(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_page_restricted(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.active_privilege_restrictions(_user_id uuid)
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(array_agg(value), '{}') FROM public.access_restrictions
  WHERE target_user_id = _user_id AND restriction_type = 'privilege' AND revoked_at IS NULL
    AND starts_at <= now() AND (ends_at IS NULL OR ends_at > now())
$$;
REVOKE ALL ON FUNCTION public.active_privilege_restrictions(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.active_privilege_restrictions(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_active_privilege_restriction(_user_id uuid, _privilege text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT _privilege = ANY (public.active_privilege_restrictions(_user_id))
$$;
REVOKE ALL ON FUNCTION public.has_active_privilege_restriction(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_active_privilege_restriction(uuid, text) TO authenticated, service_role;

-- Deny-overrides: a delegated 'delete' restriction removes deletion rights
-- even from managers, but never below the administrator-granted level.
CREATE OR REPLACE FUNCTION public.can_delete_records(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role::text IN ('admin', 'manager'))
    AND NOT public.has_active_privilege_restriction(_user_id, 'delete')
$$;