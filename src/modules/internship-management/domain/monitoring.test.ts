import { describe, expect, it } from "vitest";
import { buildMonitoringSnapshot, type MonitoringAssignment } from "./monitoring";

const cadet = {
  studentId: "cadet-1", studentNumber: 1, warName: "TESTE",
  officialMinutes: 720, requiredMinutes: 15000, targetMinutes: 15120,
};
function assignment(id: string, startsAt: string, endsAt: string,
  validationStatus: string | null = null, approvedMinutes: number | null = null): MonitoringAssignment {
  return { id, studentId: cadet.studentId, startsAt, endsAt,
    plannedMinutes: 720, approvedMinutes, validationStatus };
}
function snapshot(asOf: string, assignments: MonitoringAssignment[], duties: Parameters<typeof buildMonitoringSnapshot>[0]["duties"] = []) {
  return buildMonitoringSnapshot({
    asOf, programId: "program-1", programName: "CFO", startsOn: "2026-09-26", endsOn: "2026-12-13",
    timezone: "America/Belem", cadets: [cadet], assignments, duties,
  });
}

describe("monitoramento do estágio", () => {
  it("separa horas oficiais, pendentes, em andamento e futuras sem antecipar conclusão", () => {
    const result = snapshot("2026-10-07T12:00:00Z", [
      assignment("completed", "2026-10-01T09:00:00Z", "2026-10-01T21:00:00Z", "homologado", 660),
      assignment("pending", "2026-10-03T09:00:00Z", "2026-10-03T21:00:00Z"),
      assignment("ongoing", "2026-10-07T09:00:00Z", "2026-10-07T21:00:00Z"),
      assignment("future", "2026-10-10T09:00:00Z", "2026-10-10T21:00:00Z"),
    ]);
    const row = result.rows[0]!;
    expect(row.officialMinutes).toBe(720);
    expect(row.pendingMinutes).toBe(720);
    expect(row.ongoingMinutes).toBe(720);
    expect(row.futureMinutes).toBe(720);
    expect(row.missingRequiredMinutes).toBe(14280);
    expect(row.committedMinutes).toBe(2880);
    expect(row.forecastStatus).toBe("insufficient");
  });

  it("mede descanso e fim de semana no fuso local sem converter ABM só por data em horas", () => {
    const result = snapshot("2026-10-20T12:00:00Z", [
      assignment("friday", "2026-10-02T21:00:00Z", "2026-10-03T09:00:00Z", "homologado", 720),
      assignment("sunday", "2026-10-04T09:00:00Z", "2026-10-04T21:00:00Z", "homologado", 720),
      assignment("next-week", "2026-10-10T09:00:00Z", "2026-10-10T21:00:00Z", "homologado", 720),
    ], [{ studentId: cadet.studentId, date: "2026-10-11", startsAt: null, endsAt: null, status: "confirmada" }]);
    const row = result.rows[0]!;
    expect(row.weekendCount).toBe(2);
    expect(row.weekendStreak).toBe(2);
    expect(row.weekendMinutes).toBe(1800); // sexta 18h–sábado 06h: só 6h de sábado
    expect(row.unknownDutyDays).toBe(1);
    expect(row.minimumRestMinutes).toBe(1440);
    expect(row.exact24HourRests).toBe(1);
    expect(row.permanenceMinutes).toBe(0);
  });

  it("inclui permanência prevista na carga de serviço e mantém atribuições sem horário separadas", () => {
    const result = snapshot("2026-10-07T12:00:00Z", [], [
      { studentId: cadet.studentId, date: "2026-10-10", startsAt: "2026-10-10T09:00:00Z",
        endsAt: "2026-10-11T09:00:00Z", status: "prevista" },
      { studentId: cadet.studentId, date: "2026-10-11", startsAt: null,
        endsAt: null, status: "confirmada" },
    ]).rows[0]!;
    expect(result.permanenceMinutes).toBe(1440);
    expect(result.weekendMinutes).toBe(1440);
    expect(result.weekendCount).toBe(1);
    expect(result.unknownDutyDays).toBe(1);
    expect(result.officialMinutes).toBe(720);
  });

  it("não usa permanência anterior ao programa para inferir folga no estágio", () => {
    const row = snapshot("2026-10-07T12:00:00Z", [], [
      { studentId: cadet.studentId, date: "2026-09-15", startsAt: "2026-09-15T09:00:00Z",
        endsAt: "2026-09-16T09:00:00Z", status: "confirmada" },
    ]).rows[0]!;
    expect(row.permanenceMinutes).toBe(0);
    expect(row.weekendCount).toBe(0);
    expect(row.minimumRestMinutes).toBeNull();
  });

  it("mostra faixa de prazo só após haver histórico suficiente", () => {
    const rows = [
      assignment("a", "2026-10-02T09:00:00Z", "2026-10-02T21:00:00Z", "homologado", 720),
      assignment("b", "2026-10-09T09:00:00Z", "2026-10-09T21:00:00Z", "homologado", 720),
      assignment("c", "2026-10-16T09:00:00Z", "2026-10-16T21:00:00Z", "homologado", 720),
    ];
    const result = snapshot("2026-10-20T12:00:00Z", rows).rows[0]!;
    expect(result.forecastStatus).toBe("estimated");
    expect(result.scenarioEarliestDate).not.toBeNull();
    expect(result.scenarioLatestDate! > result.scenarioEarliestDate!).toBe(true);
    expect(result.neededWeeklyMinutes).toBeGreaterThan(0);
  });

  it("recusa participação duplicada, que poderia inflar a carga e a folga", () => {
    const row = assignment("duplicate", "2026-10-01T09:00:00Z", "2026-10-01T21:00:00Z");
    expect(() => snapshot("2026-10-07T12:00:00Z", [row, row])).toThrow("repetida");
  });
});
