import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { buildStartupsCsv } from "@/lib/startups-csv";

export type Startup = Database["public"]["Tables"]["startups"]["Row"];
export type StartupInput = Omit<Startup, "id" | "created_at" | "updated_at" | "created_by">;
export type Rating = Database["public"]["Tables"]["startup_ratings"]["Row"];
export type Interest = Database["public"]["Enums"]["startup_interest"];

export const INTEREST_LABEL: Record<Interest, string> = { yes: "כן", maybe: "אולי", no: "לא" };

export const DESCRIPTION_FIELDS: { key: keyof StartupInput; label: string; long?: boolean }[] = [
  { key: "name", label: "שם הסטארטאפ" },
  { key: "presenters", label: "שם המציג/ים" },
  { key: "owners", label: "שמות השותפים / בעלים" },
  { key: "field", label: "תחום" },
  { key: "problem", label: "מה הבעיה שהוא בא לפתור", long: true },
  { key: "solution", label: "מה הפתרון המוצע", long: true },
  { key: "market", label: "השוק", long: true },
  { key: "team", label: "הצוות", long: true },
  { key: "business_model", label: "מודל עסקי", long: true },
  { key: "go_to_market", label: "אסטרטגיית החדירה", long: true },
];

export const emptyStartup = (): StartupInput => ({
  name: "",
  presenters: "",
  owners: "",
  field: "",
  problem: "",
  solution: "",
  market: "",
  team: "",
  business_model: "",
  go_to_market: "",
  website_url: "",
  has_customers: null,
  customers_details: "",
  presentation_url: "",
});

export function average(values: (number | null)[]): number | null {
  const nums = values.filter((v): v is number => typeof v === "number");
  if (nums.length === 0) return null;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
}

export function safeUrl(url: string): string | null {
  const t = url.trim();
  if (!t) return null;
  const withProto = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withProto);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export const startupsQueryOptions = () =>
  queryOptions({
    queryKey: ["startups"],
    queryFn: async () => {
      const [{ data, error }, { data: ratings, error: rErr }] = await Promise.all([
        supabase.from("startups").select("id, name, presenters, field").order("name"),
        supabase.from("startup_ratings").select("startup_id, overall_impression"),
      ]);
      if (error) throw error;
      if (rErr) throw rErr;
      return (data ?? []).map((s) => {
        const mine = (ratings ?? []).filter((r) => r.startup_id === s.id);
        return {
          ...s,
          raters: mine.length,
          avgOverall: average(mine.map((r) => r.overall_impression)),
        };
      });
    },
  });

export const startupQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ["startup", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("startups")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const ratingsQueryOptions = (startupId: string) =>
  queryOptions({
    queryKey: ["startup-ratings", startupId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("startup_ratings")
        .select("*")
        .eq("startup_id", startupId)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      const ids = (data ?? []).map((r) => r.user_id);
      const names = new Map<string, string>();
      if (ids.length) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", ids);
        for (const p of profiles ?? []) names.set(p.id, p.full_name || p.email);
      }
      return (data ?? []).map((r) => ({ ...r, raterName: names.get(r.user_id) ?? "—" }));
    },
  });

export async function saveStartup(id: string | null, input: StartupInput): Promise<string> {
  if (id) {
    const { error } = await supabase
      .from("startups")
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
    return id;
  }
  const { data: u } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("startups")
    .insert({ ...input, created_by: u.user?.id ?? null })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function deleteStartup(id: string) {
  const { error } = await supabase.from("startups").delete().eq("id", id);
  if (error) throw error;
}

export type RatingInput = Pick<
  Rating,
  "presentation_quality" | "pitch_quality" | "overall_impression" | "interest" | "notes"
>;

export async function saveRating(startupId: string, input: RatingInput) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("לא מחובר");
  const { error } = await supabase
    .from("startup_ratings")
    .upsert(
      { ...input, startup_id: startupId, user_id: u.user.id, updated_at: new Date().toISOString() },
      { onConflict: "startup_id,user_id" },
    );
  if (error) throw error;
}

export async function createStartupsCsvBlob(): Promise<Blob> {
  const [startupsResult, ratingsResult, profilesResult] = await Promise.all([
    supabase.from("startups").select("*").order("name"),
    supabase.from("startup_ratings").select("*").order("updated_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name, email"),
  ]);
  if (startupsResult.error) throw startupsResult.error;
  if (ratingsResult.error) throw ratingsResult.error;
  if (profilesResult.error) throw profilesResult.error;

  const csv = buildStartupsCsv(
    startupsResult.data ?? [],
    ratingsResult.data ?? [],
    profilesResult.data ?? [],
  );
  return new Blob([csv], { type: "text/csv;charset=utf-8" });
}
