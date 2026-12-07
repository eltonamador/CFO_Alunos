import { describe, expect, it } from "vitest";
import { weekly48hFixture } from "./__fixtures__/weekly48h";
import { planWeekWithAlternatives, type WeeklyContext, type WeeklyPlan } from "./weeklyPlanning";
import { balanceWeeklySelections, slotActivityCode } from "./weeklyBalance";
import { rankRotationCandidates } from "./rotation";

it("não redistribui postos apenas para evitar transições praia/GBM válidas de 24h", () => {
  const prior = { startsAt: "2026-10-19T10:00:00-03:00", endsAt: "2026-10-19T18:00:00-03:00" };
  const next = { startsAt: "2026-10-20T18:00:00-03:00", endsAt: "2026-10-21T02:00:00-03:00" };
  const assignments = ["a", "b"].map((studentId) => ({
    studentId,
    ...prior,
    activityCode: studentId === "a" ? "guarda_vida" : "usb",
    active: true,
    approvedMinutes: null,
    plannedMinutes: 480,
  }));
  const ctx: WeeklyContext = {
    cadets: ["a", "b"].map((id, i) => ({ id, war_name: id, student_number: i + 1 })),
    timezone: "America/Belem",
    assignments,
    commitments: assignments,
    slots: ["usb", "guarda_vida"].map((code) => ({
      id: code,
      templateCode: code === "usb" ? "DU-USB-12" : "GUARDA-VIDA",
      date: "2026-10-20",
      siteId: code,
      siteName: code,
      blocked: {},
      ...next,
    })),
  };
  const original = structuredClone(ctx);
  const result = balanceWeeklySelections(
    ctx,
    ctx.slots,
    { usb: "a", guarda_vida: "b" },
    {},
    (slot) =>
      rankRotationCandidates({ ...ctx, ...slot, targetActivityCode: slotActivityCode(slot) }),
    500,
  );
  expect(result.selections).toEqual({ usb: "a", guarda_vida: "b" });
  expect(result.summary.initialRangeMinutes).toBe(0);
  expect(result.summary.resultingRangeMinutes).toBe(0);
  expect(ctx).toEqual(original);
});

const loadMinutes = (ctx: WeeklyContext, plan: WeeklyPlan) =>
  ctx.cadets.map(
    (cadet) =>
      ctx.assignments
        .filter((a) => a.studentId === cadet.id)
        .reduce((total, a) => total + (a.approvedMinutes ?? (a.active ? a.plannedMinutes : 0)), 0) +
      plan.choices
        .filter((choice) => choice.studentId === cadet.id)
        .reduce(
          (total, c) => total + (Date.parse(c.slot.endsAt) - Date.parse(c.slot.startsAt)) / 60_000,
          0,
        ),
  );
const spread = (loads: number[]) => Math.max(...loads) - Math.min(...loads);
const coverage = (ctx: WeeklyContext, plan: WeeklyPlan, code: string) =>
  new Set(
    plan.choices
      .filter(
        (c) =>
          slotActivityCode(c.slot) === code &&
          ctx.coverageNeeds?.some(
            (need) => need.studentId === c.studentId && need.activityCode === code,
          ),
      )
      .map((c) => c.studentId),
  );

function auditTransitions(ctx: WeeklyContext, plan: WeeklyPlan) {
  const drafts = plan.choices.map((c) => ({
    ...c.slot,
    studentId: c.studentId,
    activityCode: slotActivityCode(c.slot),
  }));
  const history = ctx.assignments.filter(
    (a) => (a.active && a.approvedMinutes === null) || (a.approvedMinutes ?? 0) > 0,
  );
  // Independent interval audit, including neighbours outside the preview week.
  for (const proposed of drafts)
    for (const other of [...drafts, ...history]) {
      if (proposed === other || proposed.studentId !== other.studentId) continue;
      const codes = [proposed.activityCode, other.activityCode];
      if (!codes.includes("guarda_vida") || !codes.some((code) => code === "usb" || code === "ar"))
        continue;
      const gap = Math.max(
        Date.parse(proposed.startsAt) - Date.parse(other.endsAt),
        Date.parse(other.startsAt) - Date.parse(proposed.endsAt),
      );
      expect(gap).toBeGreaterThanOrEqual(24 * 3_600_000);
    }
}

