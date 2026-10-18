-- Rollback-only checks: no test records remain saved.
BEGIN;
DO $$
DECLARE
  person uuid := gen_random_uuid();
  nira uuid := gen_random_uuid();
  license uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  kind text;
BEGIN
  INSERT INTO public.people (id, full_name) VALUES (person, 'Identification limit test');
  INSERT INTO public.person_files (id, person_id, file_name, file_path, document_type, mime_type)
  VALUES (nira, person, 'nira.png', person || '/nira.png', 'National ID card', 'image/png'),
    (license, person, 'license.png', person || '/license.png', 'Driver''s license', 'image/png'),
    (other, person, 'other.png', person || '/other.png', 'Other', 'image/png');
  FOREACH kind IN ARRAY ARRAY['National ID card', 'Driver''s license'] LOOP
    BEGIN
      INSERT INTO public.person_files (person_id, file_name, file_path, document_type, mime_type)
      VALUES (person, 'extra.png', person || '/extra.png', kind, 'image/png');
      RAISE EXCEPTION 'Duplicate identification was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
      UPDATE public.person_files SET document_type = kind WHERE id = other;
      RAISE EXCEPTION 'Reclassification bypassed identification limit';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
  END LOOP;
  UPDATE public.person_files SET document_date = '2026-10-18' WHERE id = nira;
  IF (SELECT count(*) FROM public.person_files WHERE person_id = person AND document_type IN ('National ID card', 'Driver''s license')) <> 2 THEN
    RAISE EXCEPTION 'Expected one file per identification type';
  END IF;
END;
$$;
ROLLBACK;