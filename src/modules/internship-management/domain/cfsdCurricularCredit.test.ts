import { expect, it } from "vitest";
import { rankRotationCandidates } from "./rotation";
import { generalPreviewWorkloads } from "./generalPreview";
import { buildCfsdT5Preview, cfsdT5SourceRows } from "../application/cfsdT5Preview";

it("considera crédito ABM na equidade sem acrescentar serviço, ocupação ou descanso", () => {
  const input = {
    cadets: [
      { id: "a", war_name: "FICTÍCIO A", student_number: 1 },
      { id: "b", war_name: "FICTÍCIO B", student_number: 2 },
    ],
    assignments: [],
    commitments: [],
    duties: [
      {
        studentId: "a",
        date: "2026-10-26",
        startsAt: "2026-10-26T06:00:00-03:00",
        endsAt: "2026-10-27T06:00:00-03:00",
      },
    ],
    startsAt: "2026-11-02T06:00:00-03:00",
    endsAt: "2026-11-02T18:00:00-03:00",
    timezone: "America/Belem",
    blocked: {},
  };
  const before = rankRotationCandidates(input).find((row) => row.id === "a")!;
  const after = rankRotationCandidates({
    ...input,
    curricularCredits: [{ studentId: "a", approvedMinutes: 720, reservedMinutes: 0 }],
  });
  expect(after[0]?.id).toBe("b");
  expect(after.find((row) => row.id === "a")).toMatchObject({
    approvedMinutes: 720,
    reservedMinutes: 0,
    committedMinutes: 720,
    permanenceMinutes: 1440,
    serviceDays: before.serviceDays,
    restBeforeMinutes: before.restBeforeMinutes,
  });
  const rows = generalPreviewWorkloads(
    {
      ...input,
      slots: [],
      curricularCredits: [{ studentId: "a", approvedMinutes: 0, reservedMinutes: 720 }],
      registeredServices: [
        {
          id: "source",
          studentId: "a",
          kind: "permanencia",
          label: "ABM",
          date: "2026-10-26",
          startsAt: input.duties[0]!.startsAt,
          endsAt: input.duties[0]!.endsAt,
        },
      ],
    },
    [],
  );
  expect(rows.find((row) => row.id === "a")).toMatchObject({
    approvedMinutes: 0,
    reservedMinutes: 720,
    permanenceMinutes: 1440,
    projectedMinutes: 720,
  });
});
it("a prévia reconhece o crédito já homologado via vínculo ABM e não propõe outro crédito integral", () => {
  const names = [...new Set(cfsdT5SourceRows.map((row) => row.name))];
  const first = cfsdT5SourceRows[0]!;
  const preview = buildCfsdT5Preview({
    cadets: names.map((name, index) => ({
      id: String(index),
      name,
      number: index + 1,
      status: "matriculado",
    })),
    duties: [],
    internships: [],
    pdfAssignments: [],
    abmLinks: [
      {
        id: "credit",
        studentId: "0",
        startsAt: first.startsAt,
        endsAt: first.endsAt,
        status: "confirmado",
        sourceMatches: true,
        record: { validationStatus: "homologado", approvedMinutes: 720 },
      },
    ],
  });
  expect(preview.rows[0]).toMatchObject({
    creditMinutes: 720,
    existingApprovedMinutes: 720,
    proposedDifferenceMinutes: 0,
  });
  expect(preview.rows[0]?.issues).toContainEqual(
    expect.objectContaining({ kind: "existing_leadership", referenceId: "credit" }),
  );
  expect(preview.summary.creditMinutes).toBe(14400);
});
