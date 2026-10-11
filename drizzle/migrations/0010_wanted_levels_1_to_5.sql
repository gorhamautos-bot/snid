ALTER TABLE public.people DROP CONSTRAINT people_wanted_level_check;
ALTER TABLE public.people ADD CONSTRAINT people_wanted_level_check CHECK (wanted_level >= 1 AND wanted_level <= 5);