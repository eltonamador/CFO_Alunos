import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OFFICER_DUTIES, OFFICER_ROSTER_DATES, OFFICER_ROSTER_SOURCE, belemDate, featuredOfficerDate } from "@/modules/internship-management/domain/officerDutyRoster";
import { OfficerDutyCard } from "./OfficerDutyToday";

function renderFor(value: string) {
  const now = new Date(value);
  render(<OfficerDutyCard now={now} roster={{
    source: OFFICER_ROSTER_SOURCE,
    from: OFFICER_ROSTER_DATES.from,
    to: OFFICER_ROSTER_DATES.to,
    duties: [...OFFICER_DUTIES],
    featuredDate: featuredOfficerDate(belemDate(now)),
  }} />);
}

describe("consulta rápida dos oficiais", () => {
  it("mostra o Superior e os três GBMs, distinguindo o subtenente", () => {
    renderFor("2026-10-07T12:00:00Z");
    expect(screen.getAllByText("TEN CEL FERREIRA")).toHaveLength(2);
    expect(screen.getAllByText("2º TEN MARCEL")).toHaveLength(2);
    expect(screen.getAllByText("2º TEN ALBERTO")).toHaveLength(3);
    expect(screen.getAllByText("SUBTEN DAMASCENO")).toHaveLength(3);
    expect(screen.getAllByText(/não é oficial/)).toHaveLength(3);
    expect(screen.getByText(/Pode haver substituições/)).toBeInTheDocument();
  });

  it("destaca o próximo dia quando a escala ainda não começou", () => {
    renderFor("2026-10-06T12:00:00Z");
    expect(screen.getByText(/Próximo dia da escala · 07\/10/)).toBeInTheDocument();
    expect(screen.getAllByText("TEN CEL FERREIRA")).toHaveLength(2);
  });

  it("mantém a tabela acessível quando a escala terminou", () => {
    renderFor("2026-10-14T12:00:00Z");
    expect(screen.getByText(/Não há escala DOP vigente para hoje/)).toBeInTheDocument();
    expect(screen.getByText(/Ver a escala completa de 07\/10 a 13\/10/)).toBeInTheDocument();
  });
});
