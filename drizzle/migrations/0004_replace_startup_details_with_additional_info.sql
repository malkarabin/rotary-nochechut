ALTER TABLE public.startups ADD COLUMN additional_info text NOT NULL DEFAULT '';
UPDATE public.startups SET additional_info = concat_ws(E'\n\n', CASE WHEN btrim(market) <> '' THEN 'השוק: ' || market END, CASE WHEN btrim(team) <> '' THEN 'הצוות: ' || team END, CASE WHEN btrim(business_model) <> '' THEN 'מודל עסקי: ' || business_model END, CASE WHEN btrim(go_to_market) <> '' THEN 'אסטרטגיית החדירה: ' || go_to_market END);
COMMENT ON COLUMN public.startups.market IS 'DEPRECATED: replaced by additional_info; retained for older app versions';
COMMENT ON COLUMN public.startups.team IS 'DEPRECATED: replaced by additional_info; retained for older app versions';
COMMENT ON COLUMN public.startups.business_model IS 'DEPRECATED: replaced by additional_info; retained for older app versions';
COMMENT ON COLUMN public.startups.go_to_market IS 'DEPRECATED: replaced by additional_info; retained for older app versions';