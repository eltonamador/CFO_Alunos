import { describe, expect, it } from "vitest";
import { buildBorisDemo } from "./borisDemo";

describe("simulação de estágio do Boris", () => {
  it("mostra cinco estados sem IDs de banco e calcula apenas a carga fictícia", () => {
    const now = new Date("2026-10-15T15:00:00Z");
    const demo = buildBorisDemo(now);
    expect(demo.shifts.map((shift) => shift.invitationStatus)).toEqual([
      "nao_iniciada",
      "aguardando",
      "respondida",
      "devolvida",
      "liberada",
    ]);
    expect(demo.shifts.every((shift) => shift.id.startsWith("demo-boris-"))).toBe(true);
    expect(demo.plannedMinutes).toBe(4320);
    expect(demo.validatedMinutes).toBe(1920);
    expect(demo.shifts[0]!.startsAt > now.toISOString()).toBe(true);
    expect(demo.shifts[1]!.startsAt < now.toISOString()).toBe(true);
    expect(demo.shifts[1]!.endsAt > now.toISOString()).toBe(true);
  });
});
