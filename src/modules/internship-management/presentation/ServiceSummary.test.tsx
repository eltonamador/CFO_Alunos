import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ServiceSummary } from "./ServiceSummary";

describe("resumo do serviço", () => {
  it("distingue a jornada prevista dos pontos, com virada de dia em Belém", () => {
    render(
      <ServiceSummary
        startsAt="2026-10-04T10:45:00Z"
        endsAt="2026-10-05T10:45:00Z"
        plannedMinutes={1440}
        supervisor="Cap. Exemplo"
        service={{
          siteName: "5º GBM",
          activityName: "AR · Salvamento",
          resourceName: "AR 5",
          vehiclePrefix: "AR-123",
          entryAt: "2026-10-04T10:40:00Z",
          exitAt: "2026-10-05T08:41:00Z",
        }}
      />,
    );
    expect(screen.getByRole("region", { name: "Resumo do serviço" })).toHaveTextContent(
      "24 h 00 min",
    );
    expect(screen.getByText("5º GBM")).toBeInTheDocument();
    expect(screen.getByText("AR-123")).toBeInTheDocument();
    expect(screen.getByText(/04\/10\/2026, 07:45/)).toBeInTheDocument();
    expect(screen.getByText(/05\/10\/2026, 05:41/)).toBeInTheDocument();
  });
  it("mostra o posto de praia e explicita a ausência de ponto", () => {
    render(
      <ServiceSummary
        startsAt="2026-10-04T11:00:00Z"
        endsAt="2026-10-04T20:00:00Z"
        plannedMinutes={540}
        service={{
          siteName: "Praia da Fazendinha",
          activityName: "Serviço de praia · Guarda-vidas",
          resourceName: "Posto GV",
        }}
      />,
    );
    expect(screen.getByText("Posto GV")).toBeInTheDocument();
    expect(screen.getByText("Sem ponto de entrada")).toBeInTheDocument();
    expect(screen.getByText("Sem ponto de saída")).toBeInTheDocument();
    expect(screen.getByText("9 h 00 min")).toBeInTheDocument();
  });
});
