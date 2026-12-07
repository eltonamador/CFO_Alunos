import { calendarDay, type RotationCandidate } from "./rotation";

export type PermanenceFunction = "day" | "support";
export type PermanenceRotationDuty = {
  studentId: string;
  date: string;
  startsAt: string | null;
  role: string;
  status?: string;
};
export type PermanenceMonthCount = { day: number; support: number; total: number };
export type MonthlyPermanenceCandidate = RotationCandidate & {
  monthCount: PermanenceMonthCount;
  functionCount: number;
  previousFunctionCount: number;
};
export const permanenceFunctionLabel = (role: PermanenceFunction) =>
  role === "day" ? "Dia ao 1º Ano" : "Apoio";

function functionOf(role: string): PermanenceFunction | null {
  if (role === "Dia ao 1º Ano" || role === "Aluno de Dia") return "day";
  return /^Apoio(?: \d+)?$/.test(role) ? "support" : null;
}

/** Count a service by its local start date. Contiguous historical halves count once.
 * Reservations anywhere in the month participate, including later published dates.
 */
export function permanenceMonthCounts(
  duties: PermanenceRotationDuty[],
  month: string,
  timezone = "America/Belem",
): Map<string, PermanenceMonthCount> {
  const counts = new Map<string, PermanenceMonthCount>();
  const seen = new Set<string>();
  for (const duty of duties) {
    if (duty.status && !["prevista", "confirmada"].includes(duty.status)) continue;
    const role = functionOf(duty.role);
    if (!role) continue;
    const day = duty.startsAt ? calendarDay(duty.startsAt, timezone) : duty.date;
    if (day.slice(0, 7) !== month) continue;
    const key = `${duty.studentId}:${day}:${role}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const count = counts.get(duty.studentId) ?? { day: 0, support: 0, total: 0 };
    count[role]++;
    count.total++;
    counts.set(duty.studentId, count);
  }
  return counts;
}

/** Hard eligibility always wins. Monthly rotation precedes curricular tie breaks;
 * within the same rotation, lower homologated + reserved stage hours come first.
 * ABM service remains separate from curricular credit.
 */
export function rankPermanenceMonthCandidates(input: {
  candidates: RotationCandidate[];
  duties: PermanenceRotationDuty[];
  startsAt: string;
  role: PermanenceFunction;
  excludedStudentIds?: string[];
  timezone?: string;
}): MonthlyPermanenceCandidate[] {
  const month = calendarDay(input.startsAt, input.timezone ?? "America/Belem").slice(0, 7);
  const previousMonth = new Date(Date.parse(`${month}-01T12:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 7);
  const counts = permanenceMonthCounts(input.duties, month, input.timezone);
  const previousCounts = permanenceMonthCounts(input.duties, previousMonth, input.timezone);
  const originalOrder = new Map(input.candidates.map((c, i) => [c.id, i]));
  const excluded = new Set(input.excludedStudentIds);
  return input.candidates
    .map((c) => {
      const monthCount = counts.get(c.id) ?? { day: 0, support: 0, total: 0 };
      return {
        ...c,
        reasons: excluded.has(c.id) ? [...c.reasons, "Já escolhido neste serviço"] : [...c.reasons],
        monthCount: { ...monthCount },
        functionCount: monthCount[input.role],
        previousFunctionCount: previousCounts.get(c.id)?.[input.role] ?? 0,
      };
    })
    .sort(
      (a, b) =>
        Number(a.reasons.length > 0) - Number(b.reasons.length > 0) ||
        a.functionCount - b.functionCount ||
        a.previousFunctionCount - b.previousFunctionCount ||
        a.monthCount.total - b.monthCount.total ||
        a.committedMinutes - b.committedMinutes ||
        originalOrder.get(a.id)! - originalOrder.get(b.id)!,
    );
}

/** An exception explains repetition; it never removes a hard rest/conflict block.
 * Manual choices remain possible, with an explicit departure from the monthly queue.
 */
export function permanenceRotationNotice(
  candidate: MonthlyPermanenceCandidate | undefined,
  candidates: MonthlyPermanenceCandidate[],
  role: PermanenceFunction,
  startsAt: string,
): string | null {
  if (!candidate || candidate.reasons.length || !candidate.functionCount) return null;
  const label = permanenceFunctionLabel(role);
  const name = candidate.war_name ?? "Cadete";
  const availableWithoutRole = candidates.some((c) => !c.reasons.length && !c.functionCount);
  if (availableWithoutRole)
    return `${name}: repetição de ${label} no mês por escolha manual; há cadetes elegíveis que ainda não passaram pela função.`;
  const waiting = candidates.filter((c) => !c.functionCount);
  if (waiting.length) {
    const reasons = [...new Set(waiting.flatMap((c) => c.reasons))].join("; ");
    return `${name}: exceção de ${label} no mês. Os cadetes que ainda não passaram pela função estão indisponíveis: ${reasons}.`;
  }
  const month = calendarDay(startsAt, "America/Belem").slice(0, 7);
  const [year, number] = month.split("-").map(Number);
  const days = new Date(Date.UTC(year!, number!, 0)).getUTCDate();
  return `${name}: novo ciclo de ${label}; todos os cadetes já passaram pela função neste mês.${days === 31 ? " Em meses de 31 dias, a cobertura diária exige uma participação adicional por função." : ""}`;
}
