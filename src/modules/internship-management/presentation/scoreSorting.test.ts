import { describe, expect, it } from "vitest";
import type { ScoreAverage, ScoreAverages, ScoreResult } from "../domain/scoring";
import { sortScoreRecords, sortScoreStudents, type ScoreSortColumn } from "./scoreSorting";

function average(value: number | null): ScoreAverage {
  return {
    average: value,
    count: value === null ? 0 : 1,
    sum: value,
    excludedCount: 0,
    historicalCount: 0,
    historicalCommonCount: 0,
    members: [],
  };
}
function student(number: string, score: number | null): ScoreAverages["students"][number] {
  return {
    studentId: number,
    studentNumber: number,
    warName: `Cadete ${number}`,
    overall: average(score),
    modalities: { usb: average(score), ar: average(score), guarda_vida: average(score) },
  };
}

describe("ordenação das médias internas", () => {
  const source = [
    student("10", 9.9),
    student("2", 9.9),
    student("3", null),
    student("4", 0),
    student("5", 10),
  ];
  const ids = (rows: typeof source) => rows.map((s) => s.studentId);

  it.each<ScoreSortColumn>(["overall", "usb", "ar", "guarda_vida"])(
    "%s usa valores numéricos, conserva zero e coloca ausência ao final nos dois sentidos",
    (column) => {
      expect(ids(sortScoreStudents(source, { column, direction: "ascending" }))).toEqual([
        "4",
        "2",
        "10",
        "5",
        "3",
      ]);
      expect(ids(sortScoreStudents(source, { column, direction: "descending" }))).toEqual([
        "5",
        "2",
        "10",
        "4",
        "3",
      ]);
    },
  );

  it("usa a modalidade selecionada, não a média geral ou uma nota de composição", () => {
    const a = student("1", 10);
    const b = student("2", 5);
    a.modalities.ar = average(0);
    expect(ids(sortScoreStudents([a, b], { column: "ar", direction: "ascending" }))).toEqual([
      "1",
      "2",
    ]);
    expect(ids(sortScoreStudents([a, b], { column: "overall", direction: "ascending" }))).toEqual([
      "2",
      "1",
    ]);
  });

  it("restaura ordem numérica e não altera objetos, médias ou a ordem da fonte", () => {
    const original = structuredClone(source);
    expect(ids(sortScoreStudents(source, { column: "cadet", direction: "ascending" }))).toEqual([
      "2",
      "3",
      "4",
      "5",
      "10",
    ]);
    expect(ids(sortScoreStudents(source, { column: "cadet", direction: "descending" }))).toEqual([
      "10",
      "5",
      "4",
      "3",
      "2",
    ]);
    sortScoreStudents(source, { column: "overall", direction: "descending" });
    expect(source).toEqual(original);
  });
});

describe("ordenação das notas individuais", () => {
  const record = (id: string, shiftScore: number | null, recordScore?: number) => ({
    id,
    result: { shiftScore, recordScore } as ScoreResult,
  });
  const source = [
    record("sem nota", null),
    record("regular", 8),
    record("histórico", null, 9),
    record("zero", 10, 0),
    record("empate", 8),
  ];

  it("usa a mesma nota exibida, incluindo exceções históricas e zero, preservando empates", () => {
    expect(sortScoreRecords(source, "ascending").map((r) => r.id)).toEqual([
      "zero",
      "regular",
      "empate",
      "histórico",
      "sem nota",
    ]);
    expect(sortScoreRecords(source, "descending").map((r) => r.id)).toEqual([
      "histórico",
      "regular",
      "empate",
      "zero",
      "sem nota",
    ]);
  });

  it("conserva a origem e permite voltar à ordem original", () => {
    const original = structuredClone(source);
    sortScoreRecords(source, "descending");
    expect(source).toEqual(original);
    expect(sortScoreRecords(source, "current")).toEqual(original);
  });
});
