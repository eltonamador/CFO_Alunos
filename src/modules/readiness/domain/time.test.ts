import { describe, expect, it } from "vitest";
import { formatTime, percent } from "./time";

describe("readiness time helpers", () => {
  it("formata no horário de Belém", () => {
    expect(formatTime("2026-12-12T21:05:09Z")).toBe("18:05:09");
    expect(formatTime(null)).toBe("—");
  });
  it("calcula percentual sem dividir por zero", () => {
    expect(percent(15, 30)).toBe(50);
    expect(percent(1, 0)).toBe(0);
  });
});
