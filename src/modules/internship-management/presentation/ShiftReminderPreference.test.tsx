import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./cadetActions", () => ({
  saveShiftReminderAction: vi.fn(),
  disableShiftReminderAction: vi.fn(),
}));
vi.mock("@/components/app/PushNotificationControl", () => ({
  PushNotificationControl: () => <p>Controle de notificações</p>,
}));
import { ShiftReminderPreference } from "./ShiftReminderPreference";

describe("lembrete dos plantões", () => {
  it("abre em destaque, com 2 horas sugeridas, quando ainda não foi configurado", () => {
    const { container } = render(<ShiftReminderPreference leadMinutes={null} />);
    const card = container.querySelector("details")!;
    expect(card).toHaveAttribute("open");
    expect(card).toHaveClass("border-primary");
    expect(screen.getByText(/Novo: seja avisado antes de cada plantão/)).toBeInTheDocument();
    expect(screen.getByText(/Lembrete dos plantões · desativado/)).toBeInTheDocument();
    expect(screen.getByLabelText("Horas")).toHaveValue(2);
    expect(screen.queryByRole("button", { name: "Desativar lembrete" })).not.toBeInTheDocument();
  });

  it("fica recolhido e mostra a antecedência escolhida depois de configurado", () => {
    const { container } = render(<ShiftReminderPreference leadMinutes={1590} />);
    const card = container.querySelector("details")!;
    expect(card).not.toHaveAttribute("open");
    expect(card).not.toHaveClass("border-primary");
    expect(
      screen.getByText(/Lembrete dos plantões · 1 dia, 2 horas e 30 minutos antes/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Novo:/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Dias")).toHaveValue(1);
    expect(screen.getByLabelText("Minutos")).toHaveValue(30);
    expect(screen.getByRole("button", { name: "Desativar lembrete" })).toBeInTheDocument();
  });
});
