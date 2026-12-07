import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BorisInternshipDemo } from "./BorisInternshipDemo";

vi.mock("@/components/app/internship/OfficerDutyToday", () => ({
  OfficerDutyToday: () => <p>Consulta real de oficiais</p>,
}));
vi.mock("./pointActions", () => ({ recordInternshipPoint: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("visão fictícia do Boris", () => {
  it("exibe os estados do aluno e mantém ações reais indisponíveis", () => {
    render(<BorisInternshipDemo now={new Date("2026-10-15T15:00:00Z")} />);
    expect(
      screen.getByText(/Os plantões, pontos, horas e avaliações abaixo são fictícios/),
    ).toBeInTheDocument();
    expect(screen.getByText("Plantão futuro")).toBeInTheDocument();
    expect(screen.getByText("Plantão em andamento")).toBeInTheDocument();
    expect(screen.getByText("Avaliação recebida · homologação pendente")).toBeInTheDocument();
    expect(screen.getByText("Saída antecipada · avaliação devolvida")).toBeInTheDocument();
    expect(screen.getByText("Plantão homologado · avaliação liberada")).toBeInTheDocument();
    expect(screen.getByText("32 h 00 min / 250 h 00 min")).toBeInTheDocument();
    screen
      .getAllByRole("button", { name: /Registrar .* com GPS/ })
      .forEach((button) => expect(button).toBeDisabled());
    screen
      .getAllByRole("button", { name: /Gerar link e copiar/ })
      .forEach((button) => expect(button).toBeDisabled());
    expect(
      screen.queryByRole("link", { name: /WhatsApp|Registrar ocorrência/i }),
    ).not.toBeInTheDocument();
  });
});
