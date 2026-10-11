ALTER TABLE public.family_relationships ADD COLUMN divorce_date date;
ALTER TABLE public.family_relationships DROP CONSTRAINT IF EXISTS family_relationships_relationship_check;
ALTER TABLE public.family_relationships ADD CONSTRAINT family_relationships_relationship_check CHECK (relationship IN ('spouse','child','parent','father','mother','daughter','son','wife','husband'));