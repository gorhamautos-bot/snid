CREATE OR REPLACE FUNCTION public.can_process_tickets(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role::text IN ('admin','manager','supervisor')); $$;
REVOKE ALL ON FUNCTION public.can_process_tickets(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_process_tickets(uuid) TO authenticated, service_role;
ALTER TABLE public.traffic_tickets ADD COLUMN assigned_officer_id uuid, ADD COLUMN due_date date;
CREATE TABLE public.ticket_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ticket_id uuid NOT NULL REFERENCES public.traffic_tickets(id) ON DELETE CASCADE,
 person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
 amount numeric(10,2) NOT NULL CHECK(amount > 0), payment_date date NOT NULL DEFAULT CURRENT_DATE,
 reference text NOT NULL, recorded_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ticket_payments TO authenticated;
GRANT ALL ON public.ticket_payments TO service_role;
ALTER TABLE public.ticket_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read ticket payments" ON public.ticket_payments FOR SELECT TO authenticated USING(public.is_staff(auth.uid()));
CREATE INDEX ticket_payments_ticket_idx ON public.ticket_payments(ticket_id, created_at);
CREATE UNIQUE INDEX ticket_payments_reference_idx ON public.ticket_payments(ticket_id, lower(reference));
CREATE TRIGGER audit_record_changes AFTER INSERT OR UPDATE OR DELETE ON public.ticket_payments FOR EACH ROW EXECUTE FUNCTION public.capture_record_change();
CREATE OR REPLACE FUNCTION public.guard_ticket_processing() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.can_process_tickets(auth.uid()) THEN
  IF TG_OP = 'UPDATE' OR NEW.assigned_officer_id IS NOT NULL OR NEW.due_date IS NOT NULL THEN RAISE EXCEPTION 'Only admins, managers and supervisors may process tickets' USING ERRCODE='42501'; END IF;
 END IF;
 IF NEW.assigned_officer_id IS NOT NULL AND NOT public.is_staff(NEW.assigned_officer_id) THEN RAISE EXCEPTION 'Choose an approved officer' USING ERRCODE='23514'; END IF;
 IF TG_OP = 'UPDATE' AND NEW.status = 'paid' AND OLD.status IS DISTINCT FROM 'paid' THEN
  IF NEW.fine_amount IS NULL OR NEW.fine_amount <= 0 OR (SELECT coalesce(sum(amount),0) FROM public.ticket_payments WHERE ticket_id=NEW.id) < NEW.fine_amount THEN RAISE EXCEPTION 'Record the full payment before marking the ticket paid' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_ticket_processing BEFORE INSERT OR UPDATE ON public.traffic_tickets FOR EACH ROW EXECUTE FUNCTION public.guard_ticket_processing();
CREATE POLICY "Ticket processing roles only" ON public.traffic_tickets AS RESTRICTIVE FOR UPDATE TO authenticated USING(public.can_process_tickets(auth.uid())) WITH CHECK(public.can_process_tickets(auth.uid()));
CREATE OR REPLACE FUNCTION public.ticket_officer_options() RETURNS TABLE(id uuid, name text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.can_process_tickets(auth.uid()) THEN RAISE EXCEPTION 'Ticket processing permission required' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT p.id, coalesce(nullif(trim(p.full_name),''),'Officer ' || left(p.id::text,8)) FROM public.profiles p WHERE public.is_staff(p.id) ORDER BY 2;
END $$;
REVOKE ALL ON FUNCTION public.ticket_officer_options() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ticket_officer_options() TO authenticated;
CREATE OR REPLACE FUNCTION public.record_ticket_payment(_ticket_id uuid, _person_id uuid, _amount numeric, _payment_date date, _reference text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.traffic_tickets; total numeric; payment_id uuid;
BEGIN
 IF NOT public.can_process_tickets(auth.uid()) THEN RAISE EXCEPTION 'Only admins, managers and supervisors may record payments' USING ERRCODE='42501'; END IF;
 SELECT * INTO t FROM public.traffic_tickets WHERE id=_ticket_id AND person_id=_person_id FOR UPDATE;
 IF NOT FOUND OR t.created_at < now()-interval '36 months' THEN RAISE EXCEPTION 'Ticket is unavailable'; END IF;
 IF t.status NOT IN ('unpaid','paid') OR t.status='paid' THEN RAISE EXCEPTION 'Only unpaid tickets accept payments'; END IF;
 IF _amount IS NULL OR _amount <= 0 OR round(_amount,2)<>_amount OR _payment_date IS NULL OR _payment_date>CURRENT_DATE OR length(trim(coalesce(_reference,''))) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Enter a positive amount, valid payment date and payment reference'; END IF;
 SELECT coalesce(sum(amount),0) INTO total FROM public.ticket_payments WHERE ticket_id=t.id;
 IF t.fine_amount IS NULL OR total+_amount>t.fine_amount THEN RAISE EXCEPTION 'Payment exceeds the remaining fine'; END IF;
 INSERT INTO public.ticket_payments(ticket_id,person_id,amount,payment_date,reference,recorded_by) VALUES(t.id,t.person_id,_amount,_payment_date,trim(_reference),auth.uid()) RETURNING id INTO payment_id;
 UPDATE public.traffic_tickets SET status=CASE WHEN total+_amount=t.fine_amount THEN 'paid' ELSE 'unpaid' END WHERE id=t.id;
 RETURN payment_id;
END $$;
REVOKE ALL ON FUNCTION public.record_ticket_payment(uuid,uuid,numeric,date,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_ticket_payment(uuid,uuid,numeric,date,text) TO authenticated;
COMMENT ON TABLE public.ticket_payments IS 'Append-only recorded payments; corrected history remains immutable. Retention cascades with the ticket while audit snapshots remain.';