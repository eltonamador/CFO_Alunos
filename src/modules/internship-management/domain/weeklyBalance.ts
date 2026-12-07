import { proposedCreditMinutes, reservedCreditMinutes } from "./planningCredit";
import { rotationRestAvailability, type RotationCandidate } from "./rotation";
import { MINIMUM_SERVICE_REST_HOURS, type ModalityService } from "./transitionRest";
import type { WeeklyContext, WeeklySlot } from "./weeklyPlanning";

export const slotActivityCode = (slot: WeeklySlot) =>
  slot.templateCode === "GUARDA-VIDA"
    ? "guarda_vida"
    : slot.templateCode.includes("USB")
      ? "usb"
      : "ar";

type Selections = Record<string, string>;
export type BalanceSummary = {
  initialRangeMinutes: number;
  resultingRangeMinutes: number;
  changedSlots: number;
  iterations: number;
};
type Part = { hours: number; conflicts: number; beach: number; ar: number };

/** Bounded, reproducible neighbourhood search. Temporary conflicting combinations may
 * be explored, but only a complete combination validated by the shared hard rules is
 * retained. No names, dates or target hour spread are embedded in the search.
 * Fixed choices (even empty ones) and all registered services are immutable.
 */
export function balanceWeeklySelections(
  context: WeeklyContext,
  slots: WeeklySlot[],
  initial: Selections,
  fixed: Selections,
  rank: (slot: WeeklySlot, choices: Selections) => RotationCandidate[],
  maxIterations = 120_000,
): { selections: Selections; summary: BalanceSummary } {
  maxIterations = Number.isFinite(maxIterations)
    ? Math.min(120_000, Math.max(0, Math.trunc(maxIterations)))
    : 120_000;
  const cadets = context.cadets;
  const ids = new Map(cadets.map((c, i) => [c.id, i]));
  const services = slots.map((slot) => ({ ...slot, activityCode: slotActivityCode(slot) }));
  const durations = services.map(
    (s) => proposedCreditMinutes(s) / 60,
  );
  const baseHours = cadets.map((c) =>
    context.assignments
      .filter((a) => a.studentId === c.id)
      .reduce((sum, a) => sum + (a.approvedMinutes ?? (a.active ? reservedCreditMinutes(a) : 0)) / 60, 0) +
      (context.curricularCredits ?? []).filter((credit) => credit.studentId === c.id)
        .reduce((sum, credit) => sum + (credit.approvedMinutes + credit.reservedMinutes) / 60, 0),
  );
  const original = slots.map((s) => ids.get(initial[s.id]!) ?? -1);
  const loads = (selection: number[]) => {
    const result = [...baseHours];
    selection.forEach((c, s) => {
      if (c >= 0) result[c]! += durations[s]!;
    });
    return result;
  };
  const range = (hours: number[]) => (hours.length ? Math.max(...hours) - Math.min(...hours) : 0);
  const originalRange = range(loads(original));
  const summary: BalanceSummary = {
    initialRangeMinutes: Math.round(originalRange * 60),
    resultingRangeMinutes: Math.round(originalRange * 60),
    changedSlots: 0,
    iterations: 0,
  };
  const movable = slots.flatMap((s, i) => (Object.hasOwn(fixed, s.id) ? [] : [i]));
  // Fill/search handles incomplete plans first. Never silently fill an explicit empty choice.
  if (original.some((id) => id < 0) || movable.length < 2 || maxIterations <= 0)
    return { selections: initial, summary };
  const domains = slots.map((slot) =>
    rank(slot, fixed)
      .filter((c) => !c.reasons.length)
      .map((c) => ids.get(c.id)!),
  );
  // An invalid fixed choice must remain visible for correction, not be hidden by optimisation.
  if (slots.some((s, i) => Object.hasOwn(fixed, s.id) && !domains[i]!.includes(original[i]!)))
    return { selections: initial, summary };
  const allowed = domains.map((domain) => new Set(domain));
  const conflicts = services.map((a) =>
    services.map((b) => {
      const gap = Math.max(
        Date.parse(a.startsAt) - Date.parse(b.endsAt),
        Date.parse(b.startsAt) - Date.parse(a.endsAt),
      );
      return gap < MINIMUM_SERVICE_REST_HOURS * 3_600_000;
    }),
  );
  const priorities = services.map((s) =>
    cadets.map(
      (c) =>
        !!context.coverageAsOf &&
        Date.parse(s.startsAt) >= Date.parse(context.coverageAsOf) &&
        ["ar", "guarda_vida"].includes(s.activityCode) &&
        !!context.coverageNeeds?.some(
          (need) => need.studentId === c.id && need.activityCode === s.activityCode,
        ) &&
        !context.assignments.some(
          (a) =>
            a.studentId === c.id &&
            a.active &&
            a.activityCode === s.activityCode &&
            Date.parse(a.endsAt) > Date.parse(context.coverageAsOf!),
        ),
    ),
  );
  const baseServices: ModalityService[][] = cadets.map((c) => [
    ...context.commitments.filter((a) => a.studentId === c.id),
    ...(context.duties ?? [])
      .filter((d) => d.studentId === c.id && d.startsAt && d.endsAt)
      .map((d) => ({ startsAt: d.startsAt!, endsAt: d.endsAt! })),
  ]);
  const history = cadets.map((c) =>
    context.assignments.filter(
      (a) =>
        a.studentId === c.id &&
        ((a.active && a.approvedMinutes === null) || (a.approvedMinutes ?? 0) > 0),
    ),
  );
  const valid = (selection: number[]) =>
    services.every((s, i) => {
      const id = selection[i]!;
      const otherDrafts = services.filter((_, j) => j !== i && selection[j] === id);
      return (
        allowed[i]!.has(id) &&
        !rotationRestAvailability([...baseServices[id]!, ...otherDrafts], s, [
          ...history[id]!,
          ...otherDrafts,
        ]).reasons.length
      );
    });
  if (!valid(original)) return { selections: initial, summary };
  const mean = loads(original).reduce((a, b) => a + b, 0) / cadets.length;
  const part = (selection: number[], c: number): Part => {
    let hours = baseHours[c]!,
      clashes = 0,
      beach = 0,
      ar = 0;
    const mine: number[] = [];
    selection.forEach((id, i) => {
      if (id !== c) return;
      hours += durations[i]!;
      if (priorities[i]![c]) {
        if (services[i]!.activityCode === "ar") ar = 1;
        else beach = 1;
      }
      for (const j of mine) if (conflicts[i]![j]) clashes++;
      mine.push(i);
    });
    return { hours, conflicts: clashes, beach, ar };
  };
  const total = (parts: Part[], key: "conflicts" | "beach" | "ar") =>
    parts.reduce((n, p) => n + p[key], 0);
  const originalParts = cadets.map((_, c) => part(original, c));
  const minimumBeach = total(originalParts, "beach"),
    minimumAr = total(originalParts, "ar");
  const evaluate = (parts: Part[]) => {
    const spread = range(parts.map((p) => p.hours));
    const variance = parts.reduce((sum, p) => sum + (p.hours - mean) ** 2, 0);
    const beach = total(parts, "beach"),
      ar = total(parts, "ar");
    const clashes = total(parts, "conflicts");
    // Energy only guides exploration; accepting a result uses the strict checks below.
    const cost =
      clashes * 10_000 +
      (minimumBeach - beach + minimumAr - ar) * 10_000 +
      spread ** 2 +
      variance / 100;
    return { cost, spread, variance, beach, ar, clashes };
  };
  let best = [...original],
    bestState = evaluate(originalParts);
  // Fixed seed and operation budget yield the same result for the same ordered context.
  let seed = 42;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4_294_967_296;
  };
  const cycle = 30_000;
  for (let offset = 0; offset < maxIterations; offset += cycle) {
    const current = [...best];
    const parts = cadets.map((_, c) => part(current, c));
    let state = evaluate(parts);
    for (let iteration = 0; iteration < Math.min(cycle, maxIterations - offset); iteration++) {
      summary.iterations++;
      const i = movable[Math.floor(random() * movable.length)]!;
      const previous = current[i]!;
      let j = -1,
        target: number;
      if (random() < 0.6) {
        j = movable[Math.floor(random() * movable.length)]!;
        target = current[j]!;
        if (
          i === j ||
          previous === target ||
          !allowed[i]!.has(target) ||
          !allowed[j]!.has(previous)
        )
          continue;
      } else {
        const domain = domains[i]!;
        target = domain[Math.floor(random() * domain.length)]!;
        if (previous === target) continue;
      }
      current[i] = target;
      if (j >= 0) current[j] = previous;
      const beforeA = parts[previous]!,
        beforeB = parts[target]!;
      parts[previous] = part(current, previous);
      parts[target] = part(current, target);
      const candidate = evaluate(parts);
      const temperature = 3_000 * Math.pow(0.0001, iteration / cycle);
      if (
        candidate.cost <= state.cost ||
        random() < Math.exp((state.cost - candidate.cost) / temperature)
      ) {
        state = candidate;
        const coverageKept = state.beach >= bestState.beach && state.ar >= bestState.ar;
        const improves =
          state.spread < bestState.spread ||
          (state.spread === bestState.spread && state.variance < bestState.variance - 0.000001);
        if (!state.clashes && coverageKept && improves && valid(current)) {
          best = [...current];
          bestState = state;
        }
      } else {
        current[i] = previous;
        if (j >= 0) current[j] = target;
        parts[previous] = beforeA;
        parts[target] = beforeB;
      }
    }
  }
  // Equivalent posts can be permuted during exploration. Restore initial locations
  // where possible without changing anyone's hours, modality, dates or eligibility.
  for (const i of movable) {
    if (best[i] === original[i]) continue;
    const j = movable.find(
      (other) =>
        best[other] === original[i] &&
        services[other]!.startsAt === services[i]!.startsAt &&
        services[other]!.endsAt === services[i]!.endsAt &&
        services[other]!.activityCode === services[i]!.activityCode &&
        durations[other] === durations[i] &&
        allowed[i]!.has(best[other]!) &&
        allowed[other]!.has(best[i]!),
    );
    if (j !== undefined) [best[i], best[j]] = [best[j]!, best[i]!];
  }
  summary.changedSlots = best.filter((id, i) => id !== original[i]).length;
  summary.resultingRangeMinutes = Math.round(bestState.spread * 60);
  return {
    selections: Object.fromEntries(slots.map((s, i) => [s.id, cadets[best[i]!]!.id])),
    summary,
  };
}
