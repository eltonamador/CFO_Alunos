import { describe, expect, it } from "vitest";
import { monitoringRestIssues, type MonitoringService } from "./monitoringRest";
import { summarizeServiceHistory } from "./rotationFairness";

const cadet = { studentId: "cadet", warName: "TESTE" };
const service = (assignmentId: string, startsAt: string, endsAt: string): MonitoringService =>
  ({ assignmentId, label: assignmentId, startsAt, endsAt });
const prior = service("usb", "2026-10-26T18:00:00-03:00", "2026-10-27T06:00:00-03:00");
const next = service("cfsd", "2026-10-27T18:00:00-03:00", "2026-10-28T06:00:00-03:00");
const atesto = { studentId: cadet.studentId, priorAssignmentId: prior.assignmentId!,
  startsAt: next.startsAt, endsAt: next.endsAt, reference: "Confirmação da Coordenação" };

describe("origem dos avisos de descanso", () => {
  it("identifica o atesto do par exato, mantendo o intervalo histórico no diagnóstico", () => {
    const issues = monitoringRestIssues(cadet, [next, prior], [atesto]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ kind: "short_rest", minutes: 720,
      historicalReference: atesto.reference, previous: prior, next });
    expect(summarizeServiceHistory([prior, next], "America/Belem").shortRests).toBe(1);
    expect(monitoringRestIssues(cadet, [prior, next], [{ ...atesto, priorAssignmentId: "outro" }])[0]!.historicalReference).toBeNull();
    expect(monitoringRestIssues(cadet, [prior, next], [{ ...atesto, endsAt: "2026-10-28T07:00:00-03:00" }])[0]!.historicalReference).toBeNull();
  });

  it("une metades contíguas e não trata 24h exatas como descanso insuficiente", () => {
    const services = [prior,
      service("metade", prior.endsAt, "2026-10-27T18:00:00-03:00"),
      service("seguinte", "2026-10-28T18:00:00-03:00", "2026-10-29T06:00:00-03:00")];
    expect(monitoringRestIssues(cadet, services, [])).toEqual([]);
  });

  it("mantém o término do serviço externo ao atravessar sobreposições e não aplica atesto a conflito", () => {
    const services = [prior,
      service("interno", "2026-10-26T20:00:00-03:00", "2026-10-26T22:00:00-03:00"), next];
    const issues = monitoringRestIssues(cadet, services, [atesto]);
    const summary = summarizeServiceHistory(services, "America/Belem");
    expect(issues.filter((i) => i.kind === "overlap")).toHaveLength(summary.overlappingServices);
    expect(issues.filter((i) => i.kind === "short_rest")).toHaveLength(summary.shortRests);
    expect(issues[0]).toMatchObject({ minutes: 120, historicalReference: null });
    expect(issues[1]!.previous).toEqual(prior);
  });
});
