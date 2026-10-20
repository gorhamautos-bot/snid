BEGIN;
DO $$
DECLARE actor uuid; subject uuid; ticket uuid; role_name text;
BEGIN
 SELECT user_id INTO actor FROM public.user_roles LIMIT 1;
 SELECT id INTO subject FROM public.people LIMIT 1;
 IF actor IS NULL OR subject IS NULL THEN RAISE EXCEPTION 'Test requires staff and a person'; END IF;
 DELETE FROM public.user_roles WHERE user_id=actor;
 FOR role_name IN SELECT unnest(ARRAY['admin','manager','supervisor']) LOOP
  INSERT INTO public.user_roles(user_id,role) VALUES(actor,role_name::public.app_role);
  IF NOT public.can_process_tickets(actor) THEN RAISE EXCEPTION '% cannot process tickets',role_name; END IF;
  IF role_name='supervisor' AND public.can_delete_records(actor) THEN RAISE EXCEPTION 'Supervisor gained deletion rights'; END IF;
  DELETE FROM public.user_roles WHERE user_id=actor;
 END LOOP;
 INSERT INTO public.user_roles(user_id,role) VALUES(actor,'user');
 IF public.can_process_tickets(actor) THEN RAISE EXCEPTION 'Ordinary officer gained processing rights'; END IF;
 PERFORM set_config('request.jwt.claims',json_build_object('sub',actor,'role','authenticated')::text,true);
 INSERT INTO public.traffic_tickets(person_id,violation,fine_amount) VALUES(subject,'Processing rollback test',30) RETURNING id INTO ticket;
 BEGIN
  UPDATE public.traffic_tickets SET due_date='2026-11-20' WHERE id=ticket;
  RAISE EXCEPTION 'Ordinary officer updated due date';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  PERFORM public.record_ticket_payment(ticket,subject,10,CURRENT_DATE,'DENIED');
  RAISE EXCEPTION 'Ordinary officer recorded payment';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 DELETE FROM public.user_roles WHERE user_id=actor;
 INSERT INTO public.user_roles(user_id,role) VALUES(actor,'supervisor');
 UPDATE public.traffic_tickets SET assigned_officer_id=actor,due_date='2026-11-20' WHERE id=ticket;
 BEGIN
  UPDATE public.traffic_tickets SET status='paid' WHERE id=ticket;
  RAISE EXCEPTION 'Unpaid ticket marked paid without money';
 EXCEPTION WHEN check_violation THEN NULL; END;
 PERFORM public.record_ticket_payment(ticket,subject,10,CURRENT_DATE,'PARTIAL');
 IF (SELECT status FROM public.traffic_tickets WHERE id=ticket)<>'unpaid' THEN RAISE EXCEPTION 'Partial payment prematurely paid ticket'; END IF;
 BEGIN
  PERFORM public.record_ticket_payment(ticket,subject,21,CURRENT_DATE,'OVERPAY');
  RAISE EXCEPTION 'Accepted overpayment';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='Accepted overpayment' THEN RAISE; END IF; END;
 PERFORM public.record_ticket_payment(ticket,subject,20,CURRENT_DATE,'FINAL');
 IF (SELECT status FROM public.traffic_tickets WHERE id=ticket)<>'paid' THEN RAISE EXCEPTION 'Full payment failed to mark paid'; END IF;
 IF (SELECT sum(amount) FROM public.ticket_payments WHERE ticket_id=ticket)<>30 THEN RAISE EXCEPTION 'Payment total incorrect'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.record_change_history WHERE table_name='ticket_payments' AND person_id=subject AND changed_by=actor) THEN RAISE EXCEPTION 'Missing payment audit'; END IF;
 BEGIN
  DELETE FROM public.traffic_tickets WHERE id=ticket;
  RAISE EXCEPTION 'Supervisor deleted ticket';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;