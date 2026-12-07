import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { DispenseAssignmentForm } from "./DispenseAssignmentForm";
import { dispenseInternshipAssignment } from "./cancellationActions";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("./cancellationActions", () => ({ dispenseInternshipAssignment: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

it("informa zero horas e registra a dispensa sem acionar avaliação", async () => {
  vi.mocked(dispenseInternshipAssignment).mockResolvedValue({ success: true });
  render(<DispenseAssignmentForm assignmentId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" />);

  fireEvent.click(screen.getByText("Registrar dispensa do plantão"));
  fireEvent.click(screen.getByRole("button", { name: /Confirmar dispensa/ }));

  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(dispenseInternshipAssignment).toHaveBeenCalledWith("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
  expect(screen.getByRole("status")).toHaveTextContent("Nenhuma hora foi computada");
});

it("mantém a tela e apresenta a recusa do banco quando já há execução", async () => {
  vi.mocked(dispenseInternshipAssignment).mockResolvedValue({
    error: "Há registro de execução ou avaliação.",
  });
  render(<DispenseAssignmentForm assignmentId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" />);

  fireEvent.click(screen.getByText("Registrar dispensa do plantão"));
  fireEvent.click(screen.getByRole("button", { name: /Confirmar dispensa/ }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Há registro de execução");
  expect(refresh).not.toHaveBeenCalled();
});
