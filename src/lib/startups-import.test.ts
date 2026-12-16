import { describe, expect, it } from "vitest";
import { mapSheetRows, planSync, type ExistingStartup } from "@/lib/startups-import";
import type { SheetCell } from "@/lib/xlsx-read";

const c = (text = "", link = ""): SheetCell => ({ text, link });
const HEADER = [
  "תאריך",
  "מקור",
  "שם המיזם",
  'מציג המיזם מנכ"ל בעלים',
  "דואר אלקטרוני/טלפון",
  "נושא",
  "אתר",
  "מצגת מהדרייב",
].map((t) => c(t));

const row = (
  name: string,
  presenter = "",
  contact = c(),
  topic = "",
  website = c(),
  deck = c(),
): SheetCell[] => [c("2026-07-16"), c("נשים מציגות"), c(name), c(presenter), contact, c(topic), website, deck];

const LONG = "פלטפורמה חכמה לניהול והצלחת תהליכי הטמעת מערכות בארגונים, המשלבת בינה מלאכותית וניהול פרויקטים";

const existing = (over: Partial<ExistingStartup> = {}): ExistingStartup => ({
  id: "id-1",
  name: "Luzya",
  presenters: "אלומה גנון",
  field: "",
  additional_info: "מידע שהוזן באפליקציה",
  team: "",
  website_url: "",
  presentation_url: "",
  ...over,
});

describe("מיפוי קובץ הסטארטאפים מהדרייב", () => {
  it("נושא עד 80 תווים נכנס לתחום, ונושא ארוך למידע נוסף", () => {
    expect(LONG.length).toBeGreaterThan(80);
    const [short, long] = mapSheetRows([HEADER, row("A", "", c(), "זיהוי סוגי סרטן"), row("B", "", c(), LONG)]);
    expect(short).toMatchObject({ field: "זיהוי סוגי סרטן", additional_info: "" });
    expect(long).toMatchObject({ field: "", additional_info: LONG });
  });

  it("פרטי קשר מכילים מיילים בלבד, בלי טלפונים", () => {
    const [mail, phone, both] = mapSheetRows([
      HEADER,
      row("A", "", c("michal@alwaysconnect.ai", "mailto:michal@alwaysconnect.ai")),
      row("B", "", c("054-9702728")),
      row("C", "", c("050-6220618 / sam@ducura.com")),
    ]);
    expect(mail?.team).toBe("michal@alwaysconnect.ai");
    expect(phone?.team).toBe("");
    expect(both?.team).toBe("sam@ducura.com");
  });

  it("שם שכתוב עם קו ותחום מתפצל לשם ולתחום", () => {
    const [s] = mapSheetRows([HEADER, row("Inactu – GovTech / ERP / AI ", "", c(), LONG)]);
    expect(s).toMatchObject({ name: "Inactu", field: "GovTech / ERP / AI", additional_info: LONG });
    const [plain] = mapSheetRows([HEADER, row("st-diagnostic")]);
    expect(plain?.name).toBe("st-diagnostic");
  });

  it("תאריך ומקור לא מיובאים, ושורות ריקות מדולגות", () => {
    const list = mapSheetRows([[c("כותרת")], HEADER, row(""), row("Waystage", "איציק פומרנץ")]);
    expect(list).toHaveLength(1);
    expect(JSON.stringify(list)).not.toContain("נשים מציגות");
    expect(JSON.stringify(list)).not.toContain("2026-07-16");
  });

  it("אתר וקישור מצגת נשמרים כקישורים תקינים", () => {
    const [s] = mapSheetRows([
      HEADER,
      row("A", "", c(), "", c("alwaysconnect.ai"), c("One Pager", "https://drive.google.com/file/d/abc/view")),
      row("B", "", c(), "", c(), c("שם קובץ בלי קישור")),
    ]);
    expect(s?.website_url).toBe("https://alwaysconnect.ai/");
    expect(s?.presentation_url).toBe("https://drive.google.com/file/d/abc/view");
    expect(mapSheetRows([HEADER, row("B", "", c(), "", c(), c("שם קובץ בלי קישור"))])[0]?.presentation_url).toBe("");
  });

  it("קובץ בלי עמודת שם המיזם נדחה", () => {
    expect(() => mapSheetRows([[c("משהו אחר")]])).toThrow();
  });
});

describe("סנכרון מול הסטארטאפים הקיימים", () => {
  const imported = mapSheetRows([
    HEADER,
    row("  luzya ", "אלומה גנון", c("ag@fusingpeople.com"), "", c("https://luzya.app/")),
    row("Digma", "שלומית", c("s@digmamedical.com")),
  ]);

  it("שם חדש נוסף, ושם קיים מתעדכן באותה שורה בלי כפילות", () => {
    const plan = planSync([existing()], imported);
    expect(plan.inserts.map((s) => s.name)).toEqual(["Digma"]);
    expect(plan.updates).toEqual([
      { id: "id-1", name: "Luzya", changes: { team: "ag@fusingpeople.com", website_url: "https://luzya.app/" } },
    ]);
  });

  it("תא ריק בקובץ לא מוחק ערך קיים", () => {
    const plan = planSync([existing()], imported);
    expect(plan.updates[0]?.changes).not.toHaveProperty("additional_info");
    expect(plan.updates[0]?.changes).not.toHaveProperty("field");
  });

  it("סנכרון חוזר בלי שינוי בקובץ לא מוסיף ולא מעדכן", () => {
    const synced = imported.map((s, i) => ({ ...s, id: `id-${i}` }));
    expect(planSync(synced, imported)).toEqual({ inserts: [], updates: [] });
  });
});
