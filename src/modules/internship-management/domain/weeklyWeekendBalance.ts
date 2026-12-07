import { proposedCreditMinutes } from "./planningCredit";
import { rotationRestAvailability, type RotationCandidate } from "./rotation";
import { summarizeServiceHistory } from "./rotationFairness";
import type { WeeklyContext, WeeklySlot } from "./weeklyPlanning";

type Selections = Record<string, string>;
export type WeekendBalanceSummary = {
  repeatedBefore: number;
  repeatedAfter: number;
  longestBefore: number;
  longestAfter: number;
  longestCountBefore: number;
  longestCountAfter: number;
  changedSlots: number;
};

/** Refine only unpersisted suggestions. Equal-duration swaps preserve every
 * cadet's curricular hours, including the spread obtained by the hours planner.
 * Long consecutive runs take priority over shorter runs; no fixed streak limit
 * or relaxation of rest/coverage is introduced.
 */
export function improveWeekendRotation(
  context: WeeklyContext,
  slots: WeeklySlot[],
  initial: Selections,
  fixed: Selections,
  rank: (slot: WeeklySlot, choices: Selections) => RotationCandidate[],
  maxIterations = 120_000,
): { selections: Selections; summary?: WeekendBalanceSummary } {
  const budget = Number.isFinite(maxIterations)
    ? Math.min(120_000, Math.max(0, Math.trunc(maxIterations)))
    : 120_000;
  const cadets = context.cadets;
  const ids = new Map(cadets.map((c, i) => [c.id, i]));
  const original = slots.map((s) => ids.get(initial[s.id]!) ?? -1);
  const movable = slots.flatMap((s, i) => (Object.hasOwn(fixed, s.id) ? [] : [i]));
  const services = slots.map((s) => ({
    ...s,
    activityCode:
      s.templateCode === "GUARDA-VIDA"
        ? "guarda_vida"
        : s.templateCode.includes("USB")
          ? "usb"
          : "ar",
  }));
  const durations = services.map((s) => proposedCreditMinutes(s));
  const weekendDates = services.map(
    (s) => summarizeServiceHistory([s], context.timezone).weekendStarts,
  );
  const affectedWeekends = [...new Set(weekendDates.flat())];
  if (!budget || original.some((c) => c < 0) || movable.length < 2 || !affectedWeekends.length)
    return { selections: initial };
  const base = cadets.map((c) => [
    ...context.commitments.filter((s) => s.studentId === c.id),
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
  const baseWeekends = base.map(
    (s, c) => summarizeServiceHistory([...s, ...history[c]!], context.timezone).weekendStarts,
  );
  const allowed = slots.map(
    (s) =>
      new Set(
        rank(s, fixed)
          .filter((c) => !c.reasons.length)
          .map((c) => ids.get(c.id)!),
      ),
  );
  const conflicts = services.map((a) =>
    services.map(
      (b) =>
        Math.max(
          Date.parse(a.startsAt) - Date.parse(b.endsAt),
          Date.parse(b.startsAt) - Date.parse(a.endsAt),
        ) < 86_400_000,
    ),
  );
  const required = (context.coverageNeeds ?? []).filter((need) =>
    services.some(
      (s, i) => cadets[original[i]!]!.id === need.studentId && s.activityCode === need.activityCode,
    ),
  );
  const addDays = (day: string, n: number) =>
    new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  const streaksFor = (weekends: Set<string>) =>
    affectedWeekends
      .filter((w) => weekends.has(w))
      .map((w) => {
        let streak = 1;
        for (let d = addDays(w, -7); weekends.has(d); d = addDays(d, -7)) streak++;
        for (let d = addDays(w, 7); weekends.has(d); d = addDays(d, 7)) streak++;
        return streak;
      });
  const streakCache = cadets.map(() => new Map<string, number[]>());
  const part = (selection: number[], c: number) => {
    const mine = selection.flatMap((id, i) => (id === c ? [i] : []));
    const addedWeekends = new Set(mine.flatMap((i) => weekendDates[i]!));
    const key = affectedWeekends.map((w) => Number(addedWeekends.has(w))).join("");
    let streaks = streakCache[c]!.get(key);
    if (!streaks) {
      streaks = streaksFor(new Set([...baseWeekends[c]!, ...addedWeekends]));
      streakCache[c]!.set(key, streaks);
    }
    let clashes = 0;
    mine.forEach((i, index) =>
      mine.slice(0, index).forEach((j) => {
        if (conflicts[i]![j]) clashes++;
      }),
    );
    return {
      streaks,
      clashes,
      missing: required.filter(
        (r) =>
          r.studentId === cadets[c]!.id &&
          !mine.some((i) => services[i]!.activityCode === r.activityCode),
      ).length,
      changed: mine.filter((i) => original[i] !== c).length,
    };
  };
  type Part = ReturnType<typeof part>;
  const maxLevel = Math.max(
    2,
    ...baseWeekends.flatMap((w) => streaksFor(new Set([...w, ...affectedWeekends]))),
  );
  const radix = cadets.length * affectedWeekends.length + 1;
  const metric = (parts: Part[]) => {
    const streaks = parts.flatMap((p) => p.streaks);
    const longest = Math.max(0, ...streaks);
    return {
      levels: Array.from(
        { length: maxLevel - 1 },
        (_, i) => streaks.filter((s) => s >= maxLevel - i).length,
      ),
      repeated: streaks.filter((s) => s >= 2).length,
      longest,
      longestCount: parts.filter((p) => p.streaks.includes(longest)).length,
      changed: parts.reduce((n, p) => n + p.changed, 0),
    };
  };
  const cost = (parts: Part[]) => {
    const m = metric(parts);
    return (
      parts.reduce((n, p) => n + (p.clashes + p.missing) * 1_000_000, 0) +
      m.levels.reduce((n, v, i) => n + (v * 1000) / radix ** i, 0) +
      m.changed * 0.000001
    );
  };
  const better = (a: ReturnType<typeof metric>, b: ReturnType<typeof metric>) => {
    // Never obtain shorter runs by increasing the number of repeated weekends.
    if (a.repeated > b.repeated) return false;
    for (let i = 0; i < a.levels.length; i++)
      if (a.levels[i] !== b.levels[i]) return a.levels[i]! < b.levels[i]!;
    return a.changed < b.changed;
  };
  const valid = (selection: number[]) =>
    services.every((s, i) => {
      const c = selection[i]!;
      const drafts = services.filter((_, j) => j !== i && selection[j] === c);
      return (
        allowed[i]!.has(c) &&
        !rotationRestAvailability([...base[c]!, ...drafts], s, [...history[c]!, ...drafts]).reasons
          .length
      );
    });
  if (!valid(original)) return { selections: initial };
  const originalMetric = metric(cadets.map((_, c) => part(original, c)));
  if (!originalMetric.repeated) return { selections: initial };
  let best = [...original],
    bestMetric = originalMetric,
    seed = 42;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4_294_967_296;
  };
  const cycle = 30_000;
  for (let offset = 0; offset < budget; offset += cycle) {
    const current = [...best],
      parts = cadets.map((_, c) => part(current, c));
    let energy = cost(parts);
    for (let k = 0; k < Math.min(cycle, budget - offset); k++) {
      const i = movable[Math.floor(random() * movable.length)]!,
        j = movable[Math.floor(random() * movable.length)]!;
      const a = current[i]!,
        b = current[j]!;
      if (
        i === j ||
        a === b ||
        durations[i] !== durations[j] ||
        !allowed[i]!.has(b) ||
        !allowed[j]!.has(a)
      )
        continue;
      current[i] = b;
      current[j] = a;
      const pa = parts[a]!,
        pb = parts[b]!;
      parts[a] = part(current, a);
      parts[b] = part(current, b);
      const next = cost(parts),
        temperature = 1000 * Math.pow(0.0001, k / cycle);
      if (next <= energy || random() < Math.exp((energy - next) / temperature)) {
        energy = next;
        const m = metric(parts);
        if (!parts.some((p) => p.clashes || p.missing) && better(m, bestMetric) && valid(current)) {
          best = [...current];
          bestMetric = m;
        }
      } else {
        current[i] = a;
        current[j] = b;
        parts[a] = pa;
        parts[b] = pb;
      }
    }
  }
  if (bestMetric.changed === 0) return { selections: initial };
  // Restore equivalent locations without changing dates, modality, hours or rest.
  for (const i of movable) {
    if (best[i] === original[i]) continue;
    const j = movable.find(
      (j) =>
        best[j] === original[i] &&
        services[i]!.startsAt === services[j]!.startsAt &&
        services[i]!.endsAt === services[j]!.endsAt &&
        services[i]!.activityCode === services[j]!.activityCode &&
        allowed[i]!.has(best[j]!) &&
        allowed[j]!.has(best[i]!),
    );
    if (j !== undefined) [best[i], best[j]] = [best[j]!, best[i]!];
  }
  return {
    selections: Object.fromEntries(slots.map((s, i) => [s.id, cadets[best[i]!]!.id])),
    summary: {
      repeatedBefore: originalMetric.repeated,
      repeatedAfter: bestMetric.repeated,
      longestBefore: originalMetric.longest,
      longestAfter: bestMetric.longest,
      longestCountBefore: originalMetric.longestCount,
      longestCountAfter: bestMetric.longestCount,
      changedSlots: best.filter((c, i) => c !== original[i]).length,
    },
  };
}
