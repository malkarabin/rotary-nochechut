import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { mapSheetRows, planSync } from "@/lib/startups-import";
import { readFirstSheet } from "@/lib/xlsx-read";

const DRIVE_FILE_ID = "1AhwWmTGLEfjSdc9O8IbSvKq73Xe488kd";
const DRIVE_URL = `https://connector-gateway.lovable.dev/google_drive/drive/v3/files/${DRIVE_FILE_ID}?alt=media`;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

type StartupRow = Database["public"]["Tables"]["startups"]["Row"];

export type SyncStartupsResult =
  | { ok: true; added: string[]; updated: string[] }
  | { ok: false; error: string };

export const syncStartupsFromDrive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SyncStartupsResult> => {
    const { supabase, userId } = context;

    const [admin, manager] = await Promise.all([
      supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
      supabase.rpc("has_role", { _user_id: userId, _role: "startup_manager" }),
    ]);
    if (admin.error || manager.error) return { ok: false, error: "בדיקת ההרשאות נכשלה. נסי שוב." };
    if (!admin.data && !manager.data) {
      return { ok: false, error: "רק מנהלים ואחראי סטארטאפים יכולים לסנכרן מהדרייב." };
    }

    const lovableKey = process.env["LOVABLE_API_KEY"];
    const driveKey = process.env["GOOGLE_DRIVE_API_KEY"];
    if (!lovableKey || !driveKey) return { ok: false, error: "החיבור ל-Google Drive אינו מוגדר." };

    let bytes: Uint8Array;
    try {
      const response = await fetch(DRIVE_URL, {
        headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": driveKey },
      });
      if (!response.ok) {
        console.error(`Drive download failed [${response.status}]: ${await response.text()}`);
        return {
          ok: false,
          error:
            response.status === 404 || response.status === 403
              ? "אין גישה לקובץ הסטארטאפים בדרייב. בדקי שהוא עדיין קיים ומשותף עם החשבון המחובר."
              : "הקריאה מ-Google Drive נכשלה. נסי שוב בעוד כמה דקות.",
        };
      }
      bytes = new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      console.error("Drive download failed", error);
      return { ok: false, error: "הקריאה מ-Google Drive נכשלה. נסי שוב בעוד כמה דקות." };
    }
    if (bytes.byteLength > MAX_FILE_BYTES) return { ok: false, error: "הקובץ בדרייב גדול מדי." };

    let imported;
    try {
      imported = mapSheetRows(readFirstSheet(bytes));
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "הקובץ אינו תקין." };
    }
    if (imported.length === 0) return { ok: false, error: "לא נמצאו סטארטאפים בקובץ." };

    const { data: existing, error: readError } = await supabase.from("startups").select("*");
    if (readError) {
      console.error("Reading startups failed", readError);
      return { ok: false, error: "קריאת הסטארטאפים הקיימים נכשלה." };
    }

    const plan = planSync(existing ?? [], imported);
    const now = new Date().toISOString();
    const byId = new Map((existing ?? []).map((s) => [s.id, s]));
    const rows: StartupRow[] = [];

    for (const item of plan.inserts) {
      rows.push({
        id: crypto.randomUUID(),
        name: item.name,
        presenters: item.presenters,
        owners: "",
        field: item.field,
        problem: "",
        solution: "",
        additional_info: item.additional_info,
        needs: "",
        market: "",
        team: item.team,
        business_model: "",
        go_to_market: "",
        website_url: item.website_url,
        has_customers: null,
        customers_details: "",
        presentation_url: item.presentation_url,
        created_by: userId,
        created_at: now,
        updated_at: now,
      });
    }
    for (const update of plan.updates) {
      const current = byId.get(update.id);
      if (current) rows.push({ ...current, ...update.changes, updated_at: now });
    }

    if (rows.length > 0) {
      // One statement: either every new and changed startup is saved, or none.
      const { error } = await supabase.from("startups").upsert(rows, { onConflict: "id" });
      if (error) {
        console.error("Saving startups failed", error);
        return { ok: false, error: "שמירת הסטארטאפים נכשלה, ושום דבר לא השתנה." };
      }
    }

    return {
      ok: true,
      added: plan.inserts.map((s) => s.name),
      updated: plan.updates.map((u) => u.name),
    };
  });
