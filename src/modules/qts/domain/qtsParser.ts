import type { QtsDraftActivity } from "./qts";
import { isQtsLesson } from "./qtsDisplay";

export type QtsSourceToken = {
  text: string;
  page: number;
  x: number;
  y: number;
  width?: number;
};

export type QtsParseResult = {
  periodStart: string;
  periodEnd: string;
  qtsNumber: string | null;
  rows: QtsDraftActivity[];
};

export type QtsConfirmedPeriod = { start: string; end: string; reason: string };

type TimedRow = {
  page: number;
  y: number;
  globalY: number;
  startsAt: string;
  endsAt: string;
  activity: string;
  instructor: string | null;
  workload: string | null;
  uniform: string | null;
  location: string | null;
  sourceLine: string;
};

const TIME = /\b([01]?\d|2[0-3])h[-:]?([0-5]\d)\b/gi;
const HAS_TIME = /\b([01]?\d|2[0-3])h[-:]?([0-5]\d)\b/i;
const DATE = /\b(\d{2})\/(\d{2})\/?(\d{4}|\d{2})\b/;

function isoDate(day: string, month: string, year: string) {
  const fullYear = year.length === 2 ? `20${year}` : year;
  return `${fullYear}-${month}-${day}`;
}

function clean(value: string) {
  const normalized = value
    .replace(/[‐‑‒–—]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/\s*\/\s*/g, "/")
    .trim();
  return /^[-—\s]*$/.test(normalized) ? "" : normalized;
}

function cleanAuxiliary(value: string) {
  return clean(value.replace(/\b(?:INTERVALO|ALMO[ÇC]O|FORMATURA|DESCANSO)\b/gi, " "));
}

function cleanLocation(value: string) {
  return clean(value.replace(/\bem\s+\d{2}\/\d{2}\/\d{2,4}\b/gi, " "));
}

function minutes(value: string) {
  const [hour = 0, minute = 0] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function normalizeTime(value: string) {
  return value.replace(/^(\d):/, "0$1:");
}

function columnText(tokens: QtsSourceToken[], from: number, to: number) {
  return clean(
    textLines(
      tokens.filter(
        (token) =>
          token.x >= from &&
          token.x < to &&
          !/autenticidade do documento|sigdoc\.ap\.gov\.br|c[óo]d\.?(?:\s+verificador|\s+crc)|marcio fonseca da costa/i.test(
            token.text,
          ),
      ),
    )
      .map((line) => line.text)
      .join(" "),
  );
}

// O PDF pode dividir uma palavra, data ou horário em vários itens contíguos.
function textLines(tokens: QtsSourceToken[]) {
  const groups: QtsSourceToken[][] = [];
  for (const token of [...tokens].sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x)) {
    const last = groups.at(-1);
    if (!last || last[0]!.page !== token.page || Math.abs(last[0]!.y - token.y) > 0.003)
      groups.push([token]);
    else last.push(token);
  }
  return groups.map((group) => {
    const sorted = group.sort((a, b) => a.x - b.x);
    const text = sorted
      .map((token, index) => {
        const previous = sorted[index - 1];
        const contiguous =
          previous?.width !== undefined && token.x - previous.x - previous.width < 0.001;
        return `${index && !contiguous ? " " : ""}${token.text}`;
      })
      .join("");
    return { text: clean(text), page: group[0]!.page, y: group[0]!.y, tokens: group };
  });
}

function closeGroup<T extends { y: number }>(groups: T[][], token: T, distance: number) {
  const group = groups.at(-1);
  if (!group || Math.abs(group[0]!.y - token.y) > distance) groups.push([token]);
  else group.push(token);
}

