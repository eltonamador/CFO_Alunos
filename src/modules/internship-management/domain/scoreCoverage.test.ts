import { describe, expect, it } from "vitest";
import {
  scoreCoverageComparison,
  withoutHistoricalCommon,
  type ScoreAverage,
  type ScoreAverages,
} from "./scoring";

function average(scores: { score: number; exception?: boolean }[]): ScoreAverage {
  const members = scores.map((item, index) => ({
    conversionId: `conversion-${index}`,
    evaluationId: `evaluation-${index}`,
    assignmentId: `assignment-${index}`,
    revision: 1,
    startsAt: null,
    score: item.score,
    reviewId: `review-${index}`,
    reviewSequence: 1,
    applicability: "historica" as const,
    historicalCommon: item.exception ?? false,
  }));
  const sum = scores.reduce((total, item) => total + item.score, 0);
  return {
    average: scores.length ? sum / scores.length : null,
    sum: scores.length ? sum : null,
    count: scores.length,
    excludedCount: 0,
    historicalCount: scores.length,
    historicalCommonCount: scores.filter((item) => item.exception).length,
    members,
  };
}

describe("comparação das médias sem exceções de bloco comum", () => {
  it("retém referências históricas regulares e o zero observado, sem alterar a origem", () => {
    const source = average([{ score: 10, exception: true }, { score: 8 }, { score: 0 }]);
    const original = structuredClone(source);
    const result = withoutHistoricalCommon(source);
    expect(result).toMatchObject({
      average: 4,
      sum: 8,
      count: 2,
      historicalCount: 2,
      historicalCommonCount: 0,
    });
    expect(result.members.map((member) => member.conversionId)).toEqual([
      "conversion-1",
      "conversion-2",
    ]);
    expect(source).toEqual(original);
  });

  it("retorna ausência de média quando só existem exceções, sem converter a ausência em zero", () => {
    expect(
      withoutHistoricalCommon(
        average([
          { score: 8, exception: true },
          { score: 10, exception: true },
        ]),
      ),
    ).toMatchObject({ average: null, sum: null, count: 0, members: [] });
    expect(withoutHistoricalCommon(average([]))).toMatchObject({
      average: null,
      sum: null,
      count: 0,
    });
  });

  it("conta combinações cadete/modalidade, distingue ausência e dependência, e ignora a média geral", () => {
    const data: ScoreAverages = {
      version: "media-interna-modalidade-v1",
      includedCount: 7,
      excludedCount: 0,
      historicalCommonCount: 5,
      groupsWithScores: 4,
      possibleGroups: 6,
      missing: [],
      excluded: [],
      students: [
        {
          studentId: "a",
          studentNumber: "1",
          warName: "Alfa",
          modalities: {
            usb: average([
              { score: 8, exception: true },
              { score: 10, exception: true },
            ]),
            ar: average([{ score: 10, exception: true }, { score: 6 }]),
            guarda_vida: average([]),
          },
          overall: average([{ score: 10, exception: true }]),
        },
        {
          studentId: "b",
          studentNumber: "2",
          warName: "Beta",
          modalities: {
            usb: average([{ score: 0 }]),
            ar: average([]),
            guarda_vida: average([
              { score: 8, exception: true },
              { score: 9, exception: true },
            ]),
          },
          overall: average([{ score: 8, exception: true }]),
        },
      ],
    };
    const original = structuredClone(data);
    expect(scoreCoverageComparison(data)).toEqual({
      withoutExceptions: 2,
      historicalOnly: [
        { studentId: "a", studentNumber: "1", warName: "Alfa", modality: "usb", count: 2 },
        { studentId: "b", studentNumber: "2", warName: "Beta", modality: "guarda_vida", count: 2 },
      ],
    });
    expect(data).toEqual(original);
    // Uma nova nota regular elimina a dependência; não exige ajuste de números fixos na tela.
    data.students[0]!.modalities.usb = average([{ score: 8, exception: true }, { score: 7 }]);
    expect(scoreCoverageComparison(data).withoutExceptions).toBe(3);
    expect(scoreCoverageComparison(data).historicalOnly).toHaveLength(1);
  });
});
