import { calendarDay } from "./calendarDay";
import { minutesBetween } from "./workload";

export type BeachCreditRule = {
  effectiveOn: string;
  mobilizationMinutes: number;
  demobilizationMinutes: number;
};

/** Estimates a future full service; it never homologates or changes its interval. */
export function projectedServiceMinutes(input: {
  activityCode: string;
  startsAt: string;
  endsAt: string;
  asOf: string;
  beachRule: BeachCreditRule | null;
  hasException?: boolean;
  instructionBlocks?: { starts_at: string; ends_at: string }[];
}) {
  const minutes = minutesBetween(input.startsAt, input.endsAt);
  const rule = input.beachRule;
  if (input.activityCode !== "guarda_vida" || minutes !== 480 || !rule || input.hasException ||
      Date.parse(input.startsAt) <= Date.parse(input.asOf) ||
      calendarDay(input.startsAt, "America/Belem") < rule.effectiveOn) return minutes;
  const start = Date.parse(input.startsAt) - rule.mobilizationMinutes * 60_000;
  const end = Date.parse(input.endsAt) + rule.demobilizationMinutes * 60_000;
  if (input.instructionBlocks?.some((block) => Date.parse(block.starts_at) < end && Date.parse(block.ends_at) > start))
    return minutes;
  return minutes + rule.mobilizationMinutes + rule.demobilizationMinutes;
}

export function reservedCreditMinutes(row: { plannedMinutes: number; projectedCreditMinutes?: number }) {
  return row.projectedCreditMinutes ?? row.plannedMinutes;
}

export function proposedCreditMinutes(row: { startsAt: string; endsAt: string; projectedCreditMinutes?: number }) {
  return row.projectedCreditMinutes ?? minutesBetween(row.startsAt, row.endsAt);
}