// Aceita "PERÍODO DE 21 A 27/09/2026", "PERÍODO DE 28/09 A 04/10/2026" e datas completas.
function periodFromText(text: string) {
  const match = clean(text).match(
    /PER[ÍI]ODO\s+DE\s+(\d{1,2})(?:\/(\d{1,2})(?:\/(\d{2,4}))?)?\s+(?:A|AT[ÉE])\s+(\d{1,2})\/(\d{1,2})\/(\d{2,4})/i,
  );
  if (!match) throw new Error("Não encontrei o período de vigência no PDF do QTS.");
  const [, firstDay, firstMonth, firstYear, lastDay, lastMonth, lastYear] = match;
  const end = isoDate(lastDay!.padStart(2, "0"), lastMonth!.padStart(2, "0"), lastYear!);
  const endMonth = Number(lastMonth);
  // Sem mês inicial, dia maior que o final indica o mês anterior ("28 A 04/10").
  const startMonth = firstMonth
    ? Number(firstMonth)
    : Number(firstDay) > Number(lastDay)
      ? endMonth - 1 || 12
      : endMonth;
  const startYear = firstYear ?? String(Number(end.slice(0, 4)) - (startMonth > endMonth ? 1 : 0));
  const period = {
    start: isoDate(firstDay!.padStart(2, "0"), String(startMonth).padStart(2, "0"), startYear),
    end,
  };
  validatePeriod(period);
  return period;
}

