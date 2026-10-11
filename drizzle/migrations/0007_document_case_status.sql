ALTER TABLE public.person_files ADD COLUMN case_status text;
COMMENT ON COLUMN public.person_files.case_status IS 'Case status dropdown for the document: PENDING, OPEN or CLOSED';