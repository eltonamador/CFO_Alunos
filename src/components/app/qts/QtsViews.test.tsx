import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QtsViewer } from "./QtsViewer";
import { QtsDashboardCard } from "./QtsDashboardCard";
import { QtsPublicationForm } from "./QtsPublicationForm";
import { parseQtsTokens } from "@/modules/qts/domain/qtsParser";
import type { QtsSnapshot } from "@/modules/qts/domain/qts";
import qts19 from "../../../../tests/fixtures/qts/qts19.tokens.json";

const parsed = parseQtsTokens(qts19);
const { client, readFile } = vi.hoisted(() => ({ client: vi.fn(), readFile: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createSupabaseBrowserClient: client }));
vi.mock("@/modules/qts/infrastructure/browserImport", () => ({ readQtsFile: readFile }));

function snapshot(): QtsSnapshot {
  const entries = parsed.rows.map((row) => ({
    ...row,
    documentId: "doc",
    originalFilename: "QTS 19.pdf",
    uniform: "3º A",
  }));
  // Documentos antigos também devem aparecer com a apresentação simplificada.
  for (const [index, activity] of [
    "APRESENTAÇÃO",
    "INTERVALO",
    "DESLOCAMENTO / INSTRUÇÃO",
    "ADC – MANUTENÇÃO / ORGANIZAÇÃO",
  ].entries())
    entries.push({
      ...entries[0]!,
      id: `admin-${index}`,
      activity,
      startsAt: "06:00",
      endsAt: "07:00",
      isBreak: index === 1,
    });
  return {
    version: 1,
    userId: "viewer",
    start: parsed.periodStart,
    end: parsed.periodEnd,
    savedAt: new Date().toISOString(),
    entries,
    documents: [
      {
        id: "doc",
        periodStart: parsed.periodStart,
        periodEnd: parsed.periodEnd,
        originalFilename: "QTS 19.pdf",
        downloadUrl: "/original.pdf",
      },
    ],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => snapshot() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function expectSimpleAgenda(container: HTMLElement) {
  expect(container).not.toHaveTextContent(
    /APRESENTAÇÃO|INTERVALO|DESLOCAMENTO|ADC|Uniforme|CH |3º A/,
  );
}

describe("QTS de aluno e coordenação", () => {
  it("mostra somente aulas no painel e permite consultar amanhã", () => {
    const { container } = render(<QtsDashboardCard overview={snapshot()} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getAllByText("Hidráulica Aplicada")).toHaveLength(3);
    expect(container).toHaveTextContent("TEN CEL TOMAZ · QCG");
    expectSimpleAgenda(container);
    fireEvent.click(screen.getByRole("button", { name: "Amanhã" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(container).toHaveTextContent("Seg. Pública / Adm. Militar (PROVA)");
    expect(container).toHaveTextContent("CEL MATHEUS · ABM");
  });

  it("confere as agendas diária e semanal, abreviações e domingo sem aulas", async () => {
    const { container } = render(<QtsViewer initial={snapshot()} initialDate="2026-10-09" />);
    expect(screen.getAllByRole("article")).toHaveLength(4);
    expect(container).toHaveTextContent("OU / Instr. Militar I (PROVA TEÓRICA)");
    expect(container).toHaveTextContent("OU / Instr. Militar I (PROVA PRÁTICA)");
    expectSimpleAgenda(container);
    fireEvent.click(screen.getByRole("button", { name: "Semana" }));
    const weekly = screen.getByRole("region", { name: "Grade semanal do QTS" });
    await waitFor(() => expect(within(weekly).getAllByRole("listitem")).toHaveLength(21));
    expect(weekly).toHaveTextContent("Sem aulas programadas.");
    expectSimpleAgenda(weekly);
    fireEvent.click(screen.getByRole("button", { name: "Dia" }));
    fireEvent.change(screen.getByLabelText("Escolher data do QTS"), {
      target: { value: "2026-10-11" },
    });
    await screen.findByText("Sem aulas programadas neste QTS para este dia.");
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("coordenação revisa somente os campos básicos e a publicação exige conferência", async () => {
    const file = new File(["%PDF-"], "QTS 19.pdf", { type: "application/pdf" });
    readFile.mockResolvedValue({ ...parsed, file, pages: 2 });
    render(
      <QtsPublicationForm
        classes={[{ id: "class", name: "CFO 2026.1", course_id: "course" }]}
        academicYears={[
          {
            id: "year",
            course_id: "course",
            year: 2026,
            starts_on: "2026-01-01",
            ends_on: "2026-12-31",
            status: "draft",
          },
        ]}
        documents={[]}
        qtsTypeId="qts"
      />,
    );
    fireEvent.change(screen.getByLabelText("Ano letivo acadêmico"), { target: { value: "year" } });
    fireEvent.change(screen.getByLabelText("PDF do QTS"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Ler e conferir QTS" }));
    const table = await screen.findByRole("table");
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((item) => item.textContent),
    ).toEqual(["Data", "Início", "Término", "Disciplina", "Instrutor", "Local", ""]);
    expect(within(table).getAllByRole("row")).toHaveLength(22);
    expect(screen.getByText(/Vigência:/)).toHaveTextContent("05/10/2026 a 11/10/2026");
    fireEvent.click(screen.getByRole("button", { name: "Publicar QTS conferido" }));
    expect(
      await screen.findByText("Confirme que conferiu a tabela extraída antes de publicar."),
    ).toBeInTheDocument();
    expect(client).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(screen.getByLabelText("Início da aula 1"), { target: { value: "10:00" } });
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Publicar QTS conferido" }));
    expect(await screen.findByText(/início anterior ao término/)).toBeInTheDocument();
    expect(client).not.toHaveBeenCalled();
  });
});

it("envia a vigência confirmada à leitura, exige conferência e limpa a correção ao trocar de arquivo", async () => {
  const file = new File(["%PDF-"], "QTS 021.pdf", { type: "application/pdf" });
  readFile.mockResolvedValue({ ...parsed, file, pages: 2 });
  render(
    <QtsPublicationForm
      classes={[{ id: "class", name: "CFO 2026.1", course_id: "course" }]}
      academicYears={[]}
      documents={[]}
      qtsTypeId="qts"
    />,
  );
  fireEvent.change(screen.getByLabelText("PDF do QTS"), { target: { files: [file] } });
  fireEvent.click(screen.getByText("Corrigir vigência no cadastro"));
  fireEvent.change(screen.getByLabelText("Início confirmado da vigência"), {
    target: { value: "2026-10-19" },
  });
  fireEvent.change(screen.getByLabelText("Fim confirmado da vigência"), {
    target: { value: "2026-10-25" },
  });
  fireEvent.change(screen.getByLabelText("Motivo da correção da vigência"), {
    target: { value: "Outubro confirmado pela Coordenação" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ler e conferir QTS" }));
  await screen.findByRole("table");
  expect(readFile).toHaveBeenCalledWith(file, expect.any(Function), {
    start: "2026-10-19",
    end: "2026-10-25",
    reason: "Outubro confirmado pela Coordenação",
  });
  expect(
    screen.getByText(/Vigência confirmada pela Coordenação. PDF original preservado/),
  ).toBeInTheDocument();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(client).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  fireEvent.change(screen.getByLabelText("PDF do QTS"), {
    target: { files: [new File(["%PDF-"], "outro.pdf")] },
  });
  expect(screen.getByLabelText("Início confirmado da vigência")).toHaveValue("");
  expect(screen.getByLabelText("Fim confirmado da vigência")).toHaveValue("");
  expect(screen.getByLabelText("Motivo da correção da vigência")).toHaveValue("");
});
