import {
  OFFICER_SITE_CODES,
  rosterDays,
  type OfficerRosterEntryInput,
  type OfficerSiteCode,
} from "./officerRosterInput";

type Candidate = OfficerRosterEntryInput & { registration: string; source: string };

export type ParsedDopRoster = {
  reference: string;
  periodStart: string;
  periodEnd: string;
  entries: OfficerRosterEntryInput[];
  warnings: string[];
  complete: boolean;
};

const weekdays = "(?:Segunda|Terça|Quarta|Quinta|Sexta)-feira|Sábado|Domingo";
const tableRow = new RegExp(
  `^(\\d{2})/(\\d{2})/?(20\\d{2})\\s+(?:${weekdays})\\s+(.+?)\\s+(\\d{5,8})\\s+(\\d{4,5})[-–](\\d{4})(?:\\s|$)`,
  "i",
);
const rank = /^(?:TEN\s+CEL|CEL|MAJ|CAP|[12][º°o]?\s*TEN|TEN|ASP)\b/i;
const nonOfficerRank = /^(?:SUBTEN|SGT|CB|SD|SOLDADO)\b/i;

function validDate(day: string, month: string, year: string): string | null {
  const iso = `${year}-${month}-${day}`;
  return rosterDays(iso, iso).length ? iso : null;
}

function siteHeading(line: string): OfficerSiteCode | null {
  if (/^ESCALA DE SUPERIOR DE DIA\b/i.test(line)) return "superior";
  const match = line.match(/^([125])\s*[º°o]\s*GBM\b/i);
  return match ? (`gbm${match[1]}` as OfficerSiteCode) : null;
}

/** Lê somente as quatro tabelas de serviço da DOP; cabeçalhos e textos legais são ignorados. */
export function parseDopRosterText(text: string): ParsedDopRoster {
  const referenceMatch = text.match(/\(\s*(\d{3,4})\s*\/\s*(20\d{2})\s*[-–]?\s*DOP\s*\)/i);
  const reference = referenceMatch ? `DOP ${referenceMatch[1]}/${referenceMatch[2]}` : "";
  const candidates: Candidate[] = [];
  const warnings: string[] = [];
  let site: OfficerSiteCode | null = null;
  let inTable = false;
  let hasRows = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/\s+/g, " ");
    const heading = siteHeading(line);
    if (heading) {
      site = heading;
      inTable = false;
      hasRows = false;
      continue;
    }
    if (site && /^DATA\s+DIA\b/i.test(line) && /TELEFONE/i.test(line)) {
      inTable = true;
      hasRows = false;
      continue;
    }
    if (!site || !inTable) continue;
    const match = line.match(tableRow);
    if (!match) {
      if (hasRows) inTable = false;
      continue;
    }
    const date = validDate(match[1]!, match[2]!, match[3]!);
    if (!date) {
      warnings.push(`Data inválida na tabela ${site}: ${line}`);
      continue;
    }
    const name = match[4]!.trim();
    const localPhone = `${match[6]}${match[7]}`;
    candidates.push({
      duty_date: date,
      site_code: site,
      responsible_name: name,
      phone: `5596${localPhone}`,
      is_officer: !nonOfficerRank.test(name),
      registration: match[5]!,
      source: line,
    });
    hasRows = true;
  }

  // Algumas DOPs omitem "TEN" em uma linha, embora matrícula e telefone identifiquem
  // o mesmo oficial em outra data. A correção fica sinalizada na revisão.
  const knownNames = new Map<string, string>();
  for (const row of candidates) {
    if (rank.test(row.responsible_name)) {
      knownNames.set(`${row.registration}:${row.phone}`, row.responsible_name);
    }
  }
  for (const row of candidates) {
    if (rank.test(row.responsible_name) || nonOfficerRank.test(row.responsible_name)) continue;
    const known = knownNames.get(`${row.registration}:${row.phone}`);
    if (known) {
      warnings.push(
        `${row.duty_date}, ${row.site_code}: patente abreviada como “${row.responsible_name}”; conferir “${known}”.`,
      );
      row.responsible_name = known;
    } else {
      warnings.push(
        `${row.duty_date}, ${row.site_code}: conferir a patente de “${row.responsible_name}”.`,
      );
      row.is_officer = false;
    }
  }
  const dates = [...new Set(candidates.map((row) => row.duty_date))].sort();
  const periodStart = dates[0] ?? "";
  const periodEnd = dates.at(-1) ?? "";
  const days = rosterDays(periodStart, periodEnd);
  const keys = new Set<string>();
  for (const row of candidates) {
    const key = `${row.duty_date}:${row.site_code}`;
    if (keys.has(key)) warnings.push(`Linha duplicada em ${row.duty_date}, ${row.site_code}.`);
    keys.add(key);
  }
  const missing = days.flatMap((date) =>
    OFFICER_SITE_CODES.filter((code) => !keys.has(`${date}:${code}`)).map(
      (code) => `${date}, ${code}`,
    ),
  );
  if (missing.length) warnings.push(`Faltam ${missing.length} posições: ${missing.join("; ")}.`);
  if (!reference) warnings.push("Não foi possível identificar a referência da DOP.");
  if (!candidates.length) warnings.push("Nenhuma linha das tabelas de serviço foi identificada.");
  return {
    reference,
    periodStart,
    periodEnd,
    entries: candidates.map(({ registration: _registration, source: _source, ...entry }) => entry),
    warnings,
    complete: Boolean(
      reference &&
      days.length &&
      candidates.length === days.length * 4 &&
      !missing.length &&
      keys.size === candidates.length,
    ),
  };
}
