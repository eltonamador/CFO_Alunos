import { cfsdInstant, cfsdLocalInput } from "./cfsd";
import { minutesBetween } from "./workload";

/** Decisão da Coordenação para esta escala; não muda o crédito dos demais serviços ABM. */
export const CFSD_T5_WEEK_ZERO_POLICY = "cfsd_t5_semana_zero_2026_10_12h";
export const CFSD_T5_CLASS = "CFSD 2026.3";
export const CFSD_T5_CREDIT_MINUTES = 720;

export function normalizeCfsdName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

const authorizedFunctions = new Set(["CADETEDEDIAAO1ANO", "APOIOAODIAAO1ANO", "APOIOAOCFSD20263"]);

/** Crédito proposto, separado do intervalo operacional e sem efeito sobre o extrato oficial. */
export function cfsdLeadershipPreviewMinutes(input: {
  policy: string;
  supportedClass: string;
  dutyFunction: string;
  startsAt: string;
  endsAt: string;
}): number | null {
  if (input.policy !== CFSD_T5_WEEK_ZERO_POLICY || input.supportedClass !== CFSD_T5_CLASS)
    return null;
  if (!authorizedFunctions.has(normalizeCfsdName(input.dutyFunction))) return null;
  try {
    const start = cfsdLocalInput(input.startsAt);
    const end = cfsdLocalInput(input.endsAt);
    if (!cfsdInstant(start) || !cfsdInstant(end)) return null;
    if (start.slice(0, 10) < "2026-10-26" || start.slice(0, 10) > "2026-10-30") return null;
    if (end > "2026-10-31T06:00") return null;
    const duration = minutesBetween(input.startsAt, input.endsAt);
    return [720, 1440].includes(duration) ? CFSD_T5_CREDIT_MINUTES : null;
  } catch {
    return null;
  }
}
