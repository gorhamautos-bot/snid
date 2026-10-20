BEGIN;
DO $$
DECLARE subject uuid; expired uuid; boundary uuid; actor uuid;
BEGIN
 SELECT id INTO subject FROM public.people LIMIT 1;
 SELECT user_id INTO actor FROM public.user_roles WHERE role::text IN ('admin','manager') LIMIT 1;
 IF subject IS NULL OR actor IS NULL THEN RAISE EXCEPTION 'Test requires a person and admin/manager'; END IF;
 INSERT INTO public.traffic_tickets(person_id,violation,created_at,fine_amount) VALUES(subject,'Retention rollback expired',now()-interval '36 months'-interval '1 second',30) RETURNING id INTO expired;
 INSERT INTO public.traffic_tickets(person_id,violation,created_at) VALUES(subject,'Retention rollback boundary',now()-interval '36 months') RETURNING id INTO boundary;
 PERFORM public.cleanup_expired_traffic_tickets();
 IF NOT EXISTS(SELECT 1 FROM public.traffic_tickets WHERE id=expired AND removed_at IS NOT NULL) THEN RAISE EXCEPTION '36-month removal failed'; END IF;
 IF EXISTS(SELECT 1 FROM public.traffic_tickets WHERE id=boundary AND removed_at IS NOT NULL) THEN RAISE EXCEPTION 'Exact 36-month boundary removed'; END IF;
 PERFORM set_config('request.jwt.claims',json_build_object('sub',actor,'role','authenticated')::text,true);
 PERFORM public.restore_traffic_ticket(expired);
 IF NOT EXISTS(SELECT 1 FROM public.traffic_tickets WHERE id=expired AND removed_at IS NULL AND restored_at=now()) THEN RAISE EXCEPTION 'Restoration failed'; END IF;
 BEGIN
  PERFORM public.restore_traffic_ticket(expired);
  RAISE EXCEPTION 'Second restoration succeeded';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='Second restoration succeeded' THEN RAISE; END IF; END;
 PERFORM public.record_ticket_payment(expired,subject,10,CURRENT_DATE,'RESTORED-PARTIAL');
 IF (SELECT sum(amount) FROM public.ticket_payments WHERE ticket_id=expired)<>10 THEN RAISE EXCEPTION 'Restored payment failed'; END IF;
 UPDATE public.traffic_tickets SET restored_at=now()-interval '24 months' WHERE id=expired;
 PERFORM public.cleanup_expired_traffic_tickets();
 IF NOT EXISTS(SELECT 1 FROM public.traffic_tickets WHERE id=expired) THEN RAISE EXCEPTION 'Exact 24-month boundary deleted'; END IF;
 UPDATE public.traffic_tickets SET restored_at=now()-interval '24 months'-interval '1 second' WHERE id=expired;
 PERFORM public.cleanup_expired_traffic_tickets();
 IF EXISTS(SELECT 1 FROM public.traffic_tickets WHERE id=expired) OR EXISTS(SELECT 1 FROM public.ticket_payments WHERE ticket_id=expired) THEN RAISE EXCEPTION 'Final deletion failed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ticket_retention_events WHERE ticket_id=expired AND event_type='permanently_removed') THEN RAISE EXCEPTION 'Missing permanent deletion confirmation'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.record_change_history WHERE record_id=expired AND action='DELETE') THEN RAISE EXCEPTION 'Missing immutable audit'; END IF;
 BEGIN
  PERFORM public.restore_traffic_ticket(expired);
  RAISE EXCEPTION 'Permanently removed ticket restored';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='Permanently removed ticket restored' THEN RAISE; END IF; END;
 IF has_function_privilege('authenticated','public.cleanup_expired_traffic_tickets()','EXECUTE') THEN RAISE EXCEPTION 'Human cleanup access'; END IF;
END $$;
ROLLBACK;
