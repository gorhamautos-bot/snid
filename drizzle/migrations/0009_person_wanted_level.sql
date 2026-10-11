ALTER TABLE public.people ADD COLUMN wanted_level smallint;
ALTER TABLE public.people ADD CONSTRAINT people_wanted_level_check CHECK (wanted_level IN (1, 2, 3));
COMMENT ON COLUMN public.people.wanted_level IS 'NULL means not wanted; levels 1, 2, 3 are record-manager assigned wanted levels.';