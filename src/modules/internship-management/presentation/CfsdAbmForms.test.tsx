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
vi.mock("./cfsdAbmActions", () => ({
  linkCfsdAbm: vi.fn(),
  decideCfsdAbm: vi.fn(),
  homologateCfsdAbm: vi.fn(),
}));
import { CfsdAbmLinkForm } from "./CfsdAbmForms";
import { CfsdActivityForm, CfsdHomologationForm } from "./CfsdForms";
import { parseCfsdAbmLink, parseCfsdAbmHomologation } from "../application/cfsdAbm";
import { CFSD_T5_WEEK_ZERO_POLICY } from "../domain/cfsdCredit";
const id = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const source = {
  id,
  studentId: id,
  name: "FICTÍCIO",
  number: 1,
  role: "Dia ao 1º Ano",
  roleCode: "aluno_dia" as const,
  start: "2026-10-26T09:00:00Z",
  end: "2026-10-27T09:00:00Z",
  snapshot: {
    assignmentId: id,
    rosterId: id,
    studentId: id,
    classId: id,
    roleId: id,
    date: "2026-10-26",
    roleCode: "aluno_dia" as const,
    status: "confirmada" as const,
    rosterStatus: "publicada" as const,
    start: "2026-10-26T09:00:00+00:00",
    end: "2026-10-27T09:00:00+00:00",
  },
};
it("exige conciliação expressa e remove a confirmação quando muda a fonte selecionada", () => {
  const { container, rerender } = render(
    <CfsdAbmLinkForm
      activityId={id}
      requestId={other}
      sources={[
        source,
        { ...source, id: other, snapshot: { ...source.snapshot, assignmentId: other } },
      ]}
    />,
  );
  fireEvent.change(screen.getByRole("combobox", { name: "Serviço ABM existente" }), {
    target: { value: id },
  });
  fireEvent.change(screen.getByRole("combobox", { name: "Função no documento do apoio CFSD" }), {
    target: { value: "Apoio ao Dia ao 1º Ano" },
  });
  fireEvent.change(screen.getByLabelText("Justificativa da conciliação e divergências de função"), {
    target: {
      value: "PDF indica apoio; o sistema indica Dia. Mesmo serviço CFSD, função preservada.",
    },
  });
  expect(parseCfsdAbmLink(new FormData(container.querySelector("form")!))).toBeNull();
  fireEvent.click(screen.getByRole("checkbox"));
  expect(
    parseCfsdAbmLink(new FormData(container.querySelector("form")!))?.p_expected_source,
  ).toEqual(source.snapshot);
  rerender(
    <CfsdAbmLinkForm
      activityId={id}
      requestId={other}
      sources={[
        {
          ...source,
          role: "Apoio 1",
          roleCode: "apoio_1",
          snapshot: {
            ...source.snapshot,
            roleId: other,
            roleCode: "apoio_1",
          },
        },
        { ...source, id: other, snapshot: { ...source.snapshot, assignmentId: other } },
      ]}
    />,
  );
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(
    screen.getByLabelText("Justificativa da conciliação e divergências de função"),
  ).toHaveValue("");
  fireEvent.change(screen.getByRole("combobox", { name: "Serviço ABM existente" }), {
    target: { value: other },
  });
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(
    screen.getByLabelText("Justificativa da conciliação e divergências de função"),
  ).toHaveValue("");
});
it("mantém os horários ABM de 24h e oferece 12h de crédito, com atesto obrigatório", () => {
  const { container } = render(
    <CfsdHomologationForm
      sourceKind="abm"
      supervisor="Cap. Fictício"
      participant={{
        id,
        studentId: id,
        name: "FICTÍCIO",
        number: 1,
        status: "prevista",
        record: null,
      }}
      turn={{
        id,
        activityId: id,
        mission: "Apoio T5",
        startsAt: source.start,
        endsAt: source.end,
        plannedMinutes: 1440,
        status: "publicado",
        participants: [],
      }}
    />,
  );
  expect(screen.getByLabelText("Início efetivamente cumprido")).toHaveValue("2026-10-26T06:00");
  expect(screen.getByLabelText("Término efetivamente cumprido")).toHaveValue("2026-10-27T06:00");
  expect(screen.getByLabelText("Horas a homologar")).toHaveValue(12);
  expect(screen.getByLabelText("Referência do atesto de execução")).toHaveValue("");
  fireEvent.change(screen.getByLabelText("Referência do atesto de execução"), {
    target: { value: "Atesto fictício 123" },
  });
  expect(
    parseCfsdAbmHomologation(
      new FormData(container.querySelector("form")!),
      Date.parse("2026-11-14T12:00:00Z"),
    )?.p_approved_minutes,
  ).toBe(720);
});
it("o enquadramento específico fixa o período da atividade sem cadastrar participações", () => {
  render(<CfsdActivityForm programId={id} requestId={other} />);
  fireEvent.change(screen.getByRole("combobox", { name: "Enquadramento curricular" }), {
    target: { value: CFSD_T5_WEEK_ZERO_POLICY },
  });
  expect(screen.getByLabelText("Primeiro dia")).toHaveValue("2026-10-26");
  expect(screen.getByLabelText("Último dia de atividade")).toHaveValue("2026-10-31");
  expect(screen.getByLabelText("Primeiro dia")).toHaveAttribute("readonly");
  expect(screen.getByRole("button", { name: "Cadastrar atividade" })).toBeInTheDocument();
});
