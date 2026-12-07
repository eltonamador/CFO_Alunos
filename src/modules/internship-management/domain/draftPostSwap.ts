import { planWeek, type WeeklyContext } from "./weeklyPlanning";

export type DraftSwapResult =
  | { ok: false; reasons: string[] }
  | {
      ok: true;
      selections: Record<string, string>;
      workloads: { studentId: string; name: string; beforeMinutes: number; afterMinutes: number }[];
      gapBeforeMinutes: number;
      gapAfterMinutes: number;
    };

/** Exchange both draft positions together. Freeze the remaining proposal and
 * recheck every position: moving a service can also affect a third service's rest.
 * Existing unrelated pending positions may remain, but no new violation is allowed.
 */
export function swapDraftPosts(
  context: WeeklyContext,
  selections: Record<string, string>,
  fromSlotId: string,
  toSlotId: string,
): DraftSwapResult {
  const from = context.slots.find((slot) => slot.id === fromSlotId);
  const to = context.slots.find((slot) => slot.id === toSlotId);
  const fromId = selections[fromSlotId];
  const toId = selections[toSlotId];
  if (!from || !to || fromSlotId === toSlotId || !fromId || !toId || fromId === toId)
    return { ok: false, reasons: ["Escolha dois postos preenchidos com cadetes diferentes."] };
  if (![fromId, toId].every((id) => context.cadets.some((cadet) => cadet.id === id)))
    return { ok: false, reasons: ["Cadete inválido na troca."] };

  const current = Object.fromEntries(
    context.slots.map((slot) => [slot.id, selections[slot.id] ?? ""]),
  );
  const next = { ...current, [fromSlotId]: toId, [toSlotId]: fromId };
  const before = planWeek(context, current);
  const after = planWeek(context, next);
  const reasons: string[] = [];
  for (const row of after) {
    const candidate = row.candidates.find((cadet) => cadet.id === row.studentId);
    const previous = before.find((item) => item.slot.id === row.slot.id);
    const previousReasons =
      previous?.candidates.find((cadet) => cadet.id === previous.studentId)?.reasons ?? [];
    const moved = row.slot.id === fromSlotId || row.slot.id === toSlotId;
    for (const reason of candidate?.reasons ?? []) {
      if (moved || !previousReasons.includes(reason))
        reasons.push(`${candidate!.war_name} · ${row.slot.siteName} · ${row.slot.date}: ${reason}`);
    }
  }
  if (reasons.length) return { ok: false, reasons };

  const workloads = [fromId, toId].map((studentId) => {
    const previous = before.find((row) => row.studentId === studentId)!;
    const destination = after.find((row) => row.studentId === studentId)!;
    const cadet = destination.candidates.find((item) => item.id === studentId)!;
    return {
      studentId,
      name: cadet.war_name ?? `Cadete ${cadet.student_number ?? studentId}`,
      beforeMinutes: previous.candidates.find((item) => item.id === studentId)!.projectedMinutes,
      afterMinutes: cadet.projectedMinutes,
    };
  });
  return {
    ok: true,
    selections: next,
    workloads,
    gapBeforeMinutes: Math.abs(workloads[0]!.beforeMinutes - workloads[1]!.beforeMinutes),
    gapAfterMinutes: Math.abs(workloads[0]!.afterMinutes - workloads[1]!.afterMinutes),
  };
}
