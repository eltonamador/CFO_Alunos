import { describe, expect, it } from "vitest";
import { newestShiftsFirst } from "./myShifts";

describe("newestShiftsFirst", () => {
  it("coloca o plantão mais recente acima dos demais sem alterar a lista original", () => {
    const shifts = [
      { id: "antigo", starts_at: "2026-10-12T10:00:00Z" },
      { id: "recente", starts_at: "2026-12-10T21:00:00Z" },
      { id: "meio", starts_at: "2026-11-20T09:00:00-03:00" },
    ];
    expect(newestShiftsFirst(shifts).map((s) => s.id)).toEqual(["recente", "meio", "antigo"]);
    expect(shifts.map((s) => s.id)).toEqual(["antigo", "recente", "meio"]);
  });
});
