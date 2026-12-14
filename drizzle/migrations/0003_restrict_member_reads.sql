DROP POLICY IF EXISTS "profiles read" ON public.profiles;
CREATE POLICY "profiles read" ON public.profiles FOR SELECT TO authenticated
USING (id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE OR REPLACE FUNCTION public.is_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
$$;
REVOKE EXECUTE ON FUNCTION public.is_member(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_member(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_profile_names(_ids uuid[] DEFAULT NULL)
RETURNS TABLE(id uuid, full_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.full_name FROM public.profiles p
  WHERE public.is_member(auth.uid()) AND (_ids IS NULL OR p.id = ANY(_ids))
$$;
REVOKE EXECUTE ON FUNCTION public.get_profile_names(uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_profile_names(uuid[]) TO authenticated, service_role;

DROP POLICY IF EXISTS "startups read" ON public.startups;
CREATE POLICY "startups read" ON public.startups FOR SELECT TO authenticated
USING ((select public.is_member((select auth.uid()))));

DROP POLICY IF EXISTS "ratings read" ON public.startup_ratings;
CREATE POLICY "ratings read" ON public.startup_ratings FOR SELECT TO authenticated
USING ((select public.is_member((select auth.uid()))));