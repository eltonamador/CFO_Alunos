import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ModalityCoverageSummary } from "./ModalityCoverageSummary";
import type { WeeklyContext, WeeklyChoice } from "../domain/weeklyPlanning";

it("distingue AR de guarda-vida e mostra quem permanece sem oportunidade", () => {
  const context: WeeklyContext = {
    cadets: [{ id: "s", war_name: "Cadete", student_number: 12 }],
    assignments: [],
    commitments: [],
    slots: [],
    timezone: "America/Belem",
    coverageAsOf: "2026-10-16T13:00:00Z",
    coverageNeeds: [
      { studentId: "s", activityCode: "ar" },
      { studentId: "s", activityCode: "guarda_vida" },
    ],
  };
  const plan: WeeklyChoice[] = [
    {
      studentId: "s",
      error: null,
      candidates: [],
      slot: {
        id: "beach",
        date: "2026-10-24",
        startsAt: "2026-10-24T13:00:00Z",
        endsAt: "2026-10-24T21:00:00Z",
        templateCode: "GUARDA-VIDA",
        siteId: "beach",
        siteName: "Praia",
        blocked: {},
      },
    },
  ];
  render(<ModalityCoverageSummary context={context} plan={plan} />);
  expect(screen.getByText("Praia:").parentElement).toHaveTextContent(
    "1 contemplado(s) nesta prévia",
  );
  expect(screen.getByText("AR:").parentElement).toHaveTextContent("0 contemplado(s) nesta prévia");
  expect(screen.getByText(/Ainda sem oportunidade prevista/)).toHaveTextContent("12 · Cadete");
});
