import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
const refresh = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push }) }));
vi.mock("./evaluationActions", () => ({ reviewEvaluation: vi.fn() }));
vi.mock("./actions", () => ({ homologateInternshipAction: vi.fn() }));
import { EvaluationReview } from "./EvaluationReview";
import { reviewEvaluation } from "./evaluationActions";

const mockedReviewEvaluation = vi.mocked(reviewEvaluation);

beforeEach(() => {
  refresh.mockReset();
  push.mockReset();
  mockedReviewEvaluation.mockReset();
});

describe("conferência da avaliação", () => {
  const homologation = {
    assignmentId: "plantao",
    studentId: "cadete",
    startsAt: "2026-09-20T11:00:00Z",
    endsAt: "2026-09-20T23:00:00Z",
    plannedMinutes: 720,
    supervisor: "Cap. Silva",
    evaluationReference: "Avaliação digital avaliacao · versão 1",
    now: "2026-10-05T12:00:00Z",
  };
  it("preenche oficial, telefone, conferência e jornada para concluir em um clique", async () => {
    mockedReviewEvaluation.mockResolvedValue({ success: true });
    const { container } = render(
      <EvaluationReview
        id="avaliacao"
        assignmentId="plantao"
        needsWhatsApp
        evaluatorName="Cap. Silva"
        recipientName="Cap. Silva"
        recipientContact="+55 (96) 99999-9999"
        homologation={homologation}
      />,
    );
    expect(screen.getByLabelText("O que deseja fazer?")).toHaveValue("liberar_homologar");
    expect(screen.getByRole("checkbox", { name: /Conferi o protocolo/ })).toBeChecked();
    expect(screen.getByLabelText("Celular que enviou a confirmação")).toHaveValue("999999999");
    expect(screen.getByLabelText("Oficial responsável identificado após o serviço")).toHaveValue(
      "Cap. Silva",
    );
    expect(screen.getByLabelText(/Referência da avaliação ou ficha física/)).toHaveAttribute(
      "readonly",
    );
    expect(container.querySelectorAll("form")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Liberar avaliação e homologar horas" }));
    await waitFor(() => expect(mockedReviewEvaluation).toHaveBeenCalledOnce());
    const submitted = mockedReviewEvaluation.mock.calls[0]![0];
    expect(submitted.get("decision")).toBe("liberada");
    expect(submitted.get("homologate")).toBe("on");
    expect(submitted.getAll("assignmentId")).toEqual(["plantao"]);
    expect(submitted.get("approvedHours")).toBe("12");
    expect(submitted.get("identityConfirmed")).toBe("on");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Avaliação liberada e horas homologadas.",
    );
    expect(push).toHaveBeenCalledWith(
      "/coordenacao/estagio?carga=pendencias&aposRevisao=cadete#cadetes",
    );
  });
  it("permite liberar apenas a avaliação sem enviar dados de homologação", async () => {
    mockedReviewEvaluation.mockResolvedValue({ success: true });
    render(
      <EvaluationReview
        id="avaliacao"
        assignmentId="plantao"
        needsWhatsApp={false}
        homologation={homologation}
      />,
    );
    fireEvent.change(screen.getByLabelText("O que deseja fazer?"), {
      target: { value: "liberada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar e liberar avaliação" }));
    await waitFor(() => expect(mockedReviewEvaluation).toHaveBeenCalledOnce());
    expect(mockedReviewEvaluation.mock.calls[0]![0].get("homologate")).toBeNull();
    expect(screen.queryByLabelText("Horas a homologar")).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
  it("permanece na ficha quando a homologação não é salva", async () => {
    mockedReviewEvaluation.mockResolvedValue({ error: "Não foi possível liberar e homologar." });
    render(
      <EvaluationReview
        id="avaliacao"
        assignmentId="plantao"
        needsWhatsApp={false}
        homologation={homologation}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Liberar avaliação e homologar horas" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Não foi possível liberar e homologar.",
    );
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Liberar avaliação e homologar horas" })).toBeEnabled();
  });
  it("bloqueia cliques repetidos enquanto a confirmação é salva", async () => {
    let finish!: (result: { success: boolean }) => void;
    mockedReviewEvaluation.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    render(
      <EvaluationReview
        id="avaliacao"
        assignmentId="plantao"
        needsWhatsApp={false}
        homologation={homologation}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Liberar avaliação e homologar horas" }));
    expect(screen.getByRole("button", { name: "Salvando…" })).toBeDisabled();
    finish({ success: true });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Avaliação liberada e horas homologadas."));
    expect(refresh).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("button", { name: "Liberar avaliação e homologar horas" }),
    ).toBeDisabled();
  });
  it("oferece somente liberação durante a jornada sem saída antecipada", () => {
    render(
      <EvaluationReview
        id="avaliacao"
        assignmentId="plantao"
        needsWhatsApp={false}
        homologation={{ ...homologation, now: "2026-09-20T18:00:00Z" }}
      />,
    );
    expect(
      screen.queryByRole("option", { name: "Liberar avaliação e homologar horas" }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("O que deseja fazer?")).toHaveValue("liberada");
  });
  it("exige analisar e justificar uma saída antecipada na mesma confirmação", () => {
    render(
      <EvaluationReview
        id="avaliacao"
        assignmentId="plantao"
        needsWhatsApp={false}
        homologation={{
          ...homologation,
          earlyExitAt: "2026-09-20T18:00:00Z",
          earlyExitReason: "Instrução na ABM",
        }}
      />,
    );
    expect(screen.getByLabelText("Saída antecipada informada pelo cadete")).toBeDisabled();
    expect(screen.getByLabelText("Justificativa da decisão")).toBeRequired();
    expect(screen.getByLabelText("Horas a homologar")).toHaveValue(12);
  });
  it("pede só os nove dígitos do celular do DDD 96 e permite outro DDD", () => {
    render(<EvaluationReview id="avaliacao" assignmentId="plantao" needsWhatsApp />);
    fireEvent.change(screen.getByLabelText("O que deseja fazer?"), {
      target: { value: "liberada" },
    });
    const local = screen.getByLabelText("Celular que enviou a confirmação") as HTMLInputElement;
    expect(local.pattern).toBe("9[0-9]{8}");
    expect(local.maxLength).toBe(9);
    expect(screen.getByText("+55 (96)")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("O oficial usa outro DDD"));
    const other = screen.getByLabelText("Celular que enviou a confirmação") as HTMLInputElement;
    expect(other.pattern).toBe("[0-9]{11}");
    expect(other.maxLength).toBe(11);
  });

  it("exige motivo para solicitar nova avaliação sem pedir telefone", () => {
    render(<EvaluationReview id="avaliacao" assignmentId="plantao" needsWhatsApp />);
    fireEvent.change(screen.getByLabelText("O que deseja fazer?"), {
      target: { value: "devolvida" },
    });
    expect(screen.getByLabelText("Motivo para pedir nova avaliação")).toBeRequired();
    expect(screen.queryByLabelText("Celular que enviou a confirmação")).not.toBeInTheDocument();
  });

  it("sugere o telefone do convite e permite corrigir o remetente", () => {
    render(
      <EvaluationReview
        id="avaliacao"
        assignmentId="plantao"
        needsWhatsApp
        recipientContact="+55 (96) 99999-9999"
      />,
    );
    fireEvent.change(screen.getByLabelText("O que deseja fazer?"), {
      target: { value: "liberada" },
    });
    const input = screen.getByLabelText("Celular que enviou a confirmação") as HTMLInputElement;
    expect(input.value).toBe("999999999");
    fireEvent.change(input, { target: { value: "999999998" } });
    expect(input.value).toBe("999999998");
    expect(screen.getByText(/Contato do convite sugerido/)).toBeInTheDocument();
  });

  it("sugere outro DDD quando o convite traz número de outro estado", () => {
    render(
      <EvaluationReview
        id="avaliacao"
        assignmentId="plantao"
        needsWhatsApp
        recipientContact="+55 (11) 91234-5678"
      />,
    );
    fireEvent.change(screen.getByLabelText("O que deseja fazer?"), {
      target: { value: "liberada" },
    });
    const input = screen.getByLabelText("Celular que enviou a confirmação") as HTMLInputElement;
    expect(input.value).toBe("11912345678");
    expect(input.pattern).toBe("[0-9]{11}");
    expect(screen.getByLabelText("O oficial usa outro DDD")).toBeChecked();
  });

  it("não interpreta os dígitos de um e-mail como celular", () => {
    render(
      <EvaluationReview
        id="avaliacao"
        assignmentId="plantao"
        needsWhatsApp
        recipientContact="oficial991997784@exemplo.com"
      />,
    );
    fireEvent.change(screen.getByLabelText("O que deseja fazer?"), {
      target: { value: "liberada" },
    });
    expect(
      (screen.getByLabelText("Celular que enviou a confirmação") as HTMLInputElement).value,
    ).toBe("");
  });

  it("exibe o erro da ação sem atualizar a página", async () => {
    mockedReviewEvaluation.mockResolvedValue({ error: "Informe o motivo da devolução." });
    render(<EvaluationReview id="avaliacao" assignmentId="plantao" needsWhatsApp={false} />);
    fireEvent.change(screen.getByLabelText("O que deseja fazer?"), {
      target: { value: "devolvida" },
    });
    fireEvent.change(screen.getByLabelText("Motivo para pedir nova avaliação"), {
      target: { value: "x" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pedir nova avaliação" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Informe o motivo da devolução.");
    expect(refresh).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("confirma a decisão sem disparar uma segunda atualização da rota", async () => {
    mockedReviewEvaluation.mockResolvedValue({ success: true });
    render(<EvaluationReview id="avaliacao" assignmentId="plantao" needsWhatsApp={false} />);
    fireEvent.change(screen.getByLabelText("O que deseja fazer?"), {
      target: { value: "devolvida" },
    });
    fireEvent.change(screen.getByLabelText("Motivo para pedir nova avaliação"), {
      target: { value: "Solicitar correção da ficha" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pedir nova avaliação" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Revisão registrada."));
    expect(screen.getByRole("button", { name: "Pedir nova avaliação" })).toBeDisabled();
    expect(refresh).not.toHaveBeenCalled();
  });
});
