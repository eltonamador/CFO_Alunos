import { normalizeScheduleText } from "./parser";

export interface OfficerTextItem {
  text: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export interface OfficerIdentity {
  serviceAlias: string;
  profileId: string | null;
}

export interface ParsedOfficerDuty {
  sequence: number;
  duty_date: string;
  display_name: string;
  duty_function: string;
  shift: "manha" | "tarde" | "noite" | "diurno" | "noturno";
  starts_at: string;
  ends_at: string;
  profile_id: string | null;
  source_line: string;
}

function dateFromItem(text: string) {
  const match = text.trim().match(/^(\d{2})\/(\d{2})\/(20\d{2})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  )
    return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function shiftFor(x: number, width: number, weekend: boolean) {
  if (weekend) return x < width * 0.6 ? "diurno" : "noturno";
  if (x < width * 0.54) return "manha";
  return x < width * 0.75 ? "tarde" : "noite";
}

const TIMES = {
  manha: ["07:00", "13:00"],
  tarde: ["13:00", "19:00"],
  noite: ["19:00", "07:00"],
  diurno: ["07:00", "19:00"],
  noturno: ["19:00", "07:00"],
} as const;

function textLines(items: OfficerTextItem[]): OfficerTextItem[][] {
  const lines: OfficerTextItem[][] = [];
  for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const line = lines.find(
      (values) =>
        Math.abs(values[0]!.y - item.y) <=
        Math.max(1, Math.min(values[0]!.height ?? 7, item.height ?? 7) * 0.4),
    );
    if (line) line.push(item);
    else lines.push([item]);
  }
  return lines.map((line) => line.sort((a, b) => a.x - b.x));
}

export function hasOfficerRosterHeading(items: OfficerTextItem[]): boolean {
  // Um único título visual pode vir dividido em vários itens no PDF ou no OCR.
  return textLines(items).some((line) => {
    const text = normalizeScheduleText(line.map((item) => item.text).join(" "));
    return text.includes("ESCALA DE SERVICO N") && /OFICIAL DE DIA|SUPERIOR DE DIA/.test(text);
  });
}

/** Recompõe palavras da mesma célula sem juntar oficiais de colunas diferentes. */
function joinCellFragments(items: OfficerTextItem[]): OfficerTextItem[] {
  return textLines(items).flatMap((line) => {
    const cells: OfficerTextItem[] = [];
    for (const item of line) {
      const previous = cells.at(-1);
      const gap = previous?.width === undefined ? Infinity : item.x - previous.x - previous.width;
      if (previous && gap >= -1 && gap <= Math.max(6, (item.height ?? 7) * 1.3)) {
        previous.text += ` ${item.text}`;
        previous.width = item.x + (item.width ?? 0) - previous.x;
      } else cells.push({ ...item });
    }
    return cells;
  });
}

export function isAcademyOfficerSchedule(typeName: string): boolean {
  const name = normalizeScheduleText(typeName);
  return name.includes("OFICIAL DE DIA") || /SUPERIOR.*ACADEMIA/.test(name);
}

/** Nome da função na consulta, conforme o posto; mantém funções desconhecidas. */
export function officerDutyFunction(displayName: string, sourceFunction: string): string {
  const name = normalizeScheduleText(displayName);
  if (/^(MAJ|MAJOR)\b/.test(name)) return "Superior de dia";
  if (/^(CAP|CAPITAO)\b/.test(name) || /^(?:(?:1|2)\s*(?:O\s*)?)?(TEN|TENENTE)\b/.test(name)) {
    // Tenente-coronel não é tenente subalterno.
    if (!/^(TEN|TENENTE)\s*(?:-\s*)?(CEL|CORONEL)\b/.test(name)) return "Oficial de dia";
  }
  return sourceFunction.trim();
}

/** Lê apenas células de serviço da tabela ODA; ignora prescrição e observações. */
export function parseOfficerRosterItems(
  items: OfficerTextItem[],
  pageWidth: number,
  identities: OfficerIdentity[],
): ParsedOfficerDuty[] {
  if (!hasOfficerRosterHeading(items)) return [];
  items = joinCellFragments(items);

  const dates = items
    .filter((item) => item.x < pageWidth * 0.25)
    .map((item) => ({ ...item, date: dateFromItem(item.text) }))
    .filter((item): item is OfficerTextItem & { date: string } => item.date !== null);
  const entries: ParsedOfficerDuty[] = [];
  for (const row of dates) {
    const weekday = new Date(`${row.date}T00:00:00Z`).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    const tolerance = Math.max(10, (row.height ?? 7) * 1.6);
    const names = items.filter(
      (item) =>
        item.x > pageWidth * 0.3 &&
        item.y >= row.y - 1 &&
        item.y < row.y + tolerance &&
        /^(?:(?:1|2)\s*(?:O\s*)?)?(TEN|TENENTE|CAP|CAPITAO|MAJ|MAJOR|CEL|SGT|SUBTEN|ASP)\b/.test(
          normalizeScheduleText(item.text),
        ),
    );
    for (const name of names) {
      const shift = shiftFor(name.x, pageWidth, weekend);
      const functionItem = items.find(
        (item) =>
          item.y < name.y &&
          item.y > row.y - tolerance &&
          shiftFor(item.x, pageWidth, weekend) === shift &&
          /^(ODA|SUPERIOR DE DIA)/.test(normalizeScheduleText(item.text)),
      );
      if (!functionItem) continue;
      const normalizedName = normalizeScheduleText(name.text);
      const matches = identities.filter(
        (identity) => normalizeScheduleText(identity.serviceAlias) === normalizedName,
      );
      const [starts_at, ends_at] = TIMES[shift];
      entries.push({
        sequence: entries.length + 1,
        duty_date: row.date,
        display_name: name.text.trim(),
        duty_function: officerDutyFunction(name.text, functionItem.text),
        shift,
        starts_at,
        ends_at,
        profile_id: matches.length === 1 ? (matches[0]?.profileId ?? null) : null,
        source_line: `${row.text.trim()} · ${name.text.trim()} · ${functionItem.text.trim()}`,
      });
    }
  }
  return entries;
}
