import { proposedCreditMinutes, reservedCreditMinutes } from "./planningCredit";
import type { WeeklyChoice, WeeklyContext } from "./weeklyPlanning";
import { minutesBetween } from "./workload";

/** Crédito ABM só entra por vínculo curricular autorizado; sua ocupação continua separada. */
export function generalPreviewWorkloads(context: WeeklyContext, plan: WeeklyChoice[]) {
  const rows = context.cadets.map((cadet) => ({
    ...cadet,
    approvedMinutes: 0,
    reservedMinutes: 0,
    gbmMinutes: 0,
    beachMinutes: 0,
    permanenceMinutes: 0,
    unknownPermanenceCount: 0,
    committedMinutes: 0,
    projectedMinutes: 0,
  }));
  const byStudent = new Map(rows.map((row) => [row.id, row]));
  for (const credit of context.curricularCredits ?? []) {
    const row = byStudent.get(credit.studentId);
    if (!row) continue;
    row.approvedMinutes += credit.approvedMinutes;
    row.reservedMinutes += credit.reservedMinutes;
  }
  for (const assignment of context.assignments) {
    const row = byStudent.get(assignment.studentId);
    if (!row) continue;
    if (assignment.approvedMinutes !== null) row.approvedMinutes += assignment.approvedMinutes;
    else if (assignment.active) row.reservedMinutes += reservedCreditMinutes(assignment);
  }
  for (const choice of plan) {
    const row = byStudent.get(choice.studentId);
    if (!row) continue;
    const minutes = proposedCreditMinutes(choice.slot);
    if (choice.slot.templateCode === "GUARDA-VIDA") row.beachMinutes += minutes;
    else row.gbmMinutes += minutes;
  }
  for (const service of context.registeredServices ?? []) {
    if (service.kind !== "permanencia") continue;
    const row = byStudent.get(service.studentId);
    if (!row) continue;
    if (service.startsAt && service.endsAt)
      row.permanenceMinutes += minutesBetween(service.startsAt, service.endsAt);
    else row.unknownPermanenceCount++;
  }
  for (const row of rows) {
    row.committedMinutes = row.approvedMinutes + row.reservedMinutes;
    row.projectedMinutes = row.committedMinutes + row.gbmMinutes + row.beachMinutes;
  }
  return rows.sort(
    (a, b) =>
      a.committedMinutes - b.committedMinutes ||
      (a.student_number ?? Infinity) - (b.student_number ?? Infinity),
  );
}

export function workloadRange(values: number[]) {
  return values.length ? Math.max(...values) - Math.min(...values) : 0;
}
