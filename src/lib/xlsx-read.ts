import { strFromU8, unzipSync } from "fflate";

export type SheetCell = { text: string; link: string };

const EMPTY: SheetCell = { text: "", link: "" };

function decode(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function attrs(source: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of source.matchAll(/([\w:]+)\s*=\s*"([^"]*)"/g)) {
    const key = m[1];
    if (key) out[key] = decode(m[2] ?? "");
  }
  return out;
}

function textRuns(xml: string): string {
  const withoutPhonetic = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "");
  let text = "";
  for (const m of withoutPhonetic.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) text += decode(m[1] ?? "");
  return text;
}

function columnIndex(ref: string): number {
  let index = 0;
  for (const ch of ref.toUpperCase()) {
    const code = ch.charCodeAt(0);
    if (code < 65 || code > 90) break;
    index = index * 26 + (code - 64);
  }
  return index - 1;
}

function resolvePath(base: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const parts = base.split("/").slice(0, -1);
  for (const part of target.split("/")) {
    if (part === "..") parts.pop();
    else if (part !== ".") parts.push(part);
  }
  return parts.join("/");
}

function relationships(xml: string | undefined): Map<string, string> {
  const map = new Map<string, string>();
  if (!xml) return map;
  for (const m of xml.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const a = attrs(m[1] ?? "");
    const id = a["Id"];
    const target = a["Target"];
    if (id && target) map.set(id, target);
  }
  return map;
}

/** Reads the first worksheet of an .xlsx file into rows of cells (text + hyperlink). */
export function readFirstSheet(bytes: Uint8Array): SheetCell[][] {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (file) => file.name.startsWith("xl/") && /\.(xml|rels)$/.test(file.name) });
  } catch {
    throw new Error("הקובץ אינו קובץ אקסל תקין");
  }
  const read = (path: string): string | undefined => {
    const data = files[path];
    return data ? strFromU8(data) : undefined;
  };

  const workbook = read("xl/workbook.xml");
  if (!workbook) throw new Error("הקובץ אינו קובץ אקסל תקין");
  const firstSheet = /<sheet\b([^>]*)\/?>/.exec(workbook);
  const sheetRelId = firstSheet ? attrs(firstSheet[1] ?? "")["r:id"] : undefined;
  const workbookRels = relationships(read("xl/_rels/workbook.xml.rels"));
  const sheetTarget = sheetRelId ? workbookRels.get(sheetRelId) : undefined;
  const sheetPath = sheetTarget ? resolvePath("xl/workbook.xml", sheetTarget) : "xl/worksheets/sheet1.xml";
  const sheet = read(sheetPath);
  if (!sheet) throw new Error("לא נמצא גיליון בקובץ");

  const shared: string[] = [];
  const sharedXml = read("xl/sharedStrings.xml");
  if (sharedXml) {
    for (const m of sharedXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>|<si\b[^>]*\/>/g)) {
      shared.push(textRuns(m[1] ?? ""));
    }
  }

  const sheetName = sheetPath.split("/").pop() ?? "";
  const relsPath = `${sheetPath.split("/").slice(0, -1).join("/")}/_rels/${sheetName}.rels`;
  const sheetRels = relationships(read(relsPath));
  const links = new Map<string, string>();
  for (const m of sheet.matchAll(/<hyperlink\b([^>]*)\/?>/g)) {
    const a = attrs(m[1] ?? "");
    const ref = (a["ref"] ?? "").split(":")[0];
    const target = a["r:id"] ? sheetRels.get(a["r:id"]) : undefined;
    if (ref && target) links.set(ref.toUpperCase(), decode(target));
  }

  const rows: SheetCell[][] = [];
  for (const rowMatch of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: SheetCell[] = [];
    for (const c of (rowMatch[1] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = attrs(c[1] ?? "");
      const ref = (a["r"] ?? "").toUpperCase();
      const col = columnIndex(ref);
      if (col < 0) continue;
      const inner = c[2] ?? "";
      const value = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? "";
      let text = "";
      if (a["t"] === "s") text = shared[Number(value)] ?? "";
      else if (a["t"] === "inlineStr") text = textRuns(inner);
      else text = decode(value);
      const link = links.get(ref) ?? "";
      if (!text && !link) continue;
      while (row.length < col) row.push(EMPTY);
      row[col] = { text, link };
    }
    if (row.length > 0) rows.push(row);
  }
  return rows;
}
