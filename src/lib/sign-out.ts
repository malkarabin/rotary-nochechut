import { supabase } from "@/integrations/supabase/client";

/**
 * Full sign-out: revokes the session everywhere and wipes every trace of app
 * state stored on the device (tokens, caches, offline storage, service workers).
 * Ends with a hard navigation so no React/Query state survives in memory.
 */
export async function hardSignOut(redirectTo = "/auth") {
  // Start the SDK logout, but never let network or preview-session syncing
  // delay the visible exit. Local storage is cleared synchronously below.
  const sdkSignOut = supabase.auth.signOut({ scope: "global" }).catch(() => undefined);

  // 1. Web storage (auth tokens live here on mobile browsers / PWAs).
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

  // 2. Cookies for this origin (SSR cookie-based sessions).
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

  // 3. Best-effort device cleanup runs in parallel and gets at most a brief
  // moment to finish. The user should never wait on IndexedDB or network I/O.
  const deviceCleanup = Promise.allSettled([
    (async () => {
      const idb = window.indexedDB as IDBFactory & {
        databases?: () => Promise<{ name?: string }[]>;
      };
      const dbs = (await idb.databases?.()) ?? [];
      await Promise.all(
        dbs.map(
          (db) =>
            new Promise<void>((resolve) => {
              if (!db.name) return resolve();
              const req = window.indexedDB.deleteDatabase(db.name);
              req.onsuccess = req.onerror = req.onblocked = () => resolve();
            }),
        ),
      );
    })(),
    (async () => {
      if (!("caches" in window)) return;
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    })(),
    (async () => {
      if (!("serviceWorker" in navigator)) return;
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    })(),
  ]);

  await Promise.race([
    Promise.allSettled([sdkSignOut, deviceCleanup]),
    new Promise<void>((resolve) => window.setTimeout(resolve, 200)),
  ]);

  // 4. Hard reload so no in-memory state (router, query cache) survives.
  window.location.replace(redirectTo);
}
