import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InternshipProgress } from "./InternshipProgress";

describe("painel de progresso do estágio", () => {
  it("separa avanço do período, horas homologadas e plantões encerrados", () => {
    render(
      <InternshipProgress
        startsOn="2026-09-26"
        endsOn="2026-09-30"
        validatedMinutes={720}
        requiredMinutes={1500}
        plannedMinutes={1440}
        shiftEnds={["2026-09-28T09:00:00Z", "2026-09-29T21:00:00Z"]}
        now={new Date("2026-09-29T18:00:00Z")}
      />,
    );
    expect(screen.getByRole("progressbar", { name: "Período do estágio" })).toHaveAttribute("aria-valuenow", "73");
    expect(screen.getByRole("progressbar", { name: "Horas homologadas para o mínimo" })).toHaveAttribute("aria-valuenow", "48");
    expect(screen.getByText(/1\/2/)).toBeInTheDocument();
    expect(screen.getByText(/Faltam 13 h 00 min/)).toBeInTheDocument();
  });

  it("conta como pendentes apenas serviços encerrados sem decisão, sem subtrair totais", () => {
    render(
      <InternshipProgress
        startsOn="2026-09-01" endsOn="2026-12-01"
        validatedMinutes={11310} requiredMinutes={15000} plannedMinutes={12000}
        shiftEnds={[]} now={new Date("2026-11-21T15:00:00Z")}
        creditEntries={[
          { ends_at: "2026-10-18T21:00:00Z", planned_minutes: 480, homologated: true },
          { ends_at: "2026-11-15T21:00:00Z", planned_minutes: 480, homologated: true },
          { ends_at: "2026-11-20T21:00:00Z", planned_minutes: 720, homologated: false },
          { ends_at: "2026-11-21T21:00:00Z", planned_minutes: 480, homologated: false },
        ]}
      />,
    );
    expect(screen.getByText(/serviço encerrado que aguarda homologação/)).toHaveTextContent("12 h 00 min");
    expect(screen.getByText(/200 h 00 min/).parentElement).toHaveTextContent("previstas no total da escala");
    expect(screen.getByText(/Serviços ainda não encerrados não entram/)).toBeInTheDocument();
  });

  it("informa falha na consulta sem mostrar pendência zero", () => {
    render(<InternshipProgress startsOn="2026-09-01" endsOn="2026-12-01" validatedMinutes={0}
      requiredMinutes={15000} plannedMinutes={0} creditEntries={null} shiftEnds={[]} now={new Date()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Não foi possível consultar as horas pendentes");
  });
});
