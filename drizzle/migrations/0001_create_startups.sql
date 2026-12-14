CREATE TYPE public.startup_interest AS ENUM ('yes','maybe','no');

CREATE TABLE public.startups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  presenters text NOT NULL DEFAULT '',
  owners text NOT NULL DEFAULT '',
  problem text NOT NULL DEFAULT '',
  solution text NOT NULL DEFAULT '',
  market text NOT NULL DEFAULT '',
  team text NOT NULL DEFAULT '',
  business_model text NOT NULL DEFAULT '',
  go_to_market text NOT NULL DEFAULT '',
  website_url text NOT NULL DEFAULT '',
  has_customers boolean,
  customers_details text NOT NULL DEFAULT '',
  presentation_url text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX startups_created_by_idx ON public.startups(created_by);
ALTER TABLE public.startups ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.startups TO authenticated;

CREATE POLICY "startups read" ON public.startups FOR SELECT TO authenticated USING (true);
CREATE POLICY "startups insert" ON public.startups FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()),'admin')) OR (select public.has_role((select auth.uid()),'startup_manager')));
CREATE POLICY "startups update" ON public.startups FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()),'admin')) OR (select public.has_role((select auth.uid()),'startup_manager')))
  WITH CHECK ((select public.has_role((select auth.uid()),'admin')) OR (select public.has_role((select auth.uid()),'startup_manager')));
CREATE POLICY "startups delete" ON public.startups FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()),'admin')) OR (select public.has_role((select auth.uid()),'startup_manager')));

CREATE TABLE public.startup_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id uuid NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  presentation_quality int CHECK (presentation_quality BETWEEN 1 AND 10),
  pitch_quality int CHECK (pitch_quality BETWEEN 1 AND 10),
  overall_impression int CHECK (overall_impression BETWEEN 1 AND 10),
  interest public.startup_interest,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (startup_id, user_id)
);
CREATE INDEX startup_ratings_user_idx ON public.startup_ratings(user_id);
ALTER TABLE public.startup_ratings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.startup_ratings TO authenticated;
CREATE POLICY "ratings read" ON public.startup_ratings FOR SELECT TO authenticated USING (true);
CREATE POLICY "ratings insert own" ON public.startup_ratings FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "ratings update own" ON public.startup_ratings FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

-- everyone sees rater names
DROP POLICY "own profile read" ON public.profiles;
CREATE POLICY "profiles read" ON public.profiles FOR SELECT TO authenticated USING (true);
