-- Run as a transaction: no test records persist, but sequence values are never reused.
BEGIN;
DO $$
DECLARE person uuid; first_id uuid; first_number text; second_id uuid; second_number text; changed_number text; next_number text;
BEGIN
  SELECT id INTO person FROM public.people ORDER BY created_at, id LIMIT 1;
  IF person IS NULL THEN RAISE EXCEPTION 'Case numbering tests require an existing person'; END IF;
  IF EXISTS (SELECT 1 FROM public.criminal_records WHERE case_number IS NULL OR case_number !~ '^[0-9]{4}-(0[1-9]|1[0-2])-[0-9]{4}$') THEN
    RAISE EXCEPTION 'Existing case format assertion failed';
  END IF;
  IF EXISTS (SELECT right(case_number,4) FROM public.criminal_records GROUP BY right(case_number,4) HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'Existing four-digit uniqueness assertion failed';
  END IF;
  INSERT INTO public.criminal_records(person_id, offense, offense_date, case_number) VALUES (person, 'Numbering test', '2025-03-01', 'MANUAL-INVALID') RETURNING id, case_number INTO first_id, first_number;
  IF first_number !~ '^2025-03-[0-9]{4}$' THEN RAISE EXCEPTION '2025-03-#### format assertion failed'; END IF;
  INSERT INTO public.criminal_records(person_id, offense, offense_date, case_number) VALUES (person, 'Numbering test', '2025-03-01', first_number) RETURNING id, case_number INTO second_id, second_number;
  IF right(first_number,4) = right(second_number,4) THEN RAISE EXCEPTION 'Same person/month uniqueness assertion failed'; END IF;
  UPDATE public.criminal_records SET case_number = second_number WHERE id = first_id RETURNING case_number INTO changed_number;
  IF changed_number <> first_number THEN RAISE EXCEPTION 'Manual identifier overwrite assertion failed'; END IF;
  UPDATE public.criminal_records SET offense_date = '2026-12-01' WHERE id = first_id RETURNING case_number INTO changed_number;
  IF changed_number <> '2026-12-' || right(first_number,4) THEN RAISE EXCEPTION 'Date edit must retain unique identifier'; END IF;
  INSERT INTO public.criminal_records(person_id, offense, offense_date) VALUES (person, 'Numbering test', '2027-01-01') RETURNING case_number INTO next_number;
  IF right(next_number,4) = right(first_number,4) OR right(next_number,4) = right(second_number,4) THEN RAISE EXCEPTION 'Different month/year uniqueness assertion failed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.record_change_history WHERE record_id = first_id AND action = 'INSERT' AND after_values->>'case_number' = first_number) THEN RAISE EXCEPTION 'Assigned number audit assertion failed'; END IF;
END $$;
ROLLBACK;