import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { CancelInternshipPanel } from "./CancelInternshipPanel";

const mocks = vi.hoisted(() => ({ preview: vi.fn(), cancel: vi.fn(), refresh: vi.fn() }));
vi.mock("./cancellationActions", () => ({
  previewInternshipCancellation: mocks.preview,
  requestInternshipCancellation: mocks.cancel,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

const rows = [
  {
    assignmentId: "assignment-1",
    shiftId: "shift-1",
    studentId: "student-1",
    studentNumber: 2,
    warName: "Ian Lima",
    siteName: "1º GBM",
    activityName: "AR",
    startsAt: "2026-10-10T18:00:00-03:00",
    endsAt: "2026-10-11T06:00:00-03:00",
    plannedMinutes: 720,
  },
  {
    assignmentId: "assignment-2",
    shiftId: "shift-2",
    studentId: "student-2",
    studentNumber: 17,
    warName: "Sales",
    siteName: "2º GBM",
    activityName: "APH",
    startsAt: "2026-10-10T08:00:00-03:00",
    endsAt: "2026-10-10T20:00:00-03:00",
    plannedMinutes: 720,
  },
];
const expectedShifts = rows.map((row) => ({
  id: row.shiftId,
  starts_at: row.startsAt,
  ends_at: row.endsAt,
}));
const preview = {
  rows,
  shiftIds: ["shift-1", "shift-2"],
  assignmentIds: ["assignment-1", "assignment-2"],
  cadetCount: 2,
  expectedShifts,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-10-10T12:00:00-03:00"));
  mocks.preview.mockResolvedValue({ preview });
  mocks.cancel.mockResolvedValue({ requestId: "request-1" });
});

function openPanel() {
  render(<CancelInternshipPanel programId="program" />);
  fireEvent.click(screen.getByText("Solicitar cancelamento de GBM ou praia"));
}

async function review() {
  openPanel();
  fireEvent.click(screen.getByRole("button", { name: "Conferir escalas para cancelar" }));
  return screen.findByRole("button", {
    name: "Enviar cancelamento de 2 plantões de GBM para homologação",
  });
}

function enterReason() {
  fireEvent.change(screen.getByLabelText("Justificativa do cancelamento"), {
    target: { value: "  Cancelamento por ajuste da escala.  " },
  });
}

it("mostra cadetes, serviços, horários entre dias e totais antes de permitir a confirmação", async () => {
  const confirmation = await review();
  expect(screen.getByText("02 · Ian Lima")).toBeVisible();
  expect(screen.getByText("17 · Sales")).toBeVisible();
  expect(screen.getByText("AR · 1º GBM")).toBeVisible();
  expect(screen.getByText(/10\/10\/2026, 18:00 → 11\/10\/2026, 06:00/)).toBeVisible();
  expect(screen.getByText("2 plantões · 2 participações · 2 cadetes")).toBeVisible();
  expect(screen.getByLabelText("Justificativa do cancelamento")).toHaveValue("");
  expect(confirmation).toBeDisabled();
  expect(mocks.cancel).not.toHaveBeenCalled();
  enterReason();
  expect(confirmation).toBeEnabled();
  expect(mocks.cancel).not.toHaveBeenCalled();
  fireEvent.click(confirmation);
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Solicitação enviada para homologação",
  );
  expect(mocks.cancel).toHaveBeenCalledOnce();
  expect(mocks.cancel).toHaveBeenCalledWith({
    programId: "program",
    shiftIds: preview.shiftIds,
    assignmentIds: preview.assignmentIds,
    expectedShifts,
    reasonKind: "forca_maior",
    reason: "Cancelamento por ajuste da escala.",
  });
  expect(mocks.refresh).toHaveBeenCalledOnce();
});

it("confere praia com as datas escolhidas e exige confirmação com o serviço correto", async () => {
  openPanel();
  fireEvent.change(screen.getByLabelText("Serviço a cancelar"), { target: { value: "praia" } });
  fireEvent.change(screen.getByLabelText("Início do período para cancelar"), {
    target: { value: "2026-10-17" },
  });
  fireEvent.change(screen.getByLabelText("Fim do período para cancelar"), {
    target: { value: "2026-10-18" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Conferir escalas para cancelar" }));
  await screen.findByRole("button", {
    name: "Enviar cancelamento de 2 plantões de praia para homologação",
  });
  expect(mocks.preview).toHaveBeenCalledOnce();
  expect(mocks.preview).toHaveBeenCalledWith({
    programId: "program",
    start: "2026-10-17",
    end: "2026-10-18",
    service: "praia",
  });
  expect(mocks.cancel).not.toHaveBeenCalled();
});

it.each([
  ["Início do período para cancelar", "2026-10-17"],
  ["Fim do período para cancelar", "2026-10-18"],
  ["Serviço a cancelar", "praia"],
])("alterar %s invalida a lista conferida", async (label, value) => {
  await review();
  enterReason();
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
  expect(screen.queryByRole("button", { name: /Enviar cancelamento/ })).not.toBeInTheDocument();
  expect(
    screen.queryByRole("list", { name: "Participações que serão canceladas" }),
  ).not.toBeInTheDocument();
  expect(mocks.cancel).not.toHaveBeenCalled();
});

it("lista vazia não oferece cancelamento", async () => {
  mocks.preview.mockResolvedValue({
    preview: { rows: [], shiftIds: [], assignmentIds: [], cadetCount: 0, expectedShifts: [] },
  });
  openPanel();
  fireEvent.click(screen.getByRole("button", { name: "Conferir escalas para cancelar" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Nenhum plantão sem execução");
  expect(screen.queryByRole("button", { name: /Enviar cancelamento/ })).not.toBeInTheDocument();
  expect(mocks.cancel).not.toHaveBeenCalled();
});

it("conflito no lote invalida a lista e informa o erro sem mostrar sucesso", async () => {
  mocks.cancel.mockResolvedValue({ error: "A escala mudou. Confira novamente." });
  const confirmation = await review();
  enterReason();
  fireEvent.click(confirmation);
  expect(await screen.findByRole("alert")).toHaveTextContent("A escala mudou");
  expect(screen.queryByRole("button", { name: /Enviar cancelamento/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it("falha de comunicação após confirmar exige nova conferência", async () => {
  mocks.cancel.mockRejectedValue(new Error("Falha de rede"));
  const confirmation = await review();
  enterReason();
  fireEvent.click(confirmation);
  expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível confirmar o pedido");
  expect(screen.queryByRole("button", { name: /Enviar cancelamento/ })).not.toBeInTheDocument();
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it("erro na conferência não oferece confirmação", async () => {
  mocks.preview.mockResolvedValue({ error: "Acesso restrito à administração do estágio." });
  openPanel();
  fireEvent.click(screen.getByRole("button", { name: "Conferir escalas para cancelar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Acesso restrito");
  expect(screen.queryByRole("button", { name: /Enviar cancelamento/ })).not.toBeInTheDocument();
  expect(mocks.cancel).not.toHaveBeenCalled();
});
