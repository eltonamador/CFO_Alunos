import { expect, it } from "vitest";
import { generalPreviewWorkloads, workloadRange } from "./generalPreview";
import { planWeekWithAlternatives, type WeeklyContext } from "./weeklyPlanning";

it("equilibra GBM e praia juntos, protege a folga do Dia ao 1º Ano e separa seu crédito", () => {
  const context: WeeklyContext = {
    timezone: "America/Belem",
    cadets: [
      { id: "a", student_number: 1, war_name: "ANA" },
      { id: "b", student_number: 2, war_name: "BRUNO" },
      { id: "c", student_number: 3, war_name: "CARLOS" },
    ],
    assignments: [
      {
        studentId: "b",
        startsAt: "2026-09-20T10:00:00Z",
        endsAt: "2026-09-20T12:00:00Z",
        plannedMinutes: 120,
        approvedMinutes: 120,
        active: true,
      },
      {
        studentId: "c",
        startsAt: "2026-09-18T10:00:00Z",
        endsAt: "2026-09-20T02:00:00Z",
        plannedMinutes: 2400,
        approvedMinutes: 2400,
        active: false,
      },
    ],
    commitments: [],
    duties: [
      {
        studentId: "b",
        date: "2026-09-24",
        startsAt: "2026-09-24T09:00:00Z",
        endsAt: "2026-09-25T09:00:00Z",
      },
    ],
    registeredServices: [
      {
        id: "d",
        studentId: "b",
        kind: "permanencia",
        label: "Dia ao 1º Ano",
        date: "2026-09-24",
        startsAt: "2026-09-24T09:00:00Z",
        endsAt: "2026-09-25T09:00:00Z",
      },
    ],
    slots: [
      {
        id: "gbm",
        date: "2026-09-25",
        templateCode: "DU-USB-12",
        siteId: "gbm",
        siteName: "1º GBM",
        startsAt: "2026-09-25T21:00:00Z",
        endsAt: "2026-09-26T09:00:00Z",
        blocked: {},
      },
      {
        id: "beach",
        date: "2026-09-26",
        templateCode: "GUARDA-VIDA",
        siteId: "beach",
        siteName: "Praia",
        startsAt: "2026-09-26T13:00:00Z",
        endsAt: "2026-09-26T21:00:00Z",
        blocked: {},
      },
    ],
  };
  const plan = planWeekWithAlternatives(context).choices;
  expect(plan.map((choice) => choice.studentId)).toEqual(["a", "b"]);
  expect(plan.every((choice) => !choice.error)).toBe(true);
  expect(plan[0]!.candidates.find((candidate) => candidate.id === "b")!.reasons).toContain(
    "Descanso anterior inferior a 24 horas",
  );
  expect(plan[1]!.candidates.find((candidate) => candidate.id === "a")!.reasons).toContain(
    "Descanso anterior inferior a 24 horas",
  );
  const rows = generalPreviewWorkloads(context, plan);
  expect(
    rows.map((row) => [row.id, row.committedMinutes, row.projectedMinutes, row.permanenceMinutes]),
  ).toEqual([
    ["a", 0, 720, 0],
    ["b", 120, 600, 1440],
    ["c", 2400, 2400, 0],
  ]);
  expect(workloadRange(rows.map((row) => row.committedMinutes))).toBe(2400);
  expect(workloadRange(rows.map((row) => row.projectedMinutes))).toBe(1800);
});

it("conta uma homologação ativa uma vez, exclui reservas canceladas e identifica ABM sem horário", () => {
  const assignment = {
    studentId: "a",
    startsAt: "2026-09-20T10:00:00Z",
    endsAt: "2026-09-20T22:00:00Z",
    plannedMinutes: 720,
    approvedMinutes: 720,
    active: true,
  };
  const context: WeeklyContext = {
    timezone: "America/Belem",
    cadets: [{ id: "a", student_number: 1, war_name: "ANA" }],
    commitments: [],
    slots: [],
    assignments: [
      assignment,
      { ...assignment, approvedMinutes: null },
      { ...assignment, approvedMinutes: 0 },
      { ...assignment, approvedMinutes: null, active: false },
    ],
    registeredServices: [
      {
        id: "unknown",
        studentId: "a",
        kind: "permanencia",
        label: "ABM",
        date: "2026-09-21",
        startsAt: null,
        endsAt: null,
      },
    ],
  };
  expect(generalPreviewWorkloads(context, [])[0]).toMatchObject({
    approvedMinutes: 720,
    reservedMinutes: 720,
    committedMinutes: 1440,
    projectedMinutes: 1440,
    permanenceMinutes: 0,
    unknownPermanenceCount: 1,
  });
  expect(workloadRange([])).toBe(0);
});