describe("busca conjunta com mínimo de 24h e equilíbrio de horas", () => {
  it("preenche 58 postos, conserva as prioridades e não aumenta a diferença anterior de 22h", () => {
    const ctx = weekly48hFixture();
    const before = JSON.stringify(ctx);
    const result = planWeekWithAlternatives(ctx);
    expect(result.choices).toHaveLength(58);
    expect(result.choices.every((c) => c.studentId && !c.error)).toBe(true);
    expect(coverage(ctx, result, "guarda_vida").size).toBe(10);
    expect(coverage(ctx, result, "ar")).toEqual(new Set(["cadet-12"]));
    expect(spread(loadMinutes(ctx, result))).toBeLessThanOrEqual(22 * 60);
    expect(loadMinutes(ctx, result).reduce((a, b) => a + b, 0)).toBe(2969 * 60);
    expect(result.balance!.changedSlots).toBeGreaterThan(0);
    expect(result.balance!.resultingRangeMinutes).toBeLessThan(result.balance!.initialRangeMinutes);
    auditTransitions(ctx, result);
    expect(JSON.stringify(ctx)).toBe(before);
  });

  it("usa orçamento determinístico e nunca retorna combinação inválida ou pior que a inicial", () => {
    const ctx = weekly48hFixture();
    const initial = planWeekWithAlternatives(ctx, {}, { maxBalanceIterations: 0 });
    const limited = planWeekWithAlternatives(ctx, {}, { maxBalanceIterations: 100 });
    expect(limited.balance!.iterations).toBe(100);
    expect(limited.choices.every((c) => !c.error)).toBe(true);
    expect(spread(loadMinutes(ctx, limited))).toBeLessThanOrEqual(
      spread(loadMinutes(ctx, initial)),
    );
    expect(coverage(ctx, limited, "guarda_vida").size).toBeGreaterThanOrEqual(
      coverage(ctx, initial, "guarda_vida").size,
    );
    expect(coverage(ctx, limited, "ar").size).toBeGreaterThanOrEqual(
      coverage(ctx, initial, "ar").size,
    );
    expect(planWeekWithAlternatives(ctx, {}, { maxBalanceIterations: 100 })).toEqual(limited);
  });

  it("mantém escolhas manuais e uma seleção vazia sem criar nem alterar registros", () => {
    const ctx = weekly48hFixture();
    const result = planWeekWithAlternatives(ctx);
    const fixedChoice = result.choices.find((c) => slotActivityCode(c.slot) === "guarda_vida")!;
    const overrides = { [fixedChoice.slot.id]: fixedChoice.studentId };
    const fixedResult = planWeekWithAlternatives(ctx, overrides);
    expect(fixedResult.choices.find((c) => c.slot.id === fixedChoice.slot.id)!.studentId).toBe(
      fixedChoice.studentId,
    );
    expect(fixedResult.choices.every((c) => !c.error)).toBe(true);
    auditTransitions(ctx, fixedResult);
    const empty = planWeekWithAlternatives(ctx, { [fixedChoice.slot.id]: "" });
    expect(empty.choices.find((c) => c.slot.id === fixedChoice.slot.id)!.studentId).toBe("");
    expect(overrides).toEqual({ [fixedChoice.slot.id]: fixedChoice.studentId });
  });
});

it("o equilíbrio não ultrapassa três descansos exatos de 24h em 28 dias", () => {
  const beginning = Date.parse("2026-10-01T06:00:00-03:00");
  const interval = (i: number) => ({
    startsAt: new Date(beginning + i * 36 * 3_600_000).toISOString(),
    endsAt: new Date(beginning + (i * 36 + 12) * 3_600_000).toISOString(),
  });
  const ctx: WeeklyContext = {
    cadets: ["a", "b"].map((id, i) => ({ id, student_number: i + 1, war_name: id })),
    timezone: "America/Belem",
    assignments: [
      {
        studentId: "b",
        ...interval(-30),
        plannedMinutes: 6000,
        approvedMinutes: 6000,
        active: false,
      },
    ],
    commitments: [{ studentId: "a", ...interval(0) }],
    slots: Array.from({ length: 6 }, (_, i) => ({
      id: String(i),
      date: interval(i + 1).startsAt.slice(0, 10),
      siteId: "site",
      siteName: "Site",
      templateCode: "DU-AR-12",
      ...interval(i + 1),
      blocked: {},
    })),
  };
  const result = planWeekWithAlternatives(ctx);
  expect(result.choices.every((c) => c.studentId && !c.error)).toBe(true);
  for (const cadet of ctx.cadets) {
    const intervals = [
      ...ctx.commitments.filter((c) => c.studentId === cadet.id),
      ...result.choices.filter((c) => c.studentId === cadet.id).map((c) => c.slot),
    ].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    const exact = intervals
      .slice(1)
      .filter(
        (current, i) =>
          Date.parse(current.startsAt) - Date.parse(intervals[i]!.endsAt) === 24 * 3_600_000,
      );
    // This entire fixture fits inside one 28-day window.
    expect(exact.length).toBeLessThanOrEqual(3);
  }
});
