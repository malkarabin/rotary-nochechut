import type { SheetCell } from "@/lib/xlsx-read";

/** The startup fields the Drive sheet can fill. Empty string = the sheet has no value. */
export type ImportedStartup = {
  name: string;
  presenters: string;
  field: string;
  additional_info: string;
  team: string;
  website_url: string;
  presentation_url: string;
};

export const IMPORT_KEYS = [
  "presenters",
  "field",
  "additional_info",
  "team",
  "website_url",
  "presentation_url",
] as const satisfies readonly (keyof ImportedStartup)[];

export type ImportKey = (typeof IMPORT_KEYS)[number];

export const SHORT_TOPIC_MAX = 80;

const COLUMNS = {
  name: "שם המיזם",
  presenters: "מציג",
  contact: "דואר",
  topic: "נושא",
  website: "אתר",
  presentation: "מצגת",
} as const;

type ColumnKey = keyof typeof COLUMNS;

function clean(text: string | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

export function normalizeName(name: string): string {
  return clean(name.normalize("NFKC")).toLowerCase();
}

function httpUrl(value: string): string {
  const t = value.trim();
  if (!t || /\s/.test(t)) return "";
  const withProto = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withProto);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    if (!u.hostname.includes(".")) return "";
    return u.toString();
  } catch {
    return "";
  }
}

export function extractEmails(...sources: string[]): string {
  const seen = new Set<string>();
  const emails: string[] = [];
  for (const source of sources) {
    for (const m of source.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) {
      const key = m[0].toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        emails.push(m[0]);
      }
    }
  }
  return emails.join(", ");
}

/** Turns the sheet's rows into startups. Date and source columns are never read. */
export function mapSheetRows(rows: SheetCell[][]): ImportedStartup[] {
  const headerIndex = rows.findIndex((row) => row.some((c) => clean(c.text).includes(COLUMNS.name)));
  const header = rows[headerIndex];
  if (!header) throw new Error('לא נמצאה בקובץ שורת כותרות עם העמודה "שם המיזם"');

  const col = {} as Record<ColumnKey, number>;
  for (const key of Object.keys(COLUMNS) as ColumnKey[]) {
    col[key] = header.findIndex((c) => clean(c.text).includes(COLUMNS[key]));
  }

  const result: ImportedStartup[] = [];
  const seen = new Set<string>();
  for (const row of rows.slice(headerIndex + 1)) {
    const cell = (key: ColumnKey): SheetCell => row[col[key]] ?? { text: "", link: "" };
    const rawName = clean(cell("name").text);
    if (!rawName) continue;

    const split = /^(.+?)\s+[–—-]\s+(.+)$/.exec(rawName);
    const name = clean(split?.[1] ?? rawName);
    const nameField = clean(split?.[2]);
    const key = normalizeName(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    const topic = clean(cell("topic").text);
    let field = nameField;
    let additionalInfo = "";
    if (topic) {
      if (!nameField && topic.length <= SHORT_TOPIC_MAX) field = topic;
      else additionalInfo = topic;
    }

    const contact = cell("contact");
    const website = cell("website");
    const presentation = cell("presentation");

    result.push({
      name,
      presenters: clean(cell("presenters").text),
      field,
      additional_info: additionalInfo,
      team: extractEmails(contact.text, contact.link),
      website_url: httpUrl(website.link) || httpUrl(clean(website.text)),
      presentation_url: httpUrl(presentation.link),
    });
  }
  return result;
}

export type ExistingStartup = { id: string; name: string } & Record<ImportKey, string | null>;

export type SyncPlan = {
  inserts: ImportedStartup[];
  updates: { id: string; name: string; changes: Partial<Record<ImportKey, string>> }[];
};

/**
 * New name -> insert. Existing name -> update only the cells the sheet fills
 * and that differ; an empty sheet cell never erases what the app holds.
 */
export function planSync(existing: ExistingStartup[], imported: ImportedStartup[]): SyncPlan {
  const byName = new Map(existing.map((s) => [normalizeName(s.name), s]));
  const plan: SyncPlan = { inserts: [], updates: [] };
  for (const item of imported) {
    const current = byName.get(normalizeName(item.name));
    if (!current) {
      plan.inserts.push(item);
      continue;
    }
    const changes: Partial<Record<ImportKey, string>> = {};
    for (const key of IMPORT_KEYS) {
      const next = item[key];
      if (next && next !== (current[key] ?? "").trim()) changes[key] = next;
    }
    if (Object.keys(changes).length > 0) {
      plan.updates.push({ id: current.id, name: current.name, changes });
    }
  }
  return plan;
}
