export type AgendaParticipation = {
  shift_status: string;
  assignment_status: string | null;
  validation_status: string | null;
  attendance_status?: string | null;
  planned_minutes: number;
  approved_minutes: number | null;
};

/** A homologação encerra a reserva, inclusive quando aprova zero minutos. */
export function hasAgendaReservation(row: AgendaParticipation) {
  return (
    row.shift_status === "publicado" &&
    row.assignment_status === "prevista" &&
    row.validation_status !== "homologado"
  );
}

export function isAgendaDispensed(
  row: Pick<AgendaParticipation, "validation_status" | "attendance_status">,
) {
  return row.validation_status === "homologado" && row.attendance_status === "dispensa";
}

export function agendaReservedMinutes(row: AgendaParticipation) {
  return hasAgendaReservation(row) ? row.planned_minutes : 0;
}

/** A revisão vigente pode revogar uma dispensa; nunca reaproveitar a ficha anterior. */
export function currentAttendanceByAssignment(
  records: Array<{
    id: string;
    assignment_id: string;
    revision_of_id: string | null;
    attendance_status: string;
  }>,
) {
  const revisedIds = new Set(records.map((record) => record.revision_of_id));
  return new Map(
    records
      .filter((record) => !revisedIds.has(record.id))
      .map((record) => [record.assignment_id, record.attendance_status]),
  );
}
