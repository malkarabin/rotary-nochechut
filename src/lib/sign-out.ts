import { supabase } from "@/integrations/supabase/client";

/**
 * Full sign-out: revokes the session everywhere and wipes every trace of app
 * state stored on the device (tokens, caches, offline storage, service workers).
 * Ends with a hard navigation so no React/Query state survives in memory.
 */
export async function hardSignOut(redirectTo = "/auth") {
  // Never let a slow mobile connection keep the exit button waiting forever.
  const withTimeout = async (work: Promise<unknown>, milliseconds = 2500) => {
    await Promise.race([
      work,
      new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds)),
    ]);
  };

  // 1. Revoke on the server, while guaranteeing the local exit can continue.
  try {
    await withTimeout(supabase.auth.signOut({ scope: "global" }));
  } catch {
    /* offline or already signed out */
  }
  try {
    await withTimeout(supabase.auth.signOut({ scope: "local" }), 1000);
  } catch {
    /* ignore */
  }

  // 2. Web storage (auth tokens live here on mobile browsers / PWAs).
  try {
    window.localStorage.clear();
  } catch {
    /* ignore */
  }
  try {
    window.sessionStorage.clear();
  } catch {
    /* ignore */
  }

  // 3. Cookies for this origin (SSR cookie-based sessions).
  try {
    for (const cookie of document.cookie.split(";")) {
      const name = cookie.split("=")[0]?.trim();
      if (!name) continue;
      const expiry = "=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      document.cookie = `${name}${expiry}; path=/`;
      document.cookie = `${name}${expiry}; path=/; domain=${window.location.hostname}`;
      document.cookie = `${name}${expiry}; path=/; domain=.${window.location.hostname}`;
    }
  } catch {
    /* ignore */
  }

  // 4. IndexedDB (Supabase/PWA offline stores).
  try {
    const idb = window.indexedDB as IDBFactory & {
      databases?: () => Promise<{ name?: string }[]>;
    };
    const dbs = (await idb.databases?.()) ?? [];
    await withTimeout(
      Promise.all(
        dbs.map(
          (db) =>
            new Promise<void>((resolve) => {
              if (!db.name) return resolve();
              const req = window.indexedDB.deleteDatabase(db.name);
              req.onsuccess = req.onerror = req.onblocked = () => resolve();
            }),
        ),
      ),
      1000,
    );
  } catch {
    /* ignore */
  }

  // 5. Cache Storage + service workers (installed mobile app shell).
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await withTimeout(Promise.all(keys.map((key) => caches.delete(key))), 1000);
    }
  } catch {
    /* ignore */
  }
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await withTimeout(Promise.all(regs.map((reg) => reg.unregister())), 1000);
    }
  } catch {
    /* ignore */
  }

  // 6. Hard reload so no in-memory state (router, query cache) survives.
  window.location.replace(redirectTo);
}
