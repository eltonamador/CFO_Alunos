import { addDays } from "./rotation";
import type { WeeklyContext } from "./weeklyPlanning";

export type PlanningDateRange = { startsOn: string; endsOn: string };

export function planningRangeError(weekStart: string, range: PlanningDateRange): string | null {
  const validDate = (day: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(`${day}T12:00:00Z`)) &&
    new Date(`${day}T12:00:00Z`).toISOString().slice(0, 10) === day;
  if (![weekStart, range.startsOn, range.endsOn].every(validDate))
    return "Informe as datas de início e fim do intervalo.";
  if (range.endsOn < range.startsOn)
    return "A data final deve ser igual ou posterior à data inicial.";
  if (
    new Date(`${weekStart}T12:00:00Z`).getUTCDay() !== 1 ||
    range.startsOn < weekStart ||
    range.endsOn > addDays(weekStart, 6)
  )
    return "Escolha início e fim na mesma semana, de segunda-feira a domingo.";
  return null;
}

export function isInPlanningRange(day: string, range: PlanningDateRange) {
  return day >= range.startsOn && day <= range.endsOn;
}

/** Recorta apenas as novas vagas. Mantém todo o histórico para folgas e equilíbrio. */
export function restrictPlanningRange(
  context: WeeklyContext,
  range: PlanningDateRange,
): WeeklyContext {
  return {
    ...context,
    slots: context.slots.filter((slot) => isInPlanningRange(slot.date, range)),
    ...(context.recordedLifeguardDays && {
      recordedLifeguardDays: context.recordedLifeguardDays.filter((day) =>
        isInPlanningRange(day.date, range),
      ),
    }),
  };
}
