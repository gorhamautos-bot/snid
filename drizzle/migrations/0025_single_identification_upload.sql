CREATE OR REPLACE FUNCTION public.guard_single_identification_file()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.document_type IS NULL OR NEW.document_type NOT IN ('National ID card', 'Driver''s license') THEN
    RETURN NEW;
  END IF;
  -- Preserve legacy duplicates and permit ordinary metadata edits.
  IF TG_OP = 'UPDATE' THEN
    IF NEW.person_id = OLD.person_id AND NEW.document_type IS NOT DISTINCT FROM OLD.document_type AND NEW.file_path = OLD.file_path THEN
      RETURN NEW;
    END IF;
  END IF;
  -- Serialize identification writes for this profile, including concurrent uploads.
  PERFORM 1 FROM public.people WHERE id = NEW.person_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.person_files WHERE person_id = NEW.person_id AND document_type = NEW.document_type AND id <> NEW.id) THEN
    RAISE EXCEPTION 'Only one image is allowed for %.', NEW.document_type USING ERRCODE = '23514';
  END IF;
  IF NEW.mime_type IS NULL OR NEW.mime_type NOT LIKE 'image/%' THEN
    RAISE EXCEPTION 'Choose an image for %.', NEW.document_type USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_single_identification_file BEFORE INSERT OR UPDATE ON public.person_files FOR EACH ROW EXECUTE FUNCTION public.guard_single_identification_file();