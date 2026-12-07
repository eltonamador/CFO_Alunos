import { describe, expect, it } from "vitest";
import { hamiltonPreviewAuthorization as authorization } from "./previewRestException";
import { planWeek, type WeeklyContext } from "./weeklyPlanning";

export function authorizedPreviewContext(): WeeklyContext {
  const service = {
    studentId: authorization.studentId,
    startsAt: "2026-10-16T21:00:00Z",
    endsAt: authorization.previousServiceEndsAt,
    activityCode: "usb",
    plannedMinutes: 720,
    approvedMinutes: null,
    active: true,
  };
  return {
    programId: authorization.programId,
    cadets: [{ id: authorization.studentId, student_number: 31, war_name: "Cadete autorizado" }],
    assignments: [service],
    commitments: [service],
    timezone: "America/Belem",
    slots: [
      {
        id: "authorized-slot",
        date: authorization.date,
        templateCode: authorization.templateCode,
        siteId: authorization.siteId,
        siteName: "Fazendinha",
        startsAt: authorization.startsAt,
        endsAt: authorization.endsAt,
        blocked: {},
      },
    ],
  };
}

describe("autorização histórica preservada com regra geral de 24h", () => {
  it("aceita as 28h pela regra geral sem aplicar nova exceção ou alterar o contexto", () => {
    const context = authorizedPreviewContext();
    const original = structuredClone(context);
    const [row] = planWeek(context, { "authorized-slot": authorization.studentId });
    expect(row).toMatchObject({ studentId: authorization.studentId, error: null });
    expect(row!.previewRestException).toBeUndefined();
    expect(row!.candidates[0]!.restBeforeMinutes).toBe(1680);
    expect(context).toEqual(original);
  });
  it("não libera menos de 24h pelo identificador da antiga autorização", () => {
    const context = authorizedPreviewContext();
    context.assignments[0]!.endsAt = "2026-10-17T14:00:00Z";
    context.commitments[0]!.endsAt = "2026-10-17T14:00:00Z";
    const [row] = planWeek(context, { "authorized-slot": authorization.studentId });
    expect(row!.error).toContain("24 horas");
    expect(row!.previewRestException).toBeUndefined();
  });
});
