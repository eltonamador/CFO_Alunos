type PairSwapParticipation = {
  assignment_id: string | null;
  student_id: string | null;
  activity_code: string;
  shift_status: string;
  assignment_status: string | null;
  starts_at: string;
  validation_status: string | null;
  performed_minutes: number | null;
};

/** A confirmação ainda revalida disponibilidade e descanso no banco. */
export function isPairSwapEligible(row: PairSwapParticipation, now: number): boolean {
  return Boolean(
    row.assignment_id &&
      row.student_id &&
      ["ar", "usb", "guarda_vida"].includes(row.activity_code) &&
      row.shift_status === "publicado" &&
      row.assignment_status === "prevista" &&
      Date.parse(row.starts_at) > now &&
      !row.validation_status &&
      row.performed_minutes === null,
  );
}

type PairSwapSlot = {
  assignmentId: string;
  studentId: string;
  shiftId: string;
  shiftDate: string;
  activityCode: string;
  minutes: number;
};

/** Entre dias, a reserva curricular de cada cadete deve continuar idêntica. */
export function isPairSwapPairAllowed(first: PairSwapSlot, second: PairSwapSlot): boolean {
  if (first.assignmentId === second.assignmentId || first.studentId === second.studentId
    || first.shiftId === second.shiftId) return false;
  return first.shiftDate === second.shiftDate
    || (first.activityCode === second.activityCode && first.minutes === second.minutes);
}
