import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { IndividualCancellationForm } from "./IndividualCancellationForm";
import { requestIndividualInternshipCancellation } from "./cancellationActions";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("./cancellationActions", () => ({ requestIndividualInternshipCancellation: vi.fn() }));
const props = {
  assignmentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  studentId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  startsAt: "2026-10-18T10:00:00-03:00",
  endsAt: "2026-10-18T18:00:00-03:00",
  now: "2026-10-18T12:00:00-03:00",
};
beforeEach(() => vi.clearAllMocks());
function fill() {
  fireEvent.click(screen.getByText("Solicitar cancelamento individual"));
  fireEvent.change(screen.getByLabelText("Justificativa do cancelamento individual"), {
    target: { value: "Suspensão por força maior" },
  });
}
it("solicita somente a participação escolhida, sem confirmação direta", async () => {
  vi.mocked(requestIndividualInternshipCancellation).mockResolvedValue({ requestId: "request" });
  render(<IndividualCancellationForm {...props} />);
  fill();
  expect(screen.getByLabelText("Categoria do motivo")).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Confirmar cancelamento" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Enviar solicitação para homologação" }));
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(requestIndividualInternshipCancellation).toHaveBeenCalledWith({
    assignmentId: props.assignmentId,
    expectedStudentId: props.studentId,
    expectedStartsAt: props.startsAt,
    expectedEndsAt: props.endsAt,
    reasonKind: "forca_maior",
    reason: "Suspensão por força maior",
  });
  expect(screen.getByRole("status")).toHaveTextContent("A escala permanece vigente");
});
it("permite outro motivo antes do início e exige justificativa", () => {
  render(<IndividualCancellationForm {...props} now="2026-10-17T12:00:00-03:00" />);
  fireEvent.click(screen.getByText("Solicitar cancelamento individual"));
  expect(screen.getByLabelText("Categoria do motivo")).toBeEnabled();
  fireEvent.change(screen.getByLabelText("Categoria do motivo"), { target: { value: "outro" } });
  expect(screen.getByRole("button")).toBeDisabled();
});
it("explica bloqueios do servidor e mantém a justificativa", async () => {
  vi.mocked(requestIndividualInternshipCancellation).mockResolvedValue({
    error: "Há evidência de execução.",
  });
  render(<IndividualCancellationForm {...props} />);
  fill();
  fireEvent.click(screen.getByRole("button"));
  expect(await screen.findByRole("alert")).toHaveTextContent("evidência de execução");
  expect(refresh).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Justificativa do cancelamento individual")).toHaveValue(
    "Suspensão por força maior",
  );
});
it("não oferece solicitação para dias anteriores, inclusive plantão que atravessa a noite", () => {
  const { container } = render(
    <IndividualCancellationForm {...props} startsAt="2026-10-17T18:00:00-03:00" />,
  );
  expect(container).toBeEmptyDOMElement();
});
it("impede reenvio quando há solicitação pendente", () => {
  render(<IndividualCancellationForm {...props} pending />);
  expect(screen.getByRole("status")).toHaveTextContent("aguardando homologação");
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
