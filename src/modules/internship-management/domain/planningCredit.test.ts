import { expect, it } from "vitest";
import { projectedServiceMinutes } from "./planningCredit";
import { rankRotationCandidates } from "./rotation";
import { generalPreviewWorkloads } from "./generalPreview";

const input = { activityCode: "guarda_vida", startsAt: "2026-11-21T10:00:00-03:00", endsAt: "2026-11-21T18:00:00-03:00", asOf: "2026-11-15T15:00:00-03:00", beachRule: { effectiveOn: "2026-11-15", mobilizationMinutes: 30, demobilizationMinutes: 30 } };
it("projeta 9h sem mudar o intervalo operacional de 8h", () => {
  expect(projectedServiceMinutes(input)).toBe(540);
  expect(input.startsAt).toBe("2026-11-21T10:00:00-03:00");
  expect(input.endsAt).toBe("2026-11-21T18:00:00-03:00");
});
it.each([
  { beachRule: null }, { hasException: true }, { activityCode: "usb" },
  { asOf: "2026-11-21T11:00:00-03:00" },
  { beachRule: { ...input.beachRule, effectiveOn: "2026-11-22" } },
  { instructionBlocks: [{ starts_at: "2026-11-21T09:00:00-03:00", ends_at: "2026-11-21T09:45:00-03:00" }] },
])("não presume jornada integral extra em exceção: %o", (change) => {
  expect(projectedServiceMinutes({ ...input, ...change })).toBe(480);
});
it("não acresce hora fixa a janela reduzida", () => {
  expect(projectedServiceMinutes({ ...input, endsAt: "2026-11-21T14:00:00-03:00" })).toBe(240);
});
it.each([0, 300, 540])("preserva decisão homologada de %s minutos e usa 9h apenas na reserva nova", (approvedMinutes) => {
  const context = {
    timezone: "America/Belem", cadets: [{ id: "a", war_name: "FICTÍCIO", student_number: 1 }],
    assignments: [
      { studentId: "a", startsAt: "2026-10-01T10:00:00-03:00", endsAt: "2026-10-01T18:00:00-03:00", plannedMinutes: 480, projectedCreditMinutes: 540, approvedMinutes, active: true },
      { studentId: "a", startsAt: input.startsAt, endsAt: input.endsAt, plannedMinutes: 480, projectedCreditMinutes: 540, approvedMinutes: null, active: true },
    ], commitments: [], slots: [],
  };
  const [candidate] = rankRotationCandidates({ ...context, startsAt: "2026-11-28T10:00:00-03:00", endsAt: "2026-11-28T18:00:00-03:00", projectedCreditMinutes: 540, blocked: {} });
  expect(candidate?.approvedMinutes).toBe(approvedMinutes);
  expect(candidate?.reservedMinutes).toBe(540);
  expect(candidate?.projectedMinutes).toBe(approvedMinutes + 1080);
  const [row] = generalPreviewWorkloads(context, [{ slot: { id: "nova", date: "2026-11-28", siteId: "praia", siteName: "Praia", templateCode: "GUARDA-VIDA", startsAt: "2026-11-28T10:00:00-03:00", endsAt: "2026-11-28T18:00:00-03:00", projectedCreditMinutes: 540, blocked: {} }, studentId: "a", candidates: [], error: null }]);
  expect(row?.beachMinutes).toBe(540);
  expect(row?.projectedMinutes).toBe(candidate?.projectedMinutes);
});
