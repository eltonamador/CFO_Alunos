import { describe, expect, it } from "vitest";
import {
  OFFICER_SITE_CODES,
  normalizeOfficerPhone,
  rosterDays,
  validateOfficerRosterDraft,
  type OfficerRosterDraft,
} from "./officerRosterInput";

function draft(): OfficerRosterDraft {
  return {
    source_reference: "DOP 0122/2026",
    period_start: "2026-10-14",
    period_end: "2026-10-20",
    source_document_id: null,
    entries: rosterDays("2026-10-14", "2026-10-20").flatMap((date) =>
      OFFICER_SITE_CODES.map((site) => ({
        duty_date: date,
        site_code: site,
        responsible_name: site === "gbm2" ? "SUBTEN EXEMPLO" : "CAP EXEMPLO",
        phone: "(96) 99123-4567",
        is_officer: site !== "gbm2",
      })),
    ),
  };
}

describe("cadastro da escala de socorro", () => {
  it("aceita a semana completa e normaliza telefones com DDD", () => {
    expect(rosterDays("2026-10-14", "2026-10-20")).toHaveLength(7);
    expect(normalizeOfficerPhone("(96) 99123-4567")).toBe("5596991234567");
    expect(validateOfficerRosterDraft(draft())).toBeNull();
  });

  it("recusa lacuna, duplicidade e responsável não oficial como Superior", () => {
    const missing = draft();
    missing.entries.pop();
    expect(validateOfficerRosterDraft(missing)).toMatch(/quatro responsáveis/);

    const duplicate = draft();
    duplicate.entries[1] = { ...duplicate.entries[0]! };
    expect(validateOfficerRosterDraft(duplicate)).toMatch(/repetidas/);

    const invalidSuperior = draft();
    invalidSuperior.entries[0]!.is_officer = false;
    expect(validateOfficerRosterDraft(invalidSuperior)).toMatch(/classificação/);
  });

  it("não aceita data inexistente nem período acima de 31 dias", () => {
    expect(rosterDays("2026-02-30", "2026-03-07")).toEqual([]);
    expect(rosterDays("2026-10-01", "2026-11-01")).toEqual([]);
  });
});
