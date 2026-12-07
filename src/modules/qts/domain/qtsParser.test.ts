import { describe, expect, it } from "vitest";
import { parseQtsTokens, type QtsSourceToken } from "./qtsParser";
import qts19 from "../../../../tests/fixtures/qts/qts19.tokens.json";

function qts(header: string, printedDate = "28/09/2026"): QtsSourceToken[] {
  return [
    { text: header, page: 1, x: 0.3, y: 0.05 },
    { text: printedDate, page: 1, x: 0.05, y: 0.3 },
    { text: "TFM I", page: 1, x: 0.2, y: 0.3 },
    { text: "06h00 – 07h30", page: 1, x: 0.4, y: 0.3 },
  ];
}

describe("vigência do QTS", () => {
  it("lê período dentro do mesmo mês", () => {
    const result = parseQtsTokens(qts("QTS Nº 017 PERÍODO DE 21 A 27/09/2026", "21/09/2026"));
    expect([result.periodStart, result.periodEnd, result.qtsNumber]).toEqual([
      "2026-09-21",
      "2026-09-27",
      "017",
    ]);
  });

  it("lê período que atravessa o mês", () => {
    const result = parseQtsTokens(qts("QTS Nº 018 PERÍODO DE 28/09 A 04/10/2026"));
    expect([result.periodStart, result.periodEnd]).toEqual(["2026-09-28", "2026-10-04"]);
    expect(result.rows[0]).toMatchObject({
      date: "2026-09-28",
      startsAt: "06:00",
      endsAt: "07:30",
    });
  });

  it("deduz o mês anterior quando só o último dia traz o mês", () => {
    const result = parseQtsTokens(qts("PERÍODO DE 28 A 04/10/2026"));
    expect([result.periodStart, result.periodEnd]).toEqual(["2026-09-28", "2026-10-04"]);
  });

  it("lê período que atravessa o ano e datas completas", () => {
    expect(parseQtsTokens(qts("PERÍODO DE 28/12 A 03/01/2027", "28/12/2026")).periodStart).toBe(
      "2026-12-28",
    );
    const full = parseQtsTokens(qts("PERÍODO DE 30/11/2026 ATÉ 04/12/2026", "30/11/2026"));
    expect([full.periodStart, full.periodEnd]).toEqual(["2026-11-30", "2026-12-04"]);
  });

  it("mantém a mensagem quando não há vigência", () => {
    expect(() => parseQtsTokens(qts("QTS Nº 019"))).toThrow(
      "Não encontrei o período de vigência no PDF do QTS.",
    );
  });

  it("aceita separadores de data fragmentados pelo PDF", () => {
    const result = parseQtsTokens(
      qts("QTS Nº 019 PERÍODO DE 05 / 10 A 11 /10 /2026", "05/10/2026"),
    );
    expect([result.periodStart, result.periodEnd]).toEqual(["2026-10-05", "2026-10-11"]);
  });

  it("rejeita datas impossíveis e linhas fora da vigência", () => {
    expect(() => parseQtsTokens(qts("PERÍODO DE 30/02 A 07/03/2026"))).toThrow("data inválida");
    expect(() => parseQtsTokens(qts("PERÍODO DE 05/10 A 11/10/2026"))).toThrow("fora da vigência");
  });
});

