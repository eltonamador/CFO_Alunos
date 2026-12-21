import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WeeklyPlanningForm } from "./WeeklyPlanningForm";
import { previewInternshipWeek, publishInternshipWeek } from "./weeklyActions";
import type { WeeklyContext } from "../domain/weeklyPlanning";
import { hamiltonPreviewAuthorization as restAuthorization } from "../domain/previewRestException";
vi.mock("./weeklyActions", () => ({
  previewInternshipWeek: vi.fn(),
  publishInternshipWeek: vi.fn(),
}));
const props = {
  program: { id: "program", starts_on: "2026-09-21", ends_on: "2026-12-13" },
  sites: [{ id: "gbm", name: "1º GBM" }],
  templates: [{ code: "SAB-USB-D12", name: "USB · manhã · 12h", start_weekdays: [6] }],
};
const slot = {
  id: "slot",
  date: "2026-09-26",
  templateCode: "SAB-USB-D12",
  siteId: "gbm",
  siteName: "1º GBM",
  startsAt: "2026-09-26T10:45:00Z",
  endsAt: "2026-09-26T22:45:00Z",
  blocked: {},
};
const context: WeeklyContext = {
  cadets: [
    { id: "a", student_number: 1, war_name: "ANA" },
    { id: "b", student_number: 2, war_name: "BRUNO" },
  ],
  assignments: [],
  commitments: [
    { studentId: "a", startsAt: "2026-09-25T09:00:00Z", endsAt: "2026-09-25T21:00:00Z" },
  ],
  timezone: "America/Belem",
    planningFingerprint: "a".repeat(64),
  slots: [slot, { ...slot, id: "sunday", date: "2026-09-27" }],
};
function configure() {
  fireEvent.change(screen.getByLabelText("Data do serviço"), { target: { value: "2026-09-26" } });
  fireEvent.click(screen.getByLabelText("USB · manhã · 12h"));
  fireEvent.click(screen.getByRole("button", { name: "Gerar escala" }));
}
it("retira a prévia da publicação quando a carga muda e permite recalcular",async()=>{
  vi.mocked(publishInternshipWeek).mockResolvedValue({error:"A carga mudou. Gere novamente.",stale:true});
  render(<WeeklyPlanningForm {...props}/>);
  configure();
  fireEvent.click(await screen.findByRole("button",{name:"Publicar escala"}));
  await screen.findByText("A carga mudou. Gere novamente.");
  expect(screen.queryByRole("button",{name:"Publicar escala"})).not.toBeInTheDocument();
  expect(screen.getByRole("button",{name:"Gerar escala"})).toBeEnabled();
  expect(vi.mocked(publishInternshipWeek).mock.calls[0]![0].planningFingerprint).toBe("a".repeat(64));
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(previewInternshipWeek).mockResolvedValue({ context });
  vi.mocked(publishInternshipWeek).mockResolvedValue({ count: 1 });
});
it("aceita 28h pela regra geral e não apresenta uma nova exceção histórica", async () => {
  const previous = {
    studentId: restAuthorization.studentId,
    startsAt: "2026-10-16T21:00:00Z",
    endsAt: restAuthorization.previousServiceEndsAt,
    activityCode: "usb",
    plannedMinutes: 720,
    approvedMinutes: null,
    active: true,
  };
  vi.mocked(previewInternshipWeek).mockResolvedValue({
    context: {
      programId: restAuthorization.programId,
      timezone: "America/Belem",
    planningFingerprint: "a".repeat(64),
      cadets: [{ id: restAuthorization.studentId, war_name: "HAMILTON", student_number: 31 }],
      assignments: [previous],
      commitments: [previous],
      slots: [
        { ...slot, ...restAuthorization, id: "exception", siteName: "Fazendinha", blocked: {} },
      ],
    },
  });
  render(
    <WeeklyPlanningForm
      {...props}
      program={{ ...props.program, id: restAuthorization.programId }}
      serviceType="praia"
    />,
  );
  fireEvent.change(screen.getByLabelText("Data do serviço"), {
    target: { value: restAuthorization.date },
  });
  fireEvent.click(screen.getByRole("button", { name: "Gerar escala" }));
  expect(await screen.findByLabelText("Cadete Fazendinha 2026-10-18 GUARDA-VIDA")).toHaveValue(
    restAuthorization.studentId,
  );
  expect(screen.queryByText(restAuthorization.note)).not.toBeInTheDocument();
  expect(screen.getByText(/Descanso mínimo obrigatório: 24h/)).toHaveTextContent(
    "incluindo praia e GBM (USB/AR)",
  );
  expect(screen.getByRole("button", { name: "Publicar escala" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Publicar escala" }));
  await waitFor(() => expect(publishInternshipWeek).toHaveBeenCalledOnce());
});
describe("prévia geral", () => {
  it("consulta GBM e praia juntos, mostra ABM separado e permite revisar sem publicar", async () => {
    const generalContext: WeeklyContext = {
      ...context,
      commitments: [],
      cadets: [...context.cadets, { id: "c", student_number: 3, war_name: "CARLOS" }],
      assignments: [
        {
          studentId: "c",
          startsAt: "2026-09-18T10:00:00Z",
          endsAt: "2026-09-20T02:00:00Z",
          plannedMinutes: 2400,
          approvedMinutes: 2400,
          active: false,
        },
      ],
      duties: [
        {
          studentId: "b",
          date: "2026-09-24",
          startsAt: "2026-09-24T09:00:00Z",
          endsAt: "2026-09-25T09:00:00Z",
        },
      ],
      registeredServices: [
        {
          id: "d",
          studentId: "b",
          kind: "permanencia",
          label: "Dia ao 1º Ano · apoio",
          date: "2026-09-24",
          startsAt: "2026-09-24T09:00:00Z",
          endsAt: "2026-09-25T09:00:00Z",
        },
      ],
      slots: [
        {
          ...slot,
          date: "2026-09-25",
          templateCode: "DU-USB-12",
          startsAt: "2026-09-25T21:00:00Z",
          endsAt: "2026-09-26T09:00:00Z",
        },
        {
          ...slot,
          id: "beach",
          siteName: "Praia",
          templateCode: "GUARDA-VIDA",
          startsAt: "2026-09-26T13:00:00Z",
          endsAt: "2026-09-26T21:00:00Z",
        },
      ],
    };
    vi.mocked(previewInternshipWeek).mockResolvedValue({ context: generalContext });
    render(
      <WeeklyPlanningForm
        {...props}
        templates={[{ code: "DU-USB-12", name: "USB · 12h" }]}
        serviceType="geral"
      />,
    );
    fireEvent.change(screen.getByLabelText("Escolha um dia da semana"), {
      target: { value: "2026-09-21" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Gerar prévia geral" }));
    expect(await screen.findByLabelText("Cadete 1º GBM 2026-09-25 DU-USB-12")).toHaveValue("a");
    const beach = screen.getByLabelText("Cadete Praia 2026-09-26 GUARDA-VIDA");
    expect(beach).toHaveValue("b");
    expect(previewInternshipWeek).toHaveBeenCalledWith({
      programId: "program",
      weekStart: "2026-09-21",
      siteIds: ["gbm"],
      templateCodes: ["DU-USB-12"],
      lifeguard: true,
    });
    expect(screen.getByRole("region", { name: "Equidade da prévia geral" })).toHaveTextContent(
      "40 h 00 min → 32 h 00 min",
    );
    const table = screen.getByRole("table");
    const bruno = within(table).getByRole("row", { name: /BRUNO/ });
    expect(
      within(bruno)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual([
      "0 h 00 min",
      "0 h 00 min",
      "0 h 00 min",
      "0 h 00 min",
      "8 h 00 min",
      "8 h 00 min",
      "24 h 00 min",
    ]);
    fireEvent.change(beach, { target: { value: "c" } });
    expect(within(table).getByRole("row", { name: /CARLOS/ })).toHaveTextContent("48 h 00 min");
    expect(screen.queryByRole("button", { name: "Publicar escala" })).not.toBeInTheDocument();
    expect(screen.queryByText("Dados opcionais e uniforme")).not.toBeInTheDocument();
    expect(publishInternshipWeek).not.toHaveBeenCalled();
  });
  it("mostra os compromissos e as cargas quando não há novas vagas", async () => {
    vi.mocked(previewInternshipWeek).mockResolvedValue({
      context: { ...context, slots: [], instructionCount: 0 },
    });
    render(
      <WeeklyPlanningForm
        {...props}
        templates={[{ code: "DU-USB-12", name: "USB · 12h" }]}
        serviceType="geral"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Gerar prévia geral" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Nenhuma vaga nova nesta semana");
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText(/Nenhum serviço do Dia ao 1º Ano cadastrado/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publicar escala" })).not.toBeInTheDocument();
    expect(publishInternshipWeek).not.toHaveBeenCalled();
  });
});
describe("fluxo simples de geração", () => {
  it("gera apenas o dia escolhido, exclui cadete sem 24h e aguarda publicação explícita", async () => {
    render(<WeeklyPlanningForm {...props} />);
    configure();
    const select = await screen.findByLabelText("Cadete 1º GBM 2026-09-26 SAB-USB-D12");
    expect(select).toHaveValue("b");
    expect(screen.getByRole("option", { name: /ANA/ })).toBeDisabled();
    expect(screen.queryByLabelText(/Cadete 1º GBM 2026-09-27/)).not.toBeInTheDocument();
    expect(publishInternshipWeek).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Publicar escala" }));
    await screen.findByText(/1 plantões publicados/);
    expect(publishInternshipWeek).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [expect.objectContaining({ date: "2026-09-26", studentId: "b", uniformCode: "3A" })],
      }),
    );
  });
  it("impede publicar quando ninguém tem o descanso necessário", async () => {
    vi.mocked(previewInternshipWeek).mockResolvedValue({
      context: { ...context, cadets: [context.cadets[0]!] },
    });
    render(<WeeklyPlanningForm {...props} />);
    configure();
    expect(await screen.findByRole("button", { name: "Publicar escala" })).toBeDisabled();
    expect(screen.getByText("Descanso anterior inferior a 24 horas")).toBeInTheDocument();
  });
  it("trocar a data descarta a prévia anterior", async () => {
    render(<WeeklyPlanningForm {...props} />);
    configure();
    await screen.findByRole("button", { name: "Publicar escala" });
    fireEvent.change(screen.getByLabelText("Data do serviço"), { target: { value: "2026-10-03" } });
    expect(screen.queryByRole("button", { name: "Publicar escala" })).not.toBeInTheDocument();
  });
  it("informa quando a data já está preenchida, sem publicar nada", async () => {
    vi.mocked(previewInternshipWeek).mockResolvedValue({ context: { ...context, slots: [] } });
    render(<WeeklyPlanningForm {...props} />);
    configure();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Nenhuma vaga nova"));
    expect(publishInternshipWeek).not.toHaveBeenCalled();
  });
});

it("publica cinco praias sem documento ou supervisor e exclui cadete sem descanso do GBM", async () => {
  const beachContext: WeeklyContext = {
    ...context,
    cadets: Array.from({ length: 6 }, (_, i) => ({
      id: `c${i}`,
      student_number: i + 1,
      war_name: `CADETE ${i}`,
    })),
    commitments: [],
    assignments: [
      {
        studentId: "c0",
        startsAt: "2026-09-25T21:00:00Z",
        endsAt: "2026-09-26T09:00:00Z",
        plannedMinutes: 720,
        approvedMinutes: null,
        active: true,
        activityCode: "usb",
        siteName: "1º GBM",
      },
    ],
    slots: Array.from({ length: 5 }, (_, i) => ({
      ...slot,
      id: `beach${i}`,
      siteId: `beach${i}`,
      siteName: `Praia ${i}`,
      templateCode: "GUARDA-VIDA",
      startsAt: "2026-09-26T17:00:00Z",
      endsAt: "2026-09-26T21:00:00Z",
    })),
  };
  vi.mocked(previewInternshipWeek).mockResolvedValue({ context: beachContext });
  vi.mocked(publishInternshipWeek).mockResolvedValue({ count: 5 });
  render(<WeeklyPlanningForm {...props} serviceType="praia" />);
  fireEvent.change(screen.getByLabelText("Data do serviço"), { target: { value: "2026-09-26" } });
  fireEvent.click(screen.getByRole("button", { name: "Gerar escala" }));
  const publish = await screen.findByRole("button", { name: "Publicar escala" });
  expect(publish).toBeEnabled();
  fireEvent.click(publish);
  await screen.findByText(/5 plantões publicados/);
  const lines = vi.mocked(publishInternshipWeek).mock.calls[0]![0].lines;
  expect(lines).toHaveLength(5);
  expect(new Set(lines.map((l) => l.studentId)).size).toBe(5);
  expect(
    lines.every(
      (l) =>
        l.studentId !== "c0" && !l.documentReference && !l.supervisorName && l.uniformCode === "4D",
    ),
  ).toBe(true);
});

it("mostra escala de GV existente e PDF em vez de erro de geração", async () => {
  vi.mocked(previewInternshipWeek).mockResolvedValue({
    context: {
      ...context,
      slots: [],
      recordedLifeguardDays: [
        { date: "2026-09-26", publishedCount: 5, draftCount: 0 },
        { date: "2026-09-27", publishedCount: 5, draftCount: 0 },
      ],
    },
  });
  render(<WeeklyPlanningForm {...props} serviceType="praia" />);
  fireEvent.change(screen.getByLabelText("Data do serviço"), { target: { value: "2026-09-26" } });
  fireEvent.click(screen.getByRole("button", { name: "Gerar escala" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Já existe uma escala");
  expect(screen.getByText("5 postos já publicados.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Baixar PDF" })).toHaveAttribute(
    "href",
    "/api/estagio/escala?inicio=2026-09-26&fim=2026-09-26&servico=praia&assinatura=coordenador&download=1",
  );
  expect(screen.getByRole("link", { name: "Ver escala publicada" })).toHaveAttribute(
    "href",
    "/coordenacao/estagio/agenda?inicio=2026-09-26&fim=2026-09-26&modalidade=guarda_vida&situacao=ativos",
  );
  expect(screen.queryByText("Guarda-vidas · 27/09/2026")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Publicar escala" })).not.toBeInTheDocument();
  expect(publishInternshipWeek).not.toHaveBeenCalled();
});

it("reorganiza a prévia, preserva escolha manual ao gerar novamente e só publica após confirmação", async () => {
  const alternativeContext: WeeklyContext = {
    ...context,
    commitments: [],
    cadets: [...context.cadets, { id: "c", student_number: 3, war_name: "CARLOS" }],
    slots: [
      slot,
      {
        ...slot,
        id: "zz-second",
        siteId: "other",
        siteName: "2º GBM",
        blocked: { b: ["Impedimento"], c: ["Impedimento"] },
      },
    ],
  };
  vi.mocked(previewInternshipWeek).mockResolvedValue({ context: alternativeContext });
  vi.mocked(publishInternshipWeek).mockResolvedValue({ count: 2 });
  render(<WeeklyPlanningForm {...props} />);
  configure();
  const first = await screen.findByLabelText("Cadete 1º GBM 2026-09-26 SAB-USB-D12");
  const second = screen.getByLabelText("Cadete 2º GBM 2026-09-26 SAB-USB-D12");
  expect(first).toHaveValue("b");
  expect(second).toHaveValue("a");
  expect(screen.getByText(/Sugestões reorganizadas/)).toBeInTheDocument();
  fireEvent.change(first, { target: { value: "c" } });
  fireEvent.click(screen.getByRole("button", { name: "Gerar escala" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Cadete 1º GBM 2026-09-26 SAB-USB-D12")).toHaveValue("c"),
  );
  expect(screen.getByLabelText("Cadete 2º GBM 2026-09-26 SAB-USB-D12")).toHaveValue("a");
  expect(publishInternshipWeek).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Publicar escala" }));
  await screen.findByText(/2 plantões publicados/);
  expect(
    vi.mocked(publishInternshipWeek).mock.calls[0]![0].lines.map((line) => line.studentId),
  ).toEqual(["c", "a"]);
});

it("mantém seleção vazia manualmente e bloqueia publicação incompleta", async () => {
  render(<WeeklyPlanningForm {...props} />);
  configure();
  const select = await screen.findByLabelText("Cadete 1º GBM 2026-09-26 SAB-USB-D12");
  fireEvent.change(select, { target: { value: "" } });
  expect(screen.getByRole("button", { name: "Publicar escala" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Gerar escala" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Cadete 1º GBM 2026-09-26 SAB-USB-D12")).toHaveValue(""),
  );
  expect(screen.getByRole("button", { name: "Publicar escala" })).toBeDisabled();
  expect(publishInternshipWeek).not.toHaveBeenCalled();
});

it("troca postos ocupados em uma única escolha, preserva os demais e aguarda publicação", async () => {
  const swapContext: WeeklyContext = {
    ...context,
    commitments: [],
    cadets: [...context.cadets, { id: "c", student_number: 3, war_name: "CARLOS" }],
    slots: [
      slot,
      { ...slot, id: "second", siteName: "2º GBM" },
      { ...slot, id: "third", siteName: "3º GBM" },
    ],
  };
  vi.mocked(previewInternshipWeek).mockResolvedValue({ context: swapContext });
  render(<WeeklyPlanningForm {...props} />);
  configure();
  const first = await screen.findByLabelText("Cadete 1º GBM 2026-09-26 SAB-USB-D12");
  const second = screen.getByLabelText("Cadete 2º GBM 2026-09-26 SAB-USB-D12");
  const third = screen.getByLabelText("Cadete 3º GBM 2026-09-26 SAB-USB-D12");
  const original = [first, second, third].map((element) => (element as HTMLSelectElement).value);
  expect(within(first).getByRole("option", { name: /Trocar com.*2º GBM/ })).toBeEnabled();
  fireEvent.change(first, { target: { value: "swap:second" } });
  expect(first).toHaveValue(original[1]);
  expect(second).toHaveValue(original[0]);
  expect(third).toHaveValue(original[2]);
  expect(screen.getByText(/Troca aplicada à prévia/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Publicar escala" })).toBeEnabled();
  expect(publishInternshipWeek).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Gerar escala" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Cadete 1º GBM 2026-09-26 SAB-USB-D12")).toHaveValue(original[1]),
  );
});

it("explica todos os impedimentos e mantém ambos os postos quando o destino inverso bloqueia a troca", async () => {
  vi.mocked(previewInternshipWeek).mockResolvedValue({
    context: {
      ...context,
      commitments: [],
      slots: [
        slot,
        {
          ...slot,
          id: "second",
          siteName: "2º GBM",
          blocked: { a: ["Aniversário do cadete", "Indisponibilidade cadastrada"] },
        },
      ],
    },
  });
  render(<WeeklyPlanningForm {...props} />);
  configure();
  const first = await screen.findByLabelText("Cadete 1º GBM 2026-09-26 SAB-USB-D12");
  const second = screen.getByLabelText("Cadete 2º GBM 2026-09-26 SAB-USB-D12");
  expect(first).toHaveValue("a");
  expect(second).toHaveValue("b");
  fireEvent.change(first, { target: { value: "swap:second" } });
  expect(screen.getByRole("alert")).toHaveTextContent("ANA · 2º GBM");
  expect(screen.getByRole("alert")).toHaveTextContent("Aniversário do cadete");
  expect(screen.getByRole("alert")).toHaveTextContent("Indisponibilidade cadastrada");
  expect(first).toHaveValue("a");
  expect(second).toHaveValue("b");
  expect(
    within(second).getByRole("option", { name: /01 · ANA.*Aniversário.*Indisponibilidade/ }),
  ).toBeDisabled();
  expect(screen.getAllByText(/Homologadas:.*Reservadas:/).length).toBeGreaterThan(0);
  expect(publishInternshipWeek).not.toHaveBeenCalled();
});

it("mantém a sugestão pela menor carga e avisa quando a troca manual aumenta o desequilíbrio", async () => {
  vi.mocked(previewInternshipWeek).mockResolvedValue({
    context: {
      ...context,
      commitments: [],
      assignments: [
        {
          studentId: "b",
          startsAt: "2026-09-01T10:00:00-03:00",
          endsAt: "2026-09-02T10:00:00-03:00",
          plannedMinutes: 1440,
          approvedMinutes: 1440,
          active: true,
        },
      ],
      slots: [
        { ...slot, endsAt: "2026-09-27T10:45:00Z" },
        { ...slot, id: "zz-short", siteName: "2º GBM", endsAt: "2026-09-26T18:45:00Z" },
      ],
    },
  });
  render(<WeeklyPlanningForm {...props} />);
  configure();
  const first = await screen.findByLabelText("Cadete 1º GBM 2026-09-26 SAB-USB-D12");
  expect(first).toHaveValue("a");
  fireEvent.change(first, { target: { value: "swap:zz-short" } });
  expect(screen.getByRole("status")).toHaveTextContent("ANA: 24 h 00 min → 8 h 00 min");
  expect(screen.getByRole("status")).toHaveTextContent("BRUNO: 32 h 00 min → 48 h 00 min");
  expect(screen.getByRole("status")).toHaveTextContent(
    "Diferença entre os dois: 8 h 00 min → 40 h 00 min",
  );
  expect(screen.getByRole("status")).toHaveTextContent("aumenta a diferença de horas");
  expect(publishInternshipWeek).not.toHaveBeenCalled();
});

describe("geração por intervalo de datas", () => {
  function configureRange(serviceType: "gbm" | "geral" = "gbm") {
    const dates = ["2026-10-19", "2026-10-20", "2026-10-25"];
    const intervalContext: WeeklyContext = {
      ...context,
      commitments: [{ studentId: "a", startsAt: "2026-10-19T21:00:00Z", endsAt: "2026-10-20T09:00:00Z" }],
      slots: dates.map((date) => ({ ...slot, id: date, date, templateCode: "DU-USB-12", startsAt: `${date}T21:00:00Z`, endsAt: `${date}T23:00:00Z` })),
    };
    vi.mocked(previewInternshipWeek).mockResolvedValue({ context: intervalContext });
    render(<WeeklyPlanningForm {...props} serviceType={serviceType} templates={[{ code: "DU-USB-12", name: "USB · 12h" }]} />);
    fireEvent.change(screen.getByLabelText("Período"), { target: { value: "intervalo" } });
    fireEvent.change(screen.getByLabelText("Data inicial"), { target: { value: "2026-10-20" } });
    fireEvent.change(screen.getByLabelText("Data final"), { target: { value: "2026-10-25" } });
    if (serviceType === "gbm") fireEvent.click(screen.getByLabelText("USB · 12h"));
    fireEvent.click(screen.getByRole("button", { name: serviceType === "geral" ? "Gerar prévia geral" : "Gerar escala" }));
  }
  it("gera e publica somente 20–25, mantém descanso do dia 19 e recorta os PDFs", async () => {
    configureRange();
    const day20 = await screen.findByLabelText("Cadete 1º GBM 2026-10-20 DU-USB-12");
    expect(day20).toHaveValue("b");
    expect(within(day20).getByRole("option", { name: /^01 · ANA/ })).toBeDisabled();
    expect(screen.queryByLabelText("Cadete 1º GBM 2026-10-19 DU-USB-12")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Cadete 1º GBM 2026-10-25 DU-USB-12")).toBeInTheDocument();
    expect(previewInternshipWeek).toHaveBeenCalledWith(expect.objectContaining({ weekStart: "2026-10-19", dateRange: { startsOn: "2026-10-20", endsOn: "2026-10-25" } }));
    expect(publishInternshipWeek).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Publicar escala" }));
    await screen.findByText(/1 plantões publicados/);
    const input = vi.mocked(publishInternshipWeek).mock.calls[0]![0];
    expect(input.lines.map((line) => line.date)).toEqual(["2026-10-20", "2026-10-25"]);
    expect(input.dateRange).toEqual({ startsOn: "2026-10-20", endsOn: "2026-10-25" });
    expect(screen.getByRole("link", { name: "Baixar PDF" })).toHaveAttribute("href", expect.stringContaining("inicio=2026-10-20&fim=2026-10-25"));
  });
  it("trocar o fim invalida a prévia e bloqueia intervalos invertidos ou entre semanas", async () => {
    configureRange();
    await screen.findByRole("button", { name: "Publicar escala" });
    fireEvent.change(screen.getByLabelText("Data final"), { target: { value: "2026-10-24" } });
    expect(screen.queryByRole("button", { name: "Publicar escala" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Data final"), { target: { value: "2026-10-19" } });
    expect(screen.getByRole("alert")).toHaveTextContent("igual ou posterior");
    expect(screen.getByRole("button", { name: "Gerar escala" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Data final"), { target: { value: "2026-10-26" } });
    expect(screen.getByRole("alert")).toHaveTextContent("mesma semana");
    expect(publishInternshipWeek).not.toHaveBeenCalled();
  });
  it("aplica o intervalo à prévia geral e mantém a publicação nas opções específicas", async () => {
    configureRange("geral");
    await screen.findByLabelText("Cadete 1º GBM 2026-10-20 DU-USB-12");
    expect(screen.queryByLabelText("Cadete 1º GBM 2026-10-19 DU-USB-12")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publicar escala" })).not.toBeInTheDocument();
    expect(screen.getByText(/Novos plantões de 20\/10\/2026 a 25\/10\/2026/)).toBeInTheDocument();
    expect(publishInternshipWeek).not.toHaveBeenCalled();
  });
});

it("carrega apenas a distribuição preparada, com o cadete do complementar e sem praia", async () => {
  const date = "2026-12-08";
  const templateCode = "COMP-USB-D12";
  const prepared = { week_start: "2026-12-07", shift_date: date, site_id: "gbm", template_code: templateCode, student_id: "b", complementary: true };
  const saved = { ...slot, id: date + ":" + templateCode + ":gbm", date, templateCode, startsAt: date+"T09:00:00Z", endsAt: date+"T21:00:00Z" };
  vi.mocked(previewInternshipWeek).mockResolvedValue({ context: { ...context, commitments: [], slots: [saved, { ...saved, id: "vaga-extra" }] } });
  render(<WeeklyPlanningForm {...props} initialPeriod="semana" preparedSlots={[prepared]} templates={[{ code: templateCode, name: "USB complementar diurna" }]} />);
  fireEvent.change(screen.getByLabelText("Escolha um dia da semana"), { target: { value: date } });
  expect(screen.getByText(/0 regulares e 1 complementares/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Gerar escala" }));
  expect(await screen.findByRole("button", { name: "Publicar escala" })).toBeEnabled();
  expect(vi.mocked(previewInternshipWeek).mock.calls[0]?.[0]).toMatchObject({lifeguard:false, templateCodes:[templateCode], siteIds:["gbm"]});
  expect(publishInternshipWeek).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Publicar escala" }));
  await waitFor(() => expect(publishInternshipWeek).toHaveBeenCalledTimes(1));
  expect(vi.mocked(publishInternshipWeek).mock.calls[0]?.[0].lines).toEqual([expect.objectContaining({date,templateCode,siteId:"gbm",studentId:"b"})]);
});

it("informa indisponibilidade se faltar um posto preparado", async () => {
  const row = { week_start: "2026-12-07", shift_date:"2026-12-08", site_id:"gbm", template_code:"COMP-USB-D12", student_id:"b", complementary:true };
  render(<WeeklyPlanningForm {...props} initialPeriod="semana" preparedSlots={[row]} templates={[{ code: row.template_code, name: "USB complementar diurna" }]} />);
  fireEvent.change(screen.getByLabelText("Escolha um dia da semana"), { target: { value: row.shift_date } });
  fireEvent.click(screen.getByRole("button", { name: "Gerar escala" }));
  await screen.findByText(/postos ou cadetes indisponíveis/);
  expect(screen.queryByRole("button", { name: "Publicar escala" })).not.toBeInTheDocument();
});
