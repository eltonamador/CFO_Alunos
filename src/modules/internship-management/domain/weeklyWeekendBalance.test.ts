import { describe, expect, it } from "vitest";
import { improveWeekendRotation } from "./weeklyWeekendBalance";
import { rankRotationCandidates } from "./rotation";
import type { WeeklyContext, WeeklySlot } from "./weeklyPlanning";

const slot = (id: string, day: string, start: string, hours = 12): WeeklySlot => {
  const startsAt = `${day}T${start}:00-03:00`;
  return {
    id,
    date: day,
    startsAt,
    endsAt: new Date(Date.parse(startsAt) + hours * 3_600_000).toISOString(),
    templateCode: "DU-USB-12",
    siteId: id,
    siteName: id,
    blocked: {},
  };
};
function fixture(): WeeklyContext {
  return {
    timezone: "America/Belem",
    assignments: [],
    cadets: ["a", "b"].map((id, i) => ({ id, war_name: id, student_number: i + 1 })),
    commitments: ["2026-10-03", "2026-10-10", "2026-10-17"].map((day) => ({
      studentId: "a",
      startsAt: `${day}T10:00:00-03:00`,
      endsAt: `${day}T18:00:00-03:00`,
    })),
    slots: [
      slot("weekday", "2026-10-21", "18:00"),
      slot("saturday", "2026-10-24", "07:45"),
      slot("sunday", "2026-10-25", "19:45"),
    ],
  };
}
const initial = { weekday: "b", saturday: "a", sunday: "b" };
function run(ctx: WeeklyContext, fixed: Record<string, string> = {}) {
  return improveWeekendRotation(
    ctx,
    ctx.slots,
    initial,
    fixed,
    (s) =>
      rankRotationCandidates({
        ...ctx,
        ...s,
        blocked: s.blocked,
        targetActivityCode: s.templateCode.includes("USB") ? "usb" : "ar",
      }),
    5000,
  );
}
const loads = (ctx: WeeklyContext, selections: Record<string, string>) =>
  ctx.cadets.map((c) =>
    ctx.slots
      .filter((s) => selections[s.id] === c.id)
      .reduce((n, s) => n + Date.parse(s.endsAt) - Date.parse(s.startsAt), 0),
  );

describe("rodízio somente nas novas sugestões", () => {
  it("interrompe uma sequência longa preservando todas as horas e o contexto publicado", () => {
    const ctx = fixture(),
      before = structuredClone(ctx);
    const result = run(ctx);
    expect(result.selections).toEqual({ weekday: "a", saturday: "b", sunday: "b" });
    expect(result.summary).toMatchObject({
      repeatedBefore: 1,
      repeatedAfter: 0,
      longestBefore: 4,
      longestAfter: 1,
    });
    expect(loads(ctx, result.selections)).toEqual(loads(ctx, initial));
    expect(ctx).toEqual(before);
  });

  it("preserva escolha manual mesmo quando ela impede melhorar o rodízio", () => {
    const ctx = fixture();
    expect(run(ctx, { saturday: "a" }).selections).toEqual(initial);
  });

  it("preserva a oportunidade prioritária de AR", () => {
    const ctx = fixture();
    ctx.slots[1]!.templateCode = "DU-AR-12";
    ctx.coverageAsOf = "2026-10-20T00:00:00-03:00";
    ctx.coverageNeeds = [{ studentId: "a", activityCode: "ar" }];
    const result = run(ctx);
    expect(result.selections.saturday).toBe("a");
  });

  it("não usa indisponível para liberar um fim de semana", () => {
    const ctx = fixture();
    ctx.slots[0]!.blocked = { a: ["Indisponível"] };
    expect(run(ctx).selections).toEqual(initial);
  });

  it("confere o serviço publicado posterior, inclusive Dia/Apoio", () => {
    const ctx = fixture();
    ctx.commitments.push({
      studentId: "a",
      startsAt: "2026-10-23T00:00:00-03:00",
      endsAt: "2026-10-23T01:00:00-03:00",
    });
    // a would have only 18h off after the weekday slot; current Saturday is valid.
    expect(run(ctx).selections).toEqual(initial);
  });

  it("conta sexta à noite que atravessa o sábado", () => {
    const ctx = fixture();
    ctx.slots[1] = slot("saturday", "2026-10-23", "18:00");
    const result = run(ctx);
    expect(result.selections.saturday).toBe("b");
    expect(result.summary?.repeatedAfter).toBe(0);
  });

  it("não troca jornadas de tamanhos diferentes nem aumenta a carga individual", () => {
    const ctx = fixture();
    ctx.slots[0] = slot("weekday", "2026-10-21", "18:00", 24);
    const result = run(ctx);
    expect(result.selections).toEqual(initial);
    expect(loads(ctx, result.selections)).toEqual(loads(ctx, initial));
  });

  it("não libera rodízio criando o quarto descanso exato de 24h em 28 dias", () => {
    const ctx = fixture();
    for (const [start, end] of [
      ["2026-10-12T06:00:00-03:00", "2026-10-12T18:00:00-03:00"],
      ["2026-10-13T18:00:00-03:00", "2026-10-14T06:00:00-03:00"],
      ["2026-10-15T06:00:00-03:00", "2026-10-15T18:00:00-03:00"],
      ["2026-10-16T18:00:00-03:00", "2026-10-17T06:00:00-03:00"],
    ])
      ctx.commitments.push({ studentId: "b", startsAt: start!, endsAt: end! });
    // Combining Saturday day + Sunday night would introduce a fourth occurrence.
    expect(run(ctx).selections).toEqual(initial);
  });
});