describe("PDF real QTS nº 019, 05 a 11/10/2026", () => {
  it("confere cada aula, data, horário, instrutor e local com a tabela original", () => {
    const result = parseQtsTokens(qts19);
    expect([result.qtsNumber, result.periodStart, result.periodEnd]).toEqual([
      "019",
      "2026-10-05",
      "2026-10-11",
    ]);
    const hydraulic = "HIDRÁULICA APLICADA À ATIVIDADE BOMBEIRO MILITAR";
    const urban = "COMBATE A INCÊNDIOS URBANOS I";
    const legislation = "LEGISLAÇÃO BOMBEIRO MILITAR";
    const expected = [
      ["05", "08:00", "09:40", "TFM I", "TEN CEL TOMAZ", "QCG"],
      ["05", "09:55", "11:35", "TFM I", "TEN CEL TOMAZ", "QCG"],
      ["05", "13:00", "14:40", hydraulic, "CAP SANTANA", "ABM"],
      ["05", "14:55", "16:35", hydraulic, "CAP SANTANA", "ABM"],
      ["05", "16:50", "18:30", hydraulic, "CAP SANTANA", "ABM"],
      ["06", "08:05", "09:45", urban, "MAJ CHARLLYS", "ABM"],
      ["06", "10:00", "11:40", urban, "MAJ CHARLLYS", "ABM"],
      [
        "06",
        "16:20",
        "18:00",
        "SISTEMA DE SEGURANÇA PÚBLICA ADMINISTRAÇÃO MILITAR (PROVA)",
        "CEL MATHEUS",
        "ABM",
      ],
      ["07", "08:05", "09:45", "SALVAMENTO AQUÁTICO I", "CAP MARTINS", "ABM"],
      ["07", "10:00", "11:40", "SALVAMENTO AQUÁTICO I", "CAP MARTINS", "ABM"],
      ["07", "13:15", "15:45", legislation, "CEL IVANETE", "ABM"],
      ["07", "16:00", "17:40", legislation, "CEL IVANETE", "ABM"],
      ["08", "08:00", "09:45", urban, "MAJ CHARLLYS", "ABM"],
      ["08", "10:00", "11:40", urban, "MAJ CHARLLYS", "ABM"],
      ["08", "13:00", "15:30", "ATENDIMENTO PRÉ-HOSPITALAR I", "TEN NAIVA", "ABM"],
      ["09", "08:00", "09:40", "SALVAMENTO EM ALTURA I", "CAP TRAJANO", "ABM"],
      ["09", "09:55", "11:35", "SALVAMENTO EM ALTURA I", "CAP TRAJANO", "ABM"],
      [
        "09",
        "14:00",
        "15:40",
        "ORDEM UNIDA E INSTRUÇÃO MILITAR I (PROVA TEÓRICA)",
        "CAP LADISLAU",
        "ABM",
      ],
      [
        "09",
        "15:55",
        "17:35",
        "ORDEM UNIDA E INSTRUÇÃO MILITAR I (PROVA PRÁTICA)",
        "CAP LADISLAU",
        "ABM",
      ],
      ["10", "08:00", "09:40", legislation, "CEL IVANETE", "ABM"],
      ["10", "09:55", "11:35", legislation, "CEL IVANETE", "ABM"],
    ].map(([day, ...values]) => [`2026-10-${day}`, ...values]);
    expect(
      result.rows.map((row) => [
        row.date,
        row.startsAt,
        row.endsAt,
        row.activity,
        row.instructor,
        row.location,
      ]),
    ).toEqual(expected);
    expect(result.rows.every((row) => !row.isBreak && row.uniform === null)).toBe(true);
    expect(result.rows.map((row) => row.sequence)).toEqual(
      Array.from({ length: 21 }, (_, index) => index + 1),
    );
    expect(result.rows[0]!.workload).toBe("75/160");
    expect(result.rows.at(-1)!.workload).toBe("26/30");
  });
});

describe("vigência confirmada pela Coordenação", () => {
  const confirmed = {
    start: "2026-10-19",
    end: "2026-10-25",
    reason: "Cabeçalho em setembro; vigência de outubro confirmada pela Coordenação.",
  };
  it("exige confirmação explícita, preserva datas das aulas e registra o motivo", () => {
    const tokens = qts("QTS Nº 021 PERÍODO DE 19 A 25/09/2026", "19/10/2026");
    expect(() => parseQtsTokens(tokens)).toThrow("fora da vigência");
    const parsed = parseQtsTokens(tokens, confirmed);
    expect([parsed.periodStart, parsed.periodEnd, parsed.rows[0]?.date]).toEqual([
      "2026-10-19",
      "2026-10-25",
      "2026-10-19",
    ]);
    expect(parsed.rows[0]?.sourceLine).toContain(confirmed.reason);
    expect(parsed.rows[0]?.sourceLine).toContain("PDF original preservado");
    expect(tokens[0]?.text).toContain("19 A 25/09/2026");
  });
  it("não altera silenciosamente uma data impressa fora da vigência confirmada", () => {
    expect(() =>
      parseQtsTokens(qts("PERÍODO DE 19 A 25/09/2026", "28/10/2026"), confirmed),
    ).toThrow("fora da vigência");
  });
  it("recusa vigência inválida e motivo ausente", () => {
    const tokens = qts("PERÍODO DE 19 A 25/09/2026", "19/10/2026");
    expect(() => parseQtsTokens(tokens, { ...confirmed, reason: "" })).toThrow("motivo");
    expect(() => parseQtsTokens(tokens, { ...confirmed, start: "2026-02-30" })).toThrow(
      "data inválida",
    );
    expect(() => parseQtsTokens(tokens, { ...confirmed, end: "2026-10-18" })).toThrow(
      "antes de começar",
    );
  });
  it("lê a data com separador ausente e o horário com hífen depois do h", () => {
    const tokens = qts("PERÍODO DE 19 A 25/10/2026", "21/102026");
    tokens[3]!.text = "14h00-15h-40";
    expect(parseQtsTokens(tokens).rows[0]).toMatchObject({
      date: "2026-10-21",
      startsAt: "14:00",
      endsAt: "15:40",
    });
  });
});
