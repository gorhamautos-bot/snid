ALTER TABLE public.traffic_tickets ADD COLUMN removed_at timestamptz, ADD COLUMN restored_at timestamptz;
CREATE TABLE public.ticket_retention_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), person_id uuid NOT NULL, ticket_id uuid NOT NULL, ticket_number text NOT NULL, event_type text NOT NULL CHECK(event_type IN ('removed','restored','permanently_removed')), occurred_at timestamptz NOT NULL DEFAULT now(), actor_id uuid DEFAULT auth.uid());
GRANT SELECT ON public.ticket_retention_events TO authenticated;
GRANT ALL ON public.ticket_retention_events TO service_role;
ALTER TABLE public.ticket_retention_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read retention notices" ON public.ticket_retention_events FOR SELECT TO authenticated USING(public.is_staff(auth.uid()));
CREATE INDEX ticket_retention_events_recent_idx ON public.ticket_retention_events(occurred_at DESC);
CREATE TRIGGER audit_record_changes AFTER INSERT OR UPDATE OR DELETE ON public.ticket_retention_events FOR EACH ROW EXECUTE FUNCTION public.capture_record_change();
CREATE OR REPLACE FUNCTION public.guard_ticket_retention() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF current_user NOT IN ('postgres','supabase_admin') THEN
  IF TG_OP='INSERT' THEN
   IF NEW.removed_at IS NOT NULL OR NEW.restored_at IS NOT NULL THEN RAISE EXCEPTION 'Ticket lifecycle is system-controlled' USING ERRCODE='42501'; END IF;
  ELSIF NEW.removed_at IS DISTINCT FROM OLD.removed_at OR NEW.restored_at IS DISTINCT FROM OLD.restored_at THEN RAISE EXCEPTION 'Use the protected restoration action' USING ERRCODE='42501';
  ELSIF OLD.removed_at IS NOT NULL OR (OLD.restored_at IS NOT NULL AND OLD.restored_at < now()-interval '24 months') OR (OLD.restored_at IS NULL AND OLD.created_at < now()-interval '36 months') THEN RAISE EXCEPTION 'Ticket is no longer active' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_ticket_retention BEFORE INSERT OR UPDATE ON public.traffic_tickets FOR EACH ROW EXECUTE FUNCTION public.guard_ticket_retention();
CREATE OR REPLACE FUNCTION public.cleanup_expired_traffic_tickets() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public SET timezone='UTC' AS $$ DECLARE t public.traffic_tickets; removed integer:=0; BEGIN
 FOR t IN SELECT * FROM public.traffic_tickets WHERE (restored_at IS NULL AND removed_at IS NULL AND created_at < now()-interval '36 months') OR (restored_at IS NOT NULL AND restored_at < now()-interval '24 months') FOR UPDATE LOOP
  IF t.restored_at IS NULL THEN
   UPDATE public.traffic_tickets SET removed_at=now() WHERE id=t.id;
   INSERT INTO public.ticket_retention_events(person_id,ticket_id,ticket_number,event_type) VALUES(t.person_id,t.id,t.ticket_number,'removed');
  ELSE
   INSERT INTO public.ticket_retention_events(person_id,ticket_id,ticket_number,event_type) VALUES(t.person_id,t.id,t.ticket_number,'permanently_removed');
   DELETE FROM public.traffic_tickets WHERE id=t.id;
  END IF;
  removed:=removed+1;
 END LOOP;
 RETURN removed;
END $$;
REVOKE ALL ON FUNCTION public.cleanup_expired_traffic_tickets() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_traffic_tickets() TO service_role;
CREATE OR REPLACE FUNCTION public.restore_traffic_ticket(_ticket_id uuid) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path=public SET timezone='UTC' AS $$ DECLARE t public.traffic_tickets; restored timestamptz:=now(); BEGIN
 IF auth.uid() IS NULL OR NOT public.can_delete_records(auth.uid()) THEN RAISE EXCEPTION 'Only admins and managers may restore removed tickets' USING ERRCODE='42501'; END IF;
 SELECT * INTO t FROM public.traffic_tickets WHERE id=_ticket_id FOR UPDATE;
 IF NOT FOUND OR t.removed_at IS NULL OR t.restored_at IS NOT NULL THEN RAISE EXCEPTION 'Ticket is unavailable or has already been restored'; END IF;
 UPDATE public.traffic_tickets SET removed_at=NULL,restored_at=restored WHERE id=t.id;
 INSERT INTO public.ticket_retention_events(person_id,ticket_id,ticket_number,event_type) VALUES(t.person_id,t.id,t.ticket_number,'restored');
 RETURN restored;
END $$;
REVOKE ALL ON FUNCTION public.restore_traffic_ticket(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.restore_traffic_ticket(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.record_ticket_payment(_ticket_id uuid, _person_id uuid, _amount numeric, _payment_date date, _reference text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE t public.traffic_tickets; total numeric; payment_id uuid; BEGIN
 IF NOT public.can_process_tickets(auth.uid()) THEN RAISE EXCEPTION 'Only admins, managers and supervisors may record payments' USING ERRCODE='42501'; END IF;
 SELECT * INTO t FROM public.traffic_tickets WHERE id=_ticket_id AND person_id=_person_id FOR UPDATE;
 IF NOT FOUND OR t.removed_at IS NOT NULL OR (t.restored_at IS NULL AND t.created_at < now()-interval '36 months') OR (t.restored_at IS NOT NULL AND t.restored_at < now()-interval '24 months') THEN RAISE EXCEPTION 'Ticket is unavailable'; END IF;
 IF t.status<>'unpaid' THEN RAISE EXCEPTION 'Only unpaid tickets accept payments'; END IF;
 IF _amount IS NULL OR _amount<=0 OR round(_amount,2)<>_amount OR _payment_date IS NULL OR _payment_date>CURRENT_DATE OR length(trim(coalesce(_reference,''))) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Enter a positive amount, valid payment date and payment reference'; END IF;
 SELECT coalesce(sum(amount),0) INTO total FROM public.ticket_payments WHERE ticket_id=t.id;
 IF t.fine_amount IS NULL OR total+_amount>t.fine_amount THEN RAISE EXCEPTION 'Payment exceeds the remaining fine'; END IF;
 INSERT INTO public.ticket_payments(ticket_id,person_id,amount,payment_date,reference,recorded_by) VALUES(t.id,t.person_id,_amount,_payment_date,trim(_reference),auth.uid()) RETURNING id INTO payment_id;
 UPDATE public.traffic_tickets SET status=CASE WHEN total+_amount=t.fine_amount THEN 'paid' ELSE 'unpaid' END WHERE id=t.id;
 RETURN payment_id;
END $$;
COMMENT ON COLUMN public.traffic_tickets.removed_at IS '36-month removal from active records; one admin/manager restore allowed.';
COMMENT ON COLUMN public.traffic_tickets.restored_at IS 'Immutable one-time restoration date; permanently delete strictly after 24 calendar months, preserving audits.';