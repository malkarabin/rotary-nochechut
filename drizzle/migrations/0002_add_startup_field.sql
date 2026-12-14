ALTER TABLE public.startups ADD COLUMN IF NOT EXISTS field text;

COMMENT ON COLUMN public.startups.field IS 'תחום הפעילות של הסטארטאפ';