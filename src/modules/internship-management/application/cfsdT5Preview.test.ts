// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildCfsdT5Preview, cfsdT5SourceRows, type CfsdT5PreviewInput } from "./cfsdT5Preview";
import { CFSD_T5_WEEK_ZERO_POLICY, cfsdLeadershipPreviewMinutes } from "../domain/cfsdCredit";

function input(): CfsdT5PreviewInput {
  return {
    cadets: [...new Set(cfsdT5SourceRows.map((row) => row.name))].map((name, index) => ({
      id: "cadet-" + index,
      name,
      number: index + 1,
      status: "matriculado",
    })),
    duties: [],
    internships: [],
    pdfAssignments: [],
  };
}
function idOf(data: CfsdT5PreviewInput, name: string) {
  return data.cadets.find((cadet) => cadet.name === name)!.id;
}

describe("prévia específica das 20 participações CFSD T5", () => {
  it("concede 12h a todas as funções sem reduzir os períodos operacionais de 24h", () => {
    const preview = buildCfsdT5Preview(input());
    expect(preview.summary).toMatchObject({
      participations: 20,
      cadets: 18,
      creditMinutes: 14400,
      existingApprovedMinutes: 0,
    });
    expect(preview.rows.every((row) => row.creditMinutes === 720)).toBe(true);
    expect(preview.rows.filter((row) => row.operationalMinutes === 1440)).toHaveLength(10);
    expect(preview.rows.filter((row) => row.operationalMinutes === 720)).toHaveLength(10);
    expect(
      preview.rows.filter((row) => row.dutyFunction === "Cadete de Dia ao 1º Ano"),
    ).toHaveLength(5);
    expect(
      preview.rows.filter((row) => row.dutyFunction === "Apoio ao Dia ao 1º Ano"),
    ).toHaveLength(5);
  });
  it("mantém as duas participações de J. Borges e Ariadne em dias diferentes, totalizando 24h cada", () => {
    const preview = buildCfsdT5Preview(input());
    expect(
      preview.cadets
        .filter((cadet) => cadet.participations === 2)
        .map((cadet) => [cadet.name, cadet.creditMinutes]),
    ).toEqual([
      ["J. BORGES", 1440],
      ["ARIADNE", 1440],
    ]);
    expect(
      preview.rows
        .filter((row) => row.name === "J. BORGES")
        .map((row) => row.startsAt.slice(0, 10)),
    ).toEqual(["2026-10-26", "2026-10-28"]);
  });
  it("concilia nomes exatos com pontuação ou acentos, sem aproximações de identidade", () => {
    const data = input();
    data.cadets = data.cadets.map((cadet) => ({
      ...cadet,
      name: cadet.name === "JOAO" ? "João" : cadet.name.replaceAll(".", ""),
    }));
    expect(buildCfsdT5Preview(data).summary.cadets).toBe(18);
  });
  it("recusa identificação ausente, ambígua ou matrícula inativa", () => {
    const data = input();
    expect(() => buildCfsdT5Preview({ ...data, cadets: data.cadets.slice(1) })).toThrow("FREDSON");
    expect(() =>
      buildCfsdT5Preview({
        ...data,
        cadets: [...data.cadets, { ...data.cadets[0]!, id: "other" }],
      }),
    ).toThrow("FREDSON");
    expect(() =>
      buildCfsdT5Preview({
        ...data,
        cadets: data.cadets.map((cadet) => ({ ...cadet, status: "excluido" })),
      }),
    ).toThrow("matrícula");
  });
  it("concilia os dez compromissos ABM e evidencia funções invertidas sem mudar os registros", () => {
    const data = input();
    data.duties = cfsdT5SourceRows
      .filter((row) => !row.dutyFunction.includes("CFSD"))
      .map((row) => {
        let roleCode = row.dutyFunction.startsWith("Cadete") ? "aluno_dia" : "apoio_1";
        if (row.startsAt.startsWith("2026-10-28"))
          roleCode = roleCode === "aluno_dia" ? "apoio_1" : "aluno_dia";
        return {
          id: "duty-" + row.sourceRow,
          studentId: idOf(data, row.name),
          date: row.startsAt.slice(0, 10),
          status: "confirmada",
          rosterStatus: "publicada",
          roleCode,
          start: row.startsAt,
          end: row.endsAt,
        };
      });
    const before = JSON.stringify(data);
    const preview = buildCfsdT5Preview(data);
    expect(preview.summary).toMatchObject({
      alreadyScheduledParticipations: 10,
      roleDifferences: 2,
      existingApprovedMinutes: 0,
      creditMinutes: 14400,
    });
    expect(
      preview.rows
        .filter((row) => row.issues.some((issue) => issue.kind === "role_difference"))
        .map((row) => row.name),
    ).toEqual(["M. NASCIMENTO", "J. BORGES"]);
    expect(JSON.stringify(data)).toBe(before);
  });
  it("ignora versões canceladas ou arquivadas do compromisso ABM", () => {
    const data = input();
    const source = cfsdT5SourceRows[0]!;
    data.duties = [
      {
        id: "canceled",
        studentId: idOf(data, source.name),
        date: "2026-10-26",
        status: "cancelada",
        rosterStatus: "arquivada",
        roleCode: "aluno_dia",
        start: source.startsAt,
        end: source.endsAt,
      },
    ];
    expect(buildCfsdT5Preview(data).summary.alreadyScheduledParticipations).toBe(0);
  });
  it("aponta o intervalo de 12h de Cristine com USB sem excluir suas 12h propostas", () => {
    const data = input();
    data.internships = [
      {
        id: "usb",
        studentId: idOf(data, "CRISTINE"),
        status: "prevista",
        shiftStatus: "publicado",
        activityCode: "usb",
        axis: "aph",
        start: "2026-10-26T18:00:00-03:00",
        end: "2026-10-27T06:00:00-03:00",
        execution: { id: "execution", validationStatus: "homologado", approvedMinutes: 720 },
      },
    ];
    const preview = buildCfsdT5Preview(data);
    const row = preview.rows.find((candidate) => candidate.name === "CRISTINE")!;
    expect(row.creditMinutes).toBe(720);
    expect(row.issues).toContainEqual(
      expect.objectContaining({
        kind: "rest_under_24h",
        referenceId: "usb",
        message: expect.stringContaining("12h"),
      }),
    );
    expect(preview.summary.creditMinutes).toBe(14400);
  });
  it("identifica crédito de Liderança já homologado para não sugerir outro crédito integral", () => {
    const data = input();
    const source = cfsdT5SourceRows[2]!;
    data.internships = [
      {
        id: "cfsd",
        studentId: idOf(data, source.name),
        status: "prevista",
        shiftStatus: "publicado",
        activityCode: "apoio_ao_cfsd",
        axis: "lideranca",
        start: source.startsAt,
        end: source.endsAt,
        execution: { id: "execution", validationStatus: "homologado", approvedMinutes: 720 },
      },
    ];
    const row = buildCfsdT5Preview(data).rows[2]!;
    expect(row).toMatchObject({
      creditMinutes: 720,
      existingApprovedMinutes: 720,
      proposedDifferenceMinutes: 0,
    });
    expect(row.issues).toHaveLength(1);
    expect(row.issues[0]?.kind).toBe("existing_leadership");
  });
  it("não desconta nem converte crédito de GBM mesmo que o horário coincida", () => {
    const data = input();
    const source = cfsdT5SourceRows[2]!;
    data.internships = [
      {
        id: "usb",
        studentId: idOf(data, source.name),
        status: "prevista",
        shiftStatus: "publicado",
        activityCode: "usb",
        axis: "aph",
        start: source.startsAt,
        end: source.endsAt,
        execution: { id: "execution", validationStatus: "homologado", approvedMinutes: 720 },
      },
    ];
    const row = buildCfsdT5Preview(data).rows[2]!;
    expect(row).toMatchObject({ existingApprovedMinutes: 0, proposedDifferenceMinutes: 720 });
    expect(row.issues).toContainEqual(
      expect.objectContaining({ kind: "overlap", referenceId: "usb" }),
    );
  });
  it("exige conferência quando existe PDF próximo sem horários estruturados", () => {
    const data = input();
    data.pdfAssignments = [
      {
        id: "pdf",
        studentId: idOf(data, "FREDSON"),
        date: "2026-10-26",
        function: "Dia ao 1º Ano",
        status: "published",
        documentStatus: "published",
      },
    ];
    expect(buildCfsdT5Preview(data).rows[0]?.issues).toContainEqual(
      expect.objectContaining({ kind: "unknown_hours" }),
    );
  });
  it("o escopo não autoriza outros serviços, turmas, períodos ou funções", () => {
    const base = {
      policy: CFSD_T5_WEEK_ZERO_POLICY,
      supportedClass: "CFSD 2026.3",
      dutyFunction: "Cadete de Dia ao 1º Ano",
      startsAt: "2026-10-26T06:00:00-03:00",
      endsAt: "2026-10-27T06:00:00-03:00",
    };
    expect(cfsdLeadershipPreviewMinutes(base)).toBe(720);
    for (const change of [
      { policy: "abm" },
      { supportedClass: "CFSD 2026.4" },
      { dutyFunction: "Outro serviço" },
      { startsAt: "2026-11-01T06:00:00-03:00", endsAt: "2026-11-02T06:00:00-03:00" },
    ])
      expect(cfsdLeadershipPreviewMinutes({ ...base, ...change })).toBeNull();
    expect(cfsdLeadershipPreviewMinutes({ ...base, endsAt: "invalid" })).toBeNull();
  });
});
