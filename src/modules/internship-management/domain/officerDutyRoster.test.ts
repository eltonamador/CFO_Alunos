import { describe, expect, it } from "vitest";
import {
  belemDate,
  officerChoicesForShift,
  officerDutiesOn,
  OFFICER_DUTIES,
} from "./officerDutyRoster";

describe("escala DOP 0121/2026", () => {
  it("registra Superior e três GBMs nos sete dias, sem classificar o subtenente como oficial", () => {
    expect(OFFICER_DUTIES).toHaveLength(28);
    for (let day = 7; day <= 13; day++) {
      const duties = officerDutiesOn(`2026-10-${day.toString().padStart(2, "0")}`);
      expect(duties.map((duty) => duty.site)).toEqual([
        "Superior de Dia",
        "1º GBM",
        "2º GBM",
        "5º GBM",
      ]);
    }
    expect(officerDutiesOn("2026-10-07")[2]).toMatchObject({
      officer_name: null,
      phone: null,
      other_responsible: "SUBTEN DAMASCENO",
    });
    expect(officerDutiesOn("2026-10-13")[2]).toMatchObject({
      officer_name: null,
      phone: null,
      other_responsible: "SUBTEN DAMASCENO",
    });
    expect(
      OFFICER_DUTIES.filter((duty) => duty.phone).every((duty) => /^5596\d{9}$/.test(duty.phone!)),
    ).toBe(true);
  });

  it("usa o dia de Belém e sugere oficial do GBM e Superior de Dia", () => {
    expect(belemDate("2026-10-08T02:00:00Z")).toBe("2026-10-07");
    const verified = [{ officer_name: "CAP CONFIRMADO", phone: "5596999999999" }];
    expect(officerChoicesForShift("1º GBM", "2026-10-08T02:00:00Z", verified)).toEqual([
      { officer_name: "2º TEN MARCEL", phone: "5596991279118", source: "roster" },
      { officer_name: "TEN CEL FERREIRA", phone: "5596981015000", source: "roster-superior" },
      ...verified,
    ]);
    expect(officerChoicesForShift("2º GBM", "2026-10-07T12:00:00Z", verified)).toEqual([
      { officer_name: "TEN CEL FERREIRA", phone: "5596981015000", source: "roster-superior" },
      ...verified,
    ]);
    expect(officerChoicesForShift("5º GBM", "2026-10-14T12:00:00Z", verified)).toEqual(verified);
  });

  it("não repete contato já confirmado com o mesmo nome e telefone", () => {
    expect(
      officerChoicesForShift("5º GBM", "2026-10-07T12:00:00Z", [
        { officer_name: "2º ten alberto", phone: "5596981165954" },
      ]),
    ).toEqual([
      { officer_name: "2º ten alberto", phone: "5596981165954" },
      { officer_name: "TEN CEL FERREIRA", phone: "5596981015000", source: "roster-superior" },
    ]);
  });

  it("usa a nova escala nas opções de avaliação, sem reaproveitar a semana antiga", () => {
    const newDuties = [
      { date: "2026-10-14", site: "Superior de Dia" as const, officer_name: "MAJ NOVA", phone: "5596991112222" },
      { date: "2026-10-14", site: "1º GBM" as const, officer_name: "CAP NOVO", phone: "5596993334444" },
    ];
    expect(officerChoicesForShift("1º GBM", "2026-10-14T12:00:00Z", [], newDuties)).toEqual([
      { officer_name: "CAP NOVO", phone: "5596993334444", source: "roster" },
      { officer_name: "MAJ NOVA", phone: "5596991112222", source: "roster-superior" },
    ]);
  });
});
