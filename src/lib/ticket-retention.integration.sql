BEGIN;
DO $$
DECLARE subject uuid; expired uuid; boundary uuid;
BEGIN
  SELECT id INTO subject FROM public.people LIMIT 1;
  IF subject IS NULL THEN RAISE EXCEPTION 'Retention test requires an existing person'; END IF;
  INSERT INTO public.traffic_tickets(person_id, violation, created_at, status)
  VALUES(subject, 'Retention test expired', now() - interval '36 months' - interval '1 second', 'unpaid') RETURNING id INTO expired;
  INSERT INTO public.traffic_tickets(person_id, violation, created_at, status)
  VALUES(subject, 'Retention test boundary', now() - interval '36 months', 'unpaid') RETURNING id INTO boundary;
  PERFORM public.cleanup_expired_traffic_tickets();
  IF EXISTS(SELECT 1 FROM public.traffic_tickets WHERE id = expired) THEN RAISE EXCEPTION 'Ticket over 36 months survived'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.traffic_tickets WHERE id = boundary) THEN RAISE EXCEPTION 'Exact 36-month ticket was removed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.record_change_history WHERE table_name = 'traffic_tickets' AND record_id = expired AND action = 'DELETE' AND before_values->>'status' = 'unpaid' AND changed_by_name = 'System') THEN RAISE EXCEPTION 'Retention deletion lost immutable audit history'; END IF;
  IF has_function_privilege('authenticated', 'public.cleanup_expired_traffic_tickets()', 'EXECUTE') THEN RAISE EXCEPTION 'Ordinary users can invoke retention cleanup'; END IF;
END $$;
ROLLBACK;