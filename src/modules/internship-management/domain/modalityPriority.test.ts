import { describe, expect, it } from "vitest";
import {
  rankRotationCandidates,
  rotationRestAvailability,
  type RotationAssignment,
} from "./rotation";
import { planWeek, type WeeklyContext, type WeeklySlot } from "./weeklyPlanning";

const asOf = "2026-10-16T13:00:00Z";
const cadets = Array.from({ length: 16 }, (_, i) => ({
  id: String(i + 1),
  student_number: i + 1,
  war_name: `Cadete ${i + 1}`,
}));
const old = (id: string, minutes: number): RotationAssignment => ({
  studentId: id,
  startsAt: "2026-09-01T13:00:00Z",
  endsAt: "2026-09-01T21:00:00Z",
  plannedMinutes: minutes,
  approvedMinutes: minutes,
  active: true,
  activityCode: "usb",
});
const slot = (id: string, date: string, code = "GUARDA-VIDA"): WeeklySlot => ({
  id,
  date,
  siteId: id,
  siteName: id,
  templateCode: code,
  startsAt: `${date}T13:00:00Z`,
  endsAt: `${date}T21:00:00Z`,
  blocked: {},
});
const base = (): WeeklyContext => ({
  cadets,
  assignments: [],
  commitments: [],
  timezone: "America/Belem",
  slots: [],
  coverageAsOf: asOf,
  coverageNeeds: [{ studentId: "2", activityCode: "guarda_vida" }],
});
const rank = (changes: Partial<Parameters<typeof rankRotationCandidates>[0]> = {}) =>
  rankRotationCandidates({
    ...base(),
    startsAt: "2026-10-24T13:00:00Z",
    endsAt: "2026-10-24T21:00:00Z",
    blocked: {},
    targetActivityCode: "guarda_vida",
    ...changes,
  });

describe("prioridade de primeira avaliação por modalidade", () => {
  it("prioriza a lacuna antes da carga, mas equilibra horas dentro da fila", () => {
    const candidates = rank({
      coverageNeeds: [
        { studentId: "2", activityCode: "guarda_vida" },
        { studentId: "3", activityCode: "guarda_vida" },
      ],
      assignments: [old("2", 7200), old("3", 6000)],
    });
    expect(candidates.slice(0, 3).map((c) => c.id)).toEqual(["3", "2", "1"]);
  });
  it("não ultrapassa bloqueios de disponibilidade nem descanso mínimo", () => {
    expect(rank({ blocked: { "2": ["Indisponível"] } })[0]!.id).not.toBe("2");
    const result = rank({
      commitments: [
        { studentId: "2", startsAt: "2026-10-23T13:00:00Z", endsAt: "2026-10-23T21:00:00Z" },
      ],
    });
    expect(result[0]!.id).not.toBe("2");
    expect(result.find((c) => c.id === "2")?.reasons).toContain(
      "Descanso anterior inferior a 24 horas",
    );
  });
  it("reserva publicada suspende a preferência; cancelamento ou serviço passado sem avaliação não", () => {
    const future = {
      ...old("2", 480),
      approvedMinutes: null,
      activityCode: "guarda_vida",
      startsAt: "2026-10-31T13:00:00Z",
      endsAt: "2026-10-31T21:00:00Z",
    };
    expect(rank({ assignments: [future] }).find((c) => c.id === "2")?.coveragePriority).toBe(false);
    expect(rank({ assignments: [{ ...future, active: false }] })[0]!.id).toBe("2");
    expect(
      rank({
        assignments: [{ ...old("2", 480), approvedMinutes: null, activityCode: "guarda_vida" }],
      })[0]!.id,
    ).toBe("2");
  });
  it("sem lacuna, em USB e no Dia ao 1º Ano mantém a prioridade por horas", () => {
    for (const changes of [
      { coverageNeeds: [] },
      { targetActivityCode: "usb" },
      { serviceKind: "permanence" as const },
    ]) {
      expect(rank({ ...changes, assignments: [old("2", 6000)] })[0]!.id).toBe("1");
    }
  });
  it("prioriza Fernandes em AR uma vez e protege a vaga de praia de um USB anterior", () => {
    const ctx = base();
    ctx.cadets = cadets.slice(0, 4);
    ctx.coverageNeeds!.push({ studentId: "4", activityCode: "ar" });
    ctx.assignments = [old("4", 7200), old("1", 1000), old("3", 1000)];
    ctx.slots = [
      slot("usb", "2026-10-23", "DU-USB-12"),
      slot("praia", "2026-10-24"),
      slot("ar1", "2026-10-19", "DU-AR-12"),
      slot("ar2", "2026-10-21", "DU-AR-12"),
    ];
    const original = structuredClone(ctx);
    const choices = planWeek(ctx);
    expect(choices.find((c) => c.slot.id === "praia")?.studentId).toBe("2");
    expect(choices.find((c) => c.slot.id === "usb")?.studentId).not.toBe("2");
    expect(choices.find((c) => c.slot.id === "ar1")?.studentId).toBe("4");
    expect(choices.find((c) => c.slot.id === "ar2")?.studentId).not.toBe("4");
    expect(choices.every((c) => !c.error)).toBe(true);
    expect(ctx).toEqual(original);
  });
  it("distribui dez vagas a dez dos treze, sem concentrar, e preserva a escolha manual", () => {
    const ctx = base();
    ctx.coverageNeeds = cadets
      .slice(0, 13)
      .map((c) => ({ studentId: c.id, activityCode: "guarda_vida" }));
    ctx.assignments = cadets.slice(0, 13).map((c, i) => old(c.id, i * 480));
    ctx.slots = ["2026-10-24", "2026-10-25"].flatMap((day) =>
      Array.from({ length: 5 }, (_, i) => slot(`${day}-${i}`, day)),
    );
    const choices = planWeek(ctx);
    expect(new Set(choices.map((c) => c.studentId)).size).toBe(10);
    expect(choices.every((c) => Number(c.studentId) <= 13 && !c.error)).toBe(true);
    for (const c of choices)
      expect(
        rotationRestAvailability(
          choices
            .filter((other) => other !== c && other.studentId === c.studentId)
            .map((other) => other.slot),
          c.slot,
        ).reasons,
      ).toEqual([]);
    const manual = planWeek(ctx, { [ctx.slots[0]!.id]: "16" });
    expect(manual.find((c) => c.slot.id === ctx.slots[0]!.id)?.studentId).toBe("16");
  });
});
