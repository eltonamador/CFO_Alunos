import type { ServiceInterval } from "./rotationFairness";

export type ModalityService = ServiceInterval & { activityCode?: string | null };

export const MINIMUM_SERVICE_REST_HOURS = 24;

/** Elapsed time after the end, in both directions. ABM is unchanged. */
export function isBeachGbmTransition(a?: string | null, b?: string | null): boolean {
  const gbm = (code?: string | null) => code === "usb" || code === "ar";
  return (a === "guarda_vida" && gbm(b)) || (b === "guarda_vida" && gbm(a));
}

export function beachGbmRestReasons(
  history: ModalityService[],
  proposed: ModalityService,
): string[] {
  const reasons = new Set<string>();
  const start = Date.parse(proposed.startsAt);
  const end = Date.parse(proposed.endsAt);
  const minimum = MINIMUM_SERVICE_REST_HOURS * 60 * 60 * 1000;
  for (const row of history) {
    if (!isBeachGbmTransition(row.activityCode, proposed.activityCode)) continue;
    const from = Date.parse(row.startsAt);
    const to = Date.parse(row.endsAt);
    if (from < end && to > start) reasons.add("Serviço no mesmo horário");
    else if (to <= start && start - to < minimum)
      reasons.add("Descanso anterior inferior a 24 horas");
    else if (from >= end && from - end < minimum)
      reasons.add("Descanso posterior inferior a 24 horas");
  }
  return [...reasons];
}
