import { describe, expect, it } from "vitest";
import { transitDays } from "./GuiaTransitoForm";

describe("transitDays", () => {
  it("conta saída e retorno inclusive", () => {
    expect(transitDays("2026-12-20", "2027-01-05")).toBe(17);
    expect(transitDays("2026-12-20", "2026-12-20")).toBe(1);
  });
  it("vazio ou retorno antes da saída", () => {
    expect(transitDays("", "2027-01-05")).toBeNull();
    expect(transitDays("2027-01-05", "2026-12-20")).toBeNull();
  });
});
