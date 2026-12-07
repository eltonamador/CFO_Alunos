import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { SubstitutionForm } from "./SubstitutionForm";
import { previewChangeImpactAction } from "./changeImpactActions";
import { incompleteChangeImpact } from "../domain/changeImpact";
vi.mock("./actions", () => ({
  replaceInternshipCadetFromAgendaAction: "/replace",
  substituteInternshipAssignmentAction: "/substitute",
}));
vi.mock("./changeImpactActions", () => ({ previewChangeImpactAction: vi.fn() }));
const props = {
  assignmentId: "source",
  studentId: "a",
  startsAt: "2026-10-23T18:00:00-03:00",
  endsAt: "2026-10-24T06:00:00-03:00",
  requiresApproval: true,
  cadets: [
    { id: "a", war_name: "CAXIAS", student_number: 6 },
    { id: "b", war_name: "RIVALDO", student_number: 1 },
    { id: "c", war_name: "OUTRO", student_number: 2 },
  ],
};
const ready = { ...incompleteChangeImpact(), complete: true, issues: [], fingerprint: "fresh" };
beforeEach(() => {
  vi.clearAllMocks();
});

it("reabrir a conferência exige nova leitura, sem reaproveitar a autorização anterior", async () => {
  vi.mocked(previewChangeImpactAction)
    .mockResolvedValueOnce(ready)
    .mockResolvedValueOnce(incompleteChangeImpact());
  render(<SubstitutionForm {...props} />);
  fireEvent.click(screen.getByText("Substituir cadete neste plantão"));
  fireEvent.change(screen.getByLabelText("Quem entra neste plantão"), { target: { value: "b" } });
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Solicitar substituição para homologação" }),
    ).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByText("Substituir cadete neste plantão"));
  expect(
    screen.getByRole("button", { name: "Solicitar substituição para homologação" }),
  ).toBeDisabled();
  await screen.findByText(/Conferência incompleta/);
  expect(previewChangeImpactAction).toHaveBeenCalledTimes(2);
});

it("explica saída, entrada, virada de dia e dias inteiros de impedimento", async () => {
  vi.mocked(previewChangeImpactAction).mockResolvedValue({
    ...ready,
    requiresJustification: true,
    issues: [
      {
        severity: "warning",
        code: "equity",
        message: "Transfere horas de menor para maior carga.",
      },
    ],
  });
  render(<SubstitutionForm {...props} impediment={{ shiftDate: "2026-10-23", modality: "usb" }} />);
  fireEvent.click(screen.getByText("Substituir cadete neste plantão"));
  expect(screen.getByText(/Quem sai:/)).toHaveTextContent("CAXIAS");
  expect(screen.getByText(/Quem sai:/).parentElement).toHaveTextContent("24/10/2026, 06:00");
  expect(screen.getByText(/não recebe outro plantão/)).toBeInTheDocument();
  expect(screen.getByLabelText("Último dia inteiro de impedimento de CAXIAS")).toHaveValue(
    "2026-10-24",
  );
  expect(
    screen.getByRole("button", { name: "Solicitar substituição para homologação" }),
  ).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Quem entra neste plantão"), { target: { value: "b" } });
  await screen.findByText(/Transfere horas/);
  expect(previewChangeImpactAction).toHaveBeenCalledWith({
    assignmentId: "source",
    newStudentId: "b",
    impedimentUntil: "2026-10-24",
  });
  expect(screen.getByLabelText("Justificativa para prosseguir apesar dos alertas")).toBeRequired();
  expect(
    screen.getByRole("button", { name: "Solicitar substituição para homologação" }),
  ).toBeEnabled();
});

it("não aceita resposta atrasada do candidato anterior nem envia com consulta incompleta", async () => {
  let resolveOld!: (value: typeof ready) => void;
  vi.mocked(previewChangeImpactAction)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
    )
    .mockResolvedValueOnce(incompleteChangeImpact());
  render(<SubstitutionForm {...props} />);
  fireEvent.click(screen.getByText("Substituir cadete neste plantão"));
  fireEvent.change(screen.getByLabelText("Quem entra neste plantão"), { target: { value: "b" } });
  await waitFor(() => expect(previewChangeImpactAction).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByLabelText("Quem entra neste plantão"), { target: { value: "c" } });
  await act(async () => resolveOld(ready));
  expect(
    screen.getByRole("button", { name: "Solicitar substituição para homologação" }),
  ).toBeDisabled();
  await screen.findByText(/Conferência incompleta/);
  expect(
    screen.getByRole("button", { name: "Solicitar substituição para homologação" }),
  ).toBeDisabled();
});

it("recalcula quando muda o período do impedimento", async () => {
  vi.mocked(previewChangeImpactAction).mockResolvedValue(ready);
  render(<SubstitutionForm {...props} impediment={{ shiftDate: "2026-10-23", modality: "usb" }} />);
  fireEvent.click(screen.getByText("Substituir cadete neste plantão"));
  fireEvent.change(screen.getByLabelText("Quem entra neste plantão"), { target: { value: "b" } });
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Solicitar substituição para homologação" }),
    ).toBeEnabled(),
  );
  fireEvent.change(screen.getByLabelText("Último dia inteiro de impedimento de CAXIAS"), {
    target: { value: "2026-10-25" },
  });
  expect(
    screen.getByRole("button", { name: "Solicitar substituição para homologação" }),
  ).toBeDisabled();
  await waitFor(() =>
    expect(previewChangeImpactAction).toHaveBeenLastCalledWith({
      assignmentId: "source",
      newStudentId: "b",
      impedimentUntil: "2026-10-25",
    }),
  );
});
