import {
  internalRecordScore,
  scoreModalityLabels,
  type ScoreAverages,
  type ScoreConversion,
} from "../domain/scoring";

export const scoreSortLabels = {
  cadet: "Número do cadete",
  overall: "Média geral parcial",
  ...scoreModalityLabels,
} as const;
export type ScoreSortColumn = keyof typeof scoreSortLabels;
export type ScoreSortDirection = "ascending" | "descending";
export type ScoreSort = { column: ScoreSortColumn; direction: ScoreSortDirection };
export type RecordScoreOrder = "current" | ScoreSortDirection;

type Student = ScoreAverages["students"][number];
const names = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

function compareCadets(a: Student, b: Student) {
  if (a.studentNumber === null && b.studentNumber !== null) return 1;
  if (a.studentNumber !== null && b.studentNumber === null) return -1;
  return (
    names.compare(a.studentNumber ?? "", b.studentNumber ?? "") ||
    names.compare(a.warName ?? "", b.warName ?? "") ||
    names.compare(a.studentId, b.studentId)
  );
}

// Ausência de nota não é zero e fica ao final nos dois sentidos.
function compareScores(a: number | null, b: number | null, direction: ScoreSortDirection) {
  if (a === null || !Number.isFinite(a)) return b === null || !Number.isFinite(b) ? 0 : 1;
  if (b === null || !Number.isFinite(b)) return -1;
  return (a - b) * (direction === "ascending" ? 1 : -1);
}

export function sortScoreStudents(students: readonly Student[], sort: ScoreSort): Student[] {
  const { column, direction } = sort;
  return [...students].sort((a, b) => {
    if (column === "cadet") {
      return compareCadets(a, b) * (direction === "ascending" ? 1 : -1);
    }
    const scoreA = column === "overall" ? a.overall : a.modalities[column];
    const scoreB = column === "overall" ? b.overall : b.modalities[column];
    return compareScores(scoreA.average, scoreB.average, direction) || compareCadets(a, b);
  });
}

export function sortScoreRecords<T extends Pick<ScoreConversion, "result">>(
  records: readonly T[],
  order: RecordScoreOrder,
): T[] {
  if (order === "current") return [...records];
  return [...records].sort((a, b) =>
    compareScores(internalRecordScore(a.result), internalRecordScore(b.result), order),
  );
}
