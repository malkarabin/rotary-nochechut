ALTER TABLE public.startups ADD COLUMN IF NOT EXISTS needs text NOT NULL DEFAULT '';

COMMENT ON COLUMN public.startups.needs IS 'מה הסטארטאפ צריך';