import { supabase } from "@/integrations/supabase/client";

/**
 * Returns true when a Supabase session is available on this device.
 * Waits briefly for OAuth/email links that hydrate the session from the URL.
 */
export async function hasActiveSession(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  const { data } = await supabase.auth.getSession();
  if (data.session) return true;

  const url = window.location.href;
  const pendingAuthInUrl = /[#?&](access_token|code|refresh_token)=/.test(url);
  if (!pendingAuthInUrl) return false;

  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 150));
    const { data: retry } = await supabase.auth.getSession();
    if (retry.session) return true;
  }
  return false;
}
