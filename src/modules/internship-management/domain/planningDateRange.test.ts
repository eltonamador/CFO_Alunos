import { describe, expect, it } from "vitest";
import { planningRangeError, restrictPlanningRange } from "./planningDateRange";
import type { WeeklyContext } from "./weeklyPlanning";

describe("intervalo de geração", () => {
  it.each([
    ["2026-10-19", "2026-10-20", "2026-10-25"],
    ["2026-10-19", "2026-10-25", "2026-10-25"],
    ["2026-11-30", "2026-12-01", "2026-12-06"],
  ])("aceita o recorte %s: %s a %s", (week, startsOn, endsOn) => {
    expect(planningRangeError(week, { startsOn, endsOn })).toBeNull();
  });
  it.each([
    ["2026-10-19", "", "2026-10-25"],
    ["2026-02-23", "2026-02-30", "2026-03-01"],
    ["2026-10-19", "2026-10-25", "2026-10-20"],
    ["2026-10-19", "2026-10-18", "2026-10-25"],
    ["2026-10-19", "2026-10-20", "2026-10-26"],
    ["2026-10-20", "2026-10-20", "2026-10-25"],
  ])("recusa datas inválidas ou fora da semana: %s %s %s", (week, startsOn, endsOn) => {
    expect(planningRangeError(week, { startsOn, endsOn })).toBeTypeOf("string");
  });
  it("retira vagas fora do recorte preservando serviços e compromissos para descanso", () => {
    const context: WeeklyContext = {
      timezone: "America/Belem", cadets: [],
      assignments: [{ studentId: "a", startsAt: "2026-10-19T21:00:00Z", endsAt: "2026-10-20T09:00:00Z", plannedMinutes: 720, approvedMinutes: null, active: true }],
      commitments: [{ studentId: "a", startsAt: "2026-10-26T09:00:00Z", endsAt: "2026-10-27T09:00:00Z" }],
      slots: ["2026-10-19", "2026-10-20", "2026-10-25"].map((date) => ({
        id: date, date, templateCode: "DU-USB-12", siteId: "gbm", siteName: "1º GBM",
        startsAt: `${date}T21:00:00Z`, endsAt: `${date}T23:00:00Z`, blocked: {},
      })),
      recordedLifeguardDays: [{ date: "2026-10-19", publishedCount: 5, draftCount: 0 }, { date: "2026-10-25", publishedCount: 5, draftCount: 0 }],
    };
    const result = restrictPlanningRange(context, { startsOn: "2026-10-20", endsOn: "2026-10-25" });
    expect(result.slots.map((slot) => slot.date)).toEqual(["2026-10-20", "2026-10-25"]);
    expect(result.assignments).toEqual(context.assignments);
    expect(result.commitments).toEqual(context.commitments);
    expect(result.recordedLifeguardDays?.map((day) => day.date)).toEqual(["2026-10-25"]);
    expect(context.slots).toHaveLength(3);
  });
});
