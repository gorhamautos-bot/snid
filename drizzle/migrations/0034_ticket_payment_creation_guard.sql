CREATE OR REPLACE FUNCTION public.guard_ticket_processing() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.can_process_tickets(auth.uid()) THEN
  IF TG_OP = 'UPDATE' OR NEW.assigned_officer_id IS NOT NULL OR NEW.due_date IS NOT NULL THEN RAISE EXCEPTION 'Only admins, managers and supervisors may process tickets' USING ERRCODE='42501'; END IF;
 END IF;
 IF NEW.assigned_officer_id IS NOT NULL AND NOT public.is_staff(NEW.assigned_officer_id) THEN RAISE EXCEPTION 'Choose an approved officer' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' AND NEW.status='paid' THEN RAISE EXCEPTION 'Issue the ticket unpaid, then record its payment' USING ERRCODE='23514'; END IF;
 IF TG_OP = 'UPDATE' AND NEW.status = 'paid' AND OLD.status IS DISTINCT FROM 'paid' THEN
  IF NEW.fine_amount IS NULL OR NEW.fine_amount <= 0 OR (SELECT coalesce(sum(amount),0) FROM public.ticket_payments WHERE ticket_id=NEW.id) < NEW.fine_amount THEN RAISE EXCEPTION 'Record the full payment before marking the ticket paid' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;