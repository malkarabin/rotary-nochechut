import { describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { buildStartupsCsv } from "@/lib/startups-csv";

type Startup = Database["public"]["Tables"]["startups"]["Row"];
type Rating = Database["public"]["Tables"]["startup_ratings"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];

const startup: Startup = {
  id: "startup-1",
  name: "סטארטאפ לדוגמה",
  presenters: "דנה כהן",
  owners: "דנה ודני",
  field: "פינטech",
  problem: "בעיה",
  solution: "פתרון",
  additional_info: "פרטים נוספים על הסטארטאפ",
  needs: "",
  market: "שוק",
  team: "dana@example.com",
  business_model: "מנויים",
  go_to_market: "מכירות ישירות",
  website_url: "https://example.com",
  has_customers: true,
  customers_details: "שני לקוחות",
  presentation_url: "https://drive.google.com/presentation",
  created_by: null,
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
};

const rating: Rating = {
  id: "rating-1",
  startup_id: startup.id,
  user_id: "user-1",
  presentation_quality: 8,
  pitch_quality: 9,
  overall_impression: 10,
  interest: "maybe",
  notes: 'הערה עם "מרכאות"',
  created_at: "2026-12-10T10:00:00Z",
  updated_at: "2026-12-10T11:00:00Z",
};

const profile: Profile = {
  id: "user-1",
  full_name: "ישראל ישראלי",
  email: "israel@example.com",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("ייצוא סטארטאפים ל-CSV", () => {
  it("מייצא מידע נוסף בעמודה אחת במקום ארבעת השדות הישנים", () => {
    const csv = buildStartupsCsv([startup], [], []);
    const header = csv.split("\r\n")[0] ?? "";
    expect(header).toContain('"מידע נוסף / מה הסטארטאפ צריך?"');
    for (const label of ["השוק", "הצוות", "מודל עסקי", "אסטרטגיית החדירה"]) {
      expect(header).not.toContain(`"${label}"`);
    }
    expect(csv).toContain('"פתרון","פרטים נוספים על הסטארטאפ","https://example.com"');
    expect(csv).not.toContain('"מנויים"');
  });

  it("כולל פרטי סטארטאפ, שם מדרג, ציונים והערות", () => {
    const csv = buildStartupsCsv([startup], [rating], [profile]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"סטארטאפ לדוגמה"');
    expect(csv).toContain('"ישראל ישראלי"');
    expect(csv).toContain('"8","9","10","אולי"');
    expect(csv).toContain('"הערה עם ""מרכאות"""');
    expect(csv).toContain('"כן","שני לקוחות"');
    expect(csv).toContain('"דנה ודני","dana@example.com","פינטech","בעיה"');
    expect(csv.split("\r\n")[0]).toContain('"שמות השותפים / בעלים","פרטי קשר","תחום"');
  });

  it("מייצא גם סטארטאפ ללא דירוגים", () => {
    const unrated = { ...startup, id: "startup-2", name: "בלי דירוג" };
    const csv = buildStartupsCsv([startup, unrated], [rating], [profile]);

    expect(csv.split("\r\n")).toHaveLength(3);
    expect(csv).toContain('"בלי דירוג"');
  });

  it("מונע הפעלת נוסחאות מתוכן שהמשתמשים הזינו", () => {
    const dangerous = { ...startup, name: "=נוסחה" };
    const csv = buildStartupsCsv([dangerous], [], []);

    expect(csv).toContain('"\'=נוסחה"');
  });
});
