import type { Database } from "@/integrations/supabase/types";

const INTEREST_LABEL: Record<Database["public"]["Enums"]["startup_interest"], string> = {
  yes: "כן",
  maybe: "אולי",
  no: "לא",
};

type Startup = Database["public"]["Tables"]["startups"]["Row"];
type Rating = Database["public"]["Tables"]["startup_ratings"]["Row"];
type Profile = Pick<Database["public"]["Tables"]["profiles"]["Row"], "id" | "full_name" | "email">;

const HEADERS = [
  "שם הסטארטאפ",
  "שם המציג/ים",
  "שמות השותפים / בעלים",
  "תחום",
  "מה הבעיה שהוא בא לפתור",
  "מה הפתרון המוצע",
  "השוק",
  "הצוות",
  "מודל עסקי",
  "אסטרטגיית החדירה",
  "אתר החברה",
  "האם יש כבר לקוחות",
  "פירוט לקוחות",
  "קישור למצגת",
  "שם המדרג",
  "איכות המצגת",
  "איכות ההצגה",
  "ציון רושם כללי",
  "מעניין באופן אישי",
  "הערות",
  "עדכון הדירוג",
];

type Cell = string | number | boolean | null | undefined;

function csvCell(value: Cell): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (typeof value === "string" && /^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildStartupsCsv(
  startups: Startup[],
  ratings: Rating[],
  profiles: Profile[],
): string {
  const names = new Map(
    profiles.map((profile) => [profile.id, profile.full_name || profile.email]),
  );
  const rows: Cell[][] = [];

  for (const startup of startups) {
    const details: Cell[] = [
      startup.name,
      startup.presenters,
      startup.owners,
      startup.field,
      startup.problem,
      startup.solution,
      startup.market,
      startup.team,
      startup.business_model,
      startup.go_to_market,
      startup.website_url,
      startup.has_customers === null ? "" : startup.has_customers ? "כן" : "לא",
      startup.customers_details,
      startup.presentation_url,
    ];
    const startupRatings = ratings.filter((rating) => rating.startup_id === startup.id);

    if (startupRatings.length === 0) {
      rows.push([...details, "", "", "", "", "", "", ""]);
      continue;
    }

    for (const rating of startupRatings) {
      rows.push([
        ...details,
        names.get(rating.user_id) ?? "",
        rating.presentation_quality,
        rating.pitch_quality,
        rating.overall_impression,
        rating.interest ? INTEREST_LABEL[rating.interest] : "",
        rating.notes,
        rating.updated_at,
      ]);
    }
  }

  return `\uFEFF${[HEADERS, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}
