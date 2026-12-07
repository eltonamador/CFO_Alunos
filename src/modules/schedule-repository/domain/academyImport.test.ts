import { describe, expect, it } from "vitest";
import tokens from "../../../../tests/fixtures/schedules/academy-068.tokens.json";
import { emptyImportRow, previewScheduleRows, type ImportToken } from "./importPreview";

const expected = [
  ["2026-10-20", "MAJ MÁRCIO COSTA", "CAP JOSIANE", "CAP TRAJANO"],
  ["2026-10-21", "CAP NAHUM", "CAP PASTANA", "CAP VANESSA"],
  ["2026-10-22", "CAP TRAJANO", "CAP NAHUM", "TEN CECÍLIA"],
  ["2026-10-23", "CAP JOSIANE", "CAP PASTANA", "TEN HELLEN"],
  ["2026-10-24", "MAJ MÁRCIO COSTA", "CAP DIEGO"],
  ["2026-10-25", "CAP JOSIANE", "TEN DIONÍSIO"],
  ["2026-10-26", "CAP NAHUM", "CAP PASTANA", "CAP LADISLAU"],
];
const students = [
  {
    id: "cadet",
    classId: "class",
    registration: null,
    studentNumber: 1,
    fullName: "Cadete Josiane",
    warName: "JOSIANE",
  },
];
const officers = [{ person: "CAP JOSIANE", profileId: "josiane", registration: "" }];

function verify(input: ImportToken[]) {
  const rows = previewScheduleRows(
    input,
    students,
    officers,
    "Superior/Oficial de Dia · Academia",
    "officer",
  );
  expect(rows).toHaveLength(19);
  for (const [date, ...names] of expected) {
    const day = rows.filter((row) => row.date === date);
    expect(day.map((row) => row.person)).toEqual(names);
    expect(day.map((row) => [row.shift, row.startsAt, row.endsAt])).toEqual(
      names.length === 2
        ? [
            ["diurno", "07:00", "19:00"],
            ["noturno", "19:00", "07:00"],
          ]
        : [
            ["manha", "07:00", "13:00"],
            ["tarde", "13:00", "19:00"],
            ["noite", "19:00", "07:00"],
          ],
    );
  }
  expect(rows.every((row) => row.kind === "officer" && !row.studentId)).toBe(true);
  expect(
    rows.filter((row) => row.person === "CAP JOSIANE").every((row) => row.profileId === "josiane"),
  ).toBe(true);
  expect(rows.filter((row) => row.dutyFunction === "Superior de dia")).toHaveLength(2);
}

describe("importação da escala da Academia", () => {
  it("reconhece os 19 serviços da escala 068 com título fragmentado, sem confundir homônimos cadetes", () => {
    verify(tokens);
  });

  it("recompõe palavras separadas como nas coordenadas de OCR sem misturar as colunas", () => {
    const words = tokens.flatMap((token) => {
      let offset = 0;
      return token.text.split(" ").map((text) => {
        const width = (token.width * text.length) / token.text.length;
        const word = { ...token, text, x: token.x + offset, width };
        offset += (token.width * (text.length + 1)) / token.text.length;
        return word;
      });
    });
    verify(words);
  });

  it("não retorna cadetes quando o tipo é de oficiais e a tabela não é reconhecida", () => {
    const input = [
      { text: "20/10/2026 CADETE JOSIANE", page: 1, x: 0.1, y: 0.4, width: 0.5, height: 0.01 },
    ];
    expect(previewScheduleRows(input, students, officers, "Academia", "officer")).toEqual([]);
    expect(
      previewScheduleRows(input, students, officers, "Dia ao 1º Ano", "cadet")[0]?.studentId,
    ).toBe("cadet");
    expect(emptyImportRow("Oficial de dia", "2026-10-20", "officer").kind).toBe("officer");
  });

  it("identifica automaticamente o título de oficiais mesmo sem seleção explícita", () => {
    expect(previewScheduleRows(tokens, students, officers, "Escala")).toHaveLength(19);
  });
});
