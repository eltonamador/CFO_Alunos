import { describe, expect, it } from "vitest";
import {
  agendaReservedMinutes,
  currentAttendanceByAssignment,
  hasAgendaReservation,
  isAgendaDispensed,
  type AgendaParticipation,
} from "./agendaWorkload";

const published: AgendaParticipation = {
  shift_status: "publicado",
  assignment_status: "prevista",
  validation_status: null,
  attendance_status: null,
  planned_minutes: 720,
  approved_minutes: null,
};

describe("reservas da agenda", () => {
  it("retira as 14 dispensas e suas 184h das reservas sem apagar a duração original", () => {
    const rows = [720, 720, 1440, 720, 720, 1440, 480, 480, 480, 480, 480, 720, 720, 1440].map(
      (planned_minutes) => ({
        ...published,
        planned_minutes,
        validation_status: "homologado",
        attendance_status: "dispensa",
        approved_minutes: 0,
      }),
    );
    expect(rows.reduce((sum, row) => sum + row.planned_minutes, 0)).toBe(184 * 60);
    expect(rows.filter(hasAgendaReservation)).toHaveLength(0);
    expect(rows.reduce((sum, row) => sum + agendaReservedMinutes(row), 0)).toBe(0);
    expect(rows.filter(isAgendaDispensed)).toHaveLength(14);
  });

  it("reserva fichas pendentes, mas não duplica homologações positivas nem inclui inativos", () => {
    const rows = [
      published,
      { ...published, validation_status: "pendente", attendance_status: "dispensa" },
      {
        ...published,
        validation_status: "homologado",
        attendance_status: "integral",
        approved_minutes: 600,
      },
      { ...published, assignment_status: "cancelada" },
      { ...published, assignment_status: "substituida" },
      { ...published, shift_status: "cancelado" },
      { ...published, shift_status: "rascunho" },
    ];
    expect(rows.filter(hasAgendaReservation)).toHaveLength(2);
    expect(rows.reduce((sum, row) => sum + agendaReservedMinutes(row), 0)).toBe(1440);
    expect(rows.filter(isAgendaDispensed)).toHaveLength(0);
    expect(
      isAgendaDispensed({
        ...published,
        validation_status: "homologado",
        attendance_status: "falta",
      }),
    ).toBe(false);
  });

  it("usa a última revisão da ficha sem confundir revogação com dispensa homologada", () => {
    const records = [
      {
        id: "revision",
        assignment_id: "a",
        revision_of_id: "original",
        attendance_status: "integral",
      },
      { id: "original", assignment_id: "a", revision_of_id: null, attendance_status: "dispensa" },
      { id: "other", assignment_id: "b", revision_of_id: null, attendance_status: "dispensa" },
    ];
    const current = currentAttendanceByAssignment(records);
    expect([...current.entries()]).toEqual([
      ["a", "integral"],
      ["b", "dispensa"],
    ]);
    expect(
      isAgendaDispensed({ validation_status: "revogado", attendance_status: "dispensa" }),
    ).toBe(false);
  });
});
