ALTER TABLE public.person_files ADD COLUMN replaced_at timestamptz;
COMMENT ON COLUMN public.person_files.replaced_at IS 'Identification image archived when replaced; null is current. Original file and saved expiry dates are retained.';
WITH ranked AS (SELECT id, lead(created_at) OVER (PARTITION BY person_id, document_type ORDER BY created_at, id) AS next_upload FROM public.person_files WHERE document_type IN ('National ID card', 'Driver''s license'))
UPDATE public.person_files f SET replaced_at = r.next_upload FROM ranked r WHERE f.id = r.id AND r.next_upload IS NOT NULL;
CREATE UNIQUE INDEX person_files_current_identification ON public.person_files (person_id, document_type) WHERE replaced_at IS NULL AND document_type IN ('National ID card', 'Driver''s license');
CREATE OR REPLACE FUNCTION public.guard_single_identification_file()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.replaced_at IS NOT NULL THEN
      RAISE EXCEPTION 'Old identification images and dates are read-only.' USING ERRCODE = '23514';
    END IF;
    IF NEW.replaced_at IS DISTINCT FROM OLD.replaced_at THEN
      IF pg_trigger_depth() > 1 AND NEW.replaced_at IS NOT NULL THEN RETURN NEW; END IF;
      RAISE EXCEPTION 'Identification images are archived only by replacement.' USING ERRCODE = '23514';
    END IF;
    IF NEW.person_id = OLD.person_id AND NEW.document_type IS NOT DISTINCT FROM OLD.document_type AND NEW.file_path = OLD.file_path THEN RETURN NEW; END IF;
    IF OLD.document_type IN ('National ID card', 'Driver''s license') THEN
      RAISE EXCEPTION 'Upload a new identification image to replace the current one.' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF NEW.document_type IS NULL OR NEW.document_type NOT IN ('National ID card', 'Driver''s license') THEN RETURN NEW; END IF;
  IF NEW.replaced_at IS NOT NULL THEN RAISE EXCEPTION 'New identification images must be current.' USING ERRCODE = '23514'; END IF;
  IF NEW.mime_type IS NULL OR NEW.mime_type NOT LIKE 'image/%' THEN RAISE EXCEPTION 'Choose an image for %.', NEW.document_type USING ERRCODE = '23514'; END IF;
  PERFORM 1 FROM public.people WHERE id = NEW.person_id FOR UPDATE;
  IF TG_OP = 'UPDATE' AND EXISTS (SELECT 1 FROM public.person_files WHERE person_id = NEW.person_id AND document_type = NEW.document_type AND replaced_at IS NULL AND id <> NEW.id) THEN
    RAISE EXCEPTION 'Upload a new identification image to replace the current one.' USING ERRCODE = '23514';
  END IF;
  UPDATE public.person_files SET replaced_at = clock_timestamp() WHERE person_id = NEW.person_id AND document_type = NEW.document_type AND replaced_at IS NULL AND id <> NEW.id;
  RETURN NEW;
END;
$$;