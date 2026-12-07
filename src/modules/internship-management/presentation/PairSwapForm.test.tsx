import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PairSwapForm, type PairSwapOption } from "./PairSwapForm";

vi.mock("./useChangeImpact", () => ({ useChangeImpact: () => ({ impact: null, pending: false, ready: true, refresh: () => {} }) }));
vi.mock("./changeApprovalActions", () => ({ requestInternshipPairSwapAction: "/permuta" }));

const gbm: PairSwapOption = {
  assignmentId: "ar", shiftId: "turno-ar", studentId: "a", shiftDate: "2026-10-11",
  cadet: "01 · ALFA", service: "AR", site: "1º GBM",
  activityCode: "ar",
  startsAt: "2026-10-11T06:00:00-03:00", endsAt: "2026-10-12T06:00:00-03:00", minutes: 1440,
};
const gv: PairSwapOption = {
  assignmentId: "gv", shiftId: "turno-gv", studentId: "b", shiftDate: "2026-10-11",
  cadet: "02 · BRAVO", service: "Guarda-vida", site: "Fazendinha",
  activityCode: "guarda_vida",
  startsAt: "2026-10-11T09:30:00-03:00", endsAt: "2026-10-11T18:00:00-03:00", minutes: 510,
};

describe("permuta entre GBM e guarda-vida", () => {
  it("permite escolher GV e mostra horários de destino e diferença exata de minutos", () => {
    render(<PairSwapForm options={[gbm, gv]} initialAssignmentId="ar" />);
    const second = screen.getByLabelText("2. Plantão do outro cadete");
    expect(within(second).getByRole("option", { name: /Guarda-vida/ })).toHaveValue("gv");
    fireEvent.change(second, { target: { value: "gv" } });
    expect(screen.getByText(/01 · ALFA → Guarda-vida/)).toHaveTextContent("11/10/2026 · 09:30–18:00 · 8 h 30 min (−15 h 30 min na carga prevista)");
    expect(screen.getByText(/02 · BRAVO → AR/)).toHaveTextContent("11/10/2026 · 06:00–06:00 de 12/10/2026 · 24 h 00 min (+15 h 30 min na carga prevista)");
    expect(screen.getByRole("button", { name: "Enviar permuta para homologação" })).toBeEnabled();
  });

  it("oferece GBM a quem sai de GV e restringe mesmo cadete e turno", () => {
    render(<PairSwapForm initialAssignmentId="gv" options={[
      gbm, gv,
      { ...gbm, assignmentId: "mesmo-cadete", studentId: "b" },
      { ...gbm, assignmentId: "mesmo-turno", shiftId: gv.shiftId },
      { ...gbm, assignmentId: "outro-dia", shiftDate: "2026-10-12" },
    ]} />);
    const second = screen.getByLabelText("2. Plantão do outro cadete");
    expect(within(second).getAllByRole("option")).toHaveLength(2);
    expect(within(second).getByRole("option", { name: /1º GBM/ })).toHaveValue("ar");
    fireEvent.change(second, { target: { value: "ar" } });
    fireEvent.change(screen.getByLabelText("1. Plantão atual do primeiro cadete"), { target: { value: "ar" } });
    expect(second).toHaveValue("");
    expect(screen.getByRole("button", { name: "Enviar permuta para homologação" })).toBeDisabled();
  });

  it("permite dois dias com mesma modalidade e duração, mas não horas diferentes", () => {
    const usb = { ...gbm, assignmentId: "usb-17", shiftId: "turno-17", activityCode: "usb",
      shiftDate: "2026-10-17", minutes: 720 };
    const next = { ...usb, assignmentId: "usb-18", shiftId: "turno-18", studentId: "b",
      cadet: "02 · BRAVO", shiftDate: "2026-10-18" };
    render(<PairSwapForm options={[usb, next, { ...next, assignmentId: "curto", minutes: 480 }]} initialAssignmentId="usb-17" />);
    fireEvent.change(screen.getByLabelText("Data do segundo plantão"), { target: { value: "2026-10-18" } });
    const second = screen.getByLabelText("2. Plantão do outro cadete");
    expect(within(second).getByRole("option", { name: /BRAVO/ })).toHaveValue("usb-18");
    expect(within(second).queryByRole("option", { name: /8 h 00 min/ })).not.toBeInTheDocument();
    fireEvent.change(second, { target: { value: "usb-18" } });
    expect(screen.getByText(/Entre dias, modalidade e duração são iguais/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar permuta para homologação" })).toBeEnabled();
  });
});
