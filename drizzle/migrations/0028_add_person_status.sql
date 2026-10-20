ALTER TABLE public.people ADD COLUMN person_status text NOT NULL DEFAULT 'unknown';
ALTER TABLE public.people ADD CONSTRAINT people_person_status_valid CHECK (person_status IN ('active', 'deceased', 'unknown'));
UPDATE public.people SET person_status = 'deceased' WHERE date_of_death IS NOT NULL;
COMMENT ON COLUMN public.people.person_status IS 'Staff-recorded person status, independent of criminal case status; unknown until confirmed.';