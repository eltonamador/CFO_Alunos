import { describe, expect, it } from "vitest";
import { buildMonitoringSnapshot } from "./monitoring";
import { monitoringProgress } from "./monitoringProgress";

function snapshot(officials: number[]) {
  return buildMonitoringSnapshot({
    asOf: "2026-11-15T12:00:00Z", programId: "program", programName: "CFO",
    startsOn: "2026-09-26", endsOn: "2026-12-13", timezone: "America/Belem",
    cadets: officials.map((officialMinutes, index) => ({ studentId: String(index),
      studentNumber: index, warName: "TESTE", officialMinutes, requiredMinutes: 15000, targetMinutes: 15120 })),
    assignments: [], duties: [],
  });
}

describe("percentuais do monitoramento", () => {
  it("usa o mínimo de todos os cadetes, sem antecipar horas pendentes ou futuras", () => {
    const data = snapshot([10000, 5000]);
    data.totals.pendingMinutes = 720;
    data.totals.futureMinutes = 1440;
    expect(monitoringProgress(data)).toMatchObject({ required: 30000, completed: 15000, remaining: 15000,
      completedPercent: 50, remainingPercent: 50, pendingPercent: 2.4, futurePercent: 4.8, daysLeft: 29 });
  });
  it("não transfere o excedente de um cadete para o saldo de outro", () => {
    expect(monitoringProgress(snapshot([16000, 0]))).toMatchObject({
      required: 30000, completed: 15000, remaining: 15000, completedPercent: 50,
    });
  });
  it("evita divisão por zero e limita o prazo antes e depois do período", () => {
    const data = snapshot([]);
    expect(monitoringProgress(data).completedPercent).toBe(0);
    data.asOf = "2026-09-01T12:00:00Z";
    expect(monitoringProgress(data).elapsedPercent).toBe(0);
    data.asOf = "2026-12-15T12:00:00Z";
    expect(monitoringProgress(data)).toMatchObject({ elapsedPercent: 100, daysLeft: 0 });
  });
});
