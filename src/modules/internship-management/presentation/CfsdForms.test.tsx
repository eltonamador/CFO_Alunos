import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vitest";
vi.mock("react-dom", async (original) => ({
  ...((await original()) as object),
  useFormStatus: () => ({ pending: false }),
}));
vi.mock("./cfsdActions", () => ({
  createCfsdActivity: vi.fn(),
  createCfsdTurn: vi.fn(),
  decideCfsdTurn: vi.fn(),
  homologateCfsd: vi.fn(),
}));
vi.mock("./cfsdAbmActions", () => ({ homologateCfsdAbm: vi.fn() }));
import { CfsdTurnForm, CfsdHomologationForm, CfsdTurnDecisionForm } from "./CfsdForms";
import { parseCfsdTurn, parseCfsdHomologation, parseCfsdDecision } from "../application/cfsd";
const id = "11111111-1111-4111-8111-111111111111";
const request = "22222222-2222-4222-8222-222222222222";
const activity = {
  id,
  title: "Semana Zero",
  location: "Academia",
  startsAt: "2026-10-26T03:00:00Z",
  endsAt: "2026-11-02T03:00:00Z",
  documentReference: "Ordem 123",
  supervisor: "Cap. Exemplo",
};
const participant = {
  id,
  studentId: request,
  name: "Gabriel",
  number: 1,
  status: "prevista",
  record: null,
};
const turn = {
  id,
  activityId: id,
  mission: "Apoio",
  startsAt: "2026-10-30T21:00:00Z",
  endsAt: "2026-10-31T09:00:00Z",
  plannedMinutes: 720,
  status: "publicado",
  participants: [participant],
};
it("preenche um turno de madrugada e exige a conferência do PDF vinculado", () => {
  const { container } = render(
    <CfsdTurnForm
      activity={activity}
      requestId={request}
      cadets={[{ id: request, war_name: "Gabriel", student_number: 1 }]}
      sources={[
        {
          id,
          studentId: request,
          date: "2026-10-30",
          function: "Apoio ao CFSD",
          start: null,
          end: null,
        },
      ]}
    />,
  );
  fireEvent.change(screen.getByLabelText("Missão do turno"), {
    target: { value: "Acompanhamento da turma T5" },
  });
  fireEvent.change(screen.getByLabelText("Início do turno"), {
    target: { value: "2026-10-30T18:00" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Completar 12h" }));
  expect(screen.getByLabelText("Término do turno")).toHaveValue("2026-10-31T06:00");
  fireEvent.click(screen.getByRole("checkbox", { name: "1 · Gabriel" }));
  fireEvent.change(
    screen.getByRole("combobox", { name: "Mesmo compromisso em escala PDF (opcional)" }),
    { target: { value: id } },
  );
  expect(parseCfsdTurn(new FormData(container.querySelector("form")!))).toBeNull();
  fireEvent.click(screen.getByRole("checkbox", { name: /Conferi o PDF/ }));
  expect(parseCfsdTurn(new FormData(container.querySelector("form")!))?.p_source_links).toEqual([
    { studentId: request, assignmentId: id, confirmed: true },
  ]);
  expect(screen.getByRole("button", { name: "Salvar turno em rascunho" })).toBeInTheDocument();
});
it("a homologação parcial recalcula os minutos e falta muda o crédito para zero", () => {
  const { container } = render(
    <CfsdHomologationForm turn={turn} participant={participant} supervisor="Cap. Exemplo" />,
  );
  fireEvent.change(screen.getByRole("combobox", { name: "Presença" }), {
    target: { value: "parcial" },
  });
  fireEvent.change(screen.getByLabelText("Início efetivamente cumprido"), {
    target: { value: "2026-10-30T20:00" },
  });
  expect(screen.getByLabelText("Horas a homologar")).toHaveValue(10);
  fireEvent.change(screen.getByLabelText("Referência do atesto de execução"), {
    target: { value: "Atesto 123/2026" },
  });
  expect(
    parseCfsdHomologation(
      new FormData(container.querySelector("form")!),
      Date.parse("2026-11-14T12:00:00Z"),
    )?.p_approved_minutes,
  ).toBe(600);
  fireEvent.change(screen.getByRole("combobox", { name: "Presença" }), {
    target: { value: "falta" },
  });
  expect(screen.getByLabelText("Horas a homologar")).toHaveValue(0);
  expect(screen.getByLabelText("Início efetivamente cumprido")).toBeDisabled();
});
it("confirmação do rascunho exige uma ação expressa", () => {
  const { container } = render(<CfsdTurnDecisionForm turnId={id} />);
  expect(parseCfsdDecision(new FormData(container.querySelector("form")!))).toBeNull();
  fireEvent.click(screen.getByRole("checkbox", { name: /Conferi missão/ }));
  expect(parseCfsdDecision(new FormData(container.querySelector("form")!))?.p_expected_status).toBe(
    "rascunho",
  );
});
