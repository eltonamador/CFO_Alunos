import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EvaluationForm } from "./EvaluationForm";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./evaluationActions", () => ({ saveEvaluation: vi.fn() }));
describe("ficha com Insuficiente", () => {
  it("exige fato e orientação e mostra aviso de segurança para I", () => {
    render(<EvaluationForm mode="digital" activityName="USB — APH" />);
    fireEvent.change(screen.getByLabelText("2. Segurança e limites de atuação"), {
      target: { value: "insuficiente" },
    });
    expect(screen.getByLabelText("Fato observado — obrigatório para R ou I")).toBeRequired();
    expect(screen.getByLabelText("Orientação ou providência adotada — obrigatório")).toBeRequired();
    expect(screen.getByText(/comunique a Coordenação/)).toBeInTheDocument();
    expect(screen.queryByText(/I = 0|10 pontos|Nota do plantão/)).not.toBeInTheDocument();
  });
  it("permite transcrever o modelo antigo sem inserir I nem fato que não constava nele", () => {
    render(<EvaluationForm mode="papel" activityName="AR — Salvamento" />);
    fireEvent.change(screen.getByLabelText("Modelo da ficha recebida"), { target: { value: "2" } });
    expect(screen.queryAllByRole("option", { name: "Insuficiente" })).toHaveLength(0);
    expect(screen.queryByLabelText(/Fato observado/)).not.toBeInTheDocument();
  });
});