function validatePeriod(period: { start: string; end: string }) {
  for (const value of [period.start, period.end]) {
    const date = new Date(`${value}T12:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    )
      throw new Error("A vigência do QTS contém uma data inválida. Confira o PDF original.");
  }
  if (period.end < period.start) throw new Error("A vigência do QTS termina antes de começar.");
}

function rowsFromTokens(tokens: QtsSourceToken[]) {
  const pages = [...new Set(tokens.map((token) => token.page))].sort((a, b) => a - b);
  const rows: TimedRow[] = [];
  for (const page of pages) {
    const pageTokens = tokens.filter((token) => token.page === page);
    const timeTokens = pageTokens
      .filter((token) => token.x >= 0.369 && token.x < 0.48)
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const groups: QtsSourceToken[][] = [];
    for (const token of timeTokens) closeGroup(groups, token, 0.006);
    const bands = groups
      .filter((group) => HAS_TIME.test(columnText(group, 0.369, 0.48)))
      .map((group) => ({ y: group.reduce((sum, item) => sum + item.y, 0) / group.length, group }))
      .sort((a, b) => a.y - b.y);
    const assessmentLines = textLines(
      pageTokens.filter((token) => token.x >= 0.139 && token.x < 0.369),
    )
      .filter((line) => /^\((?:PROVA|AVALIA[ÇC][ÃA]O)/i.test(line.text))
      .map((line) => ({ ...line, band: bands.findLastIndex((band) => band.y <= line.y) }));
    for (const [index, band] of bands.entries()) {
      const previous = bands[index - 1];
      const next = bands[index + 1];
      // Nas primeiras e últimas linhas a página ainda contém cabeçalho e
      // rodapé. Limitamos a faixa a uma altura de célula para não misturá-los
      // à atividade válida.
      const start = previous ? (previous.y + band.y) / 2 : band.y - 0.009;
      const end = next ? (next.y + band.y) / 2 : band.y + 0.009;
      const area = pageTokens.filter((token) => token.y >= start && token.y < end);
      const timeText = columnText(band.group, 0.369, 0.48);
      const clock = [...timeText.matchAll(TIME)].map((match) =>
        normalizeTime(`${match[1]}:${match[2]}`),
      );
      TIME.lastIndex = 0;
      if (clock.length < 2) continue;
      const assessmentTokens = new Set(assessmentLines.flatMap((line) => line.tokens));
      const activityArea = area.filter((token) => !assessmentTokens.has(token));
      activityArea.push(
        ...assessmentLines
          .filter((line) => line.band === index && line.y - band.y < 0.03)
          .flatMap((line) => line.tokens),
      );
      const activity = columnText(activityArea, 0.139, 0.369);
      if (!activity || /^HOR[ÁA]RIO$/i.test(activity)) continue;
      const workload = columnText(area, 0.48, 0.54) || null;
      const instructor = cleanAuxiliary(columnText(area, 0.54, 0.68)) || null;
      const uniform = columnText(area, 0.68, 0.8) || null;
      const location = cleanLocation(columnText(area, 0.8, 0.99)) || null;
      rows.push({
        page,
        y: band.y,
        globalY: page + band.y,
        startsAt: clock[0]!,
        endsAt: clock[1]!,
        activity,
        instructor,
        workload,
        uniform,
        location,
        sourceLine: clean(
          [activity, `${clock[0]}-${clock[1]}`, workload, instructor, uniform, location]
            .filter(Boolean)
            .join(" | "),
        ),
      });
    }
  }
  return rows.sort((a, b) => a.page - b.page || a.y - b.y);
}

function documentDates(tokens: QtsSourceToken[]) {
  return textLines(tokens.filter((token) => token.x < 0.139)).flatMap((line) => {
    const match = line.text.match(DATE);
    return match
      ? [{ value: isoDate(match[1]!, match[2]!, match[3]!), globalY: line.page + line.y }]
      : [];
  });
}

function activityIsBreak(activity: string) {
  return /^(INTERVALO|ALMO[ÇC]O|DESCANSO|DESLOCAMENTO)/i.test(activity);
}

/**
 * Lê o layout tabular nativo dos QTS do CFO. A data impressa fica no centro
 * do bloco diário; por isso ela é associada ao grupo cronológico mais próximo.
 */
export function parseQtsTokens(
  tokens: QtsSourceToken[],
  confirmedPeriod?: QtsConfirmedPeriod,
): QtsParseResult {
  if (!tokens.length) throw new Error("O PDF não contém texto legível para montar o QTS.");
  const allText = textLines(tokens)
    .map((line) => line.text)
    .join(" ");
  const period = confirmedPeriod ?? periodFromText(allText);
  validatePeriod(period);
  if (
    confirmedPeriod &&
    (confirmedPeriod.reason.trim().length < 10 || confirmedPeriod.reason.trim().length > 500)
  )
    throw new Error(
      "Informe o motivo da vigência confirmada pela Coordenação (10 a 500 caracteres).",
    );
  const periodSource = confirmedPeriod
    ? ` | Vigência confirmada pela Coordenação: ${period.start} a ${period.end}. Motivo: ${confirmedPeriod.reason.trim()}. PDF original preservado.`
    : "";
  const qtsNumber = allText.match(/QTS\s*N[ºO°]?\s*(\d+)/i)?.[1] ?? null;
  const timedRows = rowsFromTokens(tokens);
  if (!timedRows.length)
    throw new Error(
      "Não encontrei horários no QTS. Confira se o PDF é a versão original, não uma foto.",
    );

  const groups: TimedRow[][] = [];
  for (const row of timedRows) {
    const current = groups.at(-1);
    const previous = current?.at(-1);
    if (!current || (previous && minutes(row.startsAt) < minutes(previous.startsAt)))
      groups.push([row]);
    else current.push(row);
  }
  const printedDates = documentDates(tokens);
  const fallbackDates = groups.map((_, index) => {
    const date = new Date(`${period.start}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
  const rows: QtsDraftActivity[] = [];
  for (const [groupIndex, group] of groups.entries()) {
    const closestPrinted = printedDates
      .filter(
        (printed) =>
          printed.globalY >= group[0]!.globalY - 0.01 &&
          printed.globalY <= group.at(-1)!.globalY + 0.03,
      )
      .map((printed) => ({
        ...printed,
        distance: Math.min(...group.map((row) => Math.abs(row.globalY - printed.globalY))),
      }))
      .sort((a, b) => a.distance - b.distance)[0];
    const date = closestPrinted?.value ?? fallbackDates[groupIndex]!;
    if (date < period.start || date > period.end)
      throw new Error("Uma data extraída está fora da vigência do QTS. Confira o PDF original.");
    for (const row of group) {
      if (!isQtsLesson({ activity: row.activity, isBreak: activityIsBreak(row.activity) }))
        continue;
      rows.push({
        id: `draft-${rows.length + 1}`,
        date,
        sequence: rows.length + 1,
        startsAt: row.startsAt,
        endsAt: row.endsAt,
        activity: row.activity,
        instructor: row.instructor,
        workload: row.workload,
        uniform: null,
        location: row.location,
        isBreak: activityIsBreak(row.activity),
        sourceLine: row.sourceLine + periodSource,
      });
    }
  }
  return { periodStart: period.start, periodEnd: period.end, qtsNumber, rows };
}
