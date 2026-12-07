import { evaluationDate } from "../domain/evaluation";
import {
  missingAverageGuidance,
  scoreCoverageComparison,
  scoreModalityLabels,
  type ScoreAverages,
  type ScoreMissingAverage,
  type ScoreModality,
} from "../domain/scoring";

// Agrupa apenas diagnósticos iguais, preservando os casos ligados a um plantão específico.
function groupMissing(rows: ScoreMissingAverage[]) {
  const groups = new Map<string, ScoreMissingAverage[]>();
  for (const row of rows) {
    const key = JSON.stringify([row.reasonCode, row.assignmentId, row.exclusionReasons]);
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function ScoreCoverageSummary({ data }: { data: ScoreAverages }) {
  const modalities = Object.keys(scoreModalityLabels) as ScoreModality[];
  const comparison = scoreCoverageComparison(data);
  return (
    <section
      aria-labelledby="score-coverage-title"
      className="space-y-3 rounded-lg bg-muted/50 p-4"
    >
      <div>
        <h3 id="score-coverage-title" className="text-xl font-semibold">
          Cobertura das médias por modalidade
        </h3>
        <p className="text-sm text-muted-foreground">
          {data.students.length} cadetes com registros × 3 modalidades. Cada combinação de cadete e
          modalidade conta uma vez, independentemente da quantidade de avaliações.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border bg-card p-3">
          <p className="font-semibold">Médias internas</p>
          <p className="text-2xl font-bold">
            {data.groupsWithScores} de {data.possibleGroups}
          </p>
          <p className="text-sm">Incluem as exceções históricas homologadas.</p>
          <p className="text-sm">{data.missing.length} combinações sem média interna.</p>
        </div>
        <div className="rounded-md border bg-card p-3">
          <p className="font-semibold">Sem exceções históricas</p>
          <p className="text-2xl font-bold">
            {comparison.withoutExceptions} de {data.possibleGroups}
          </p>
          <p className="text-sm">Consideram apenas as notas calculadas pelos dois blocos.</p>
          <p className="text-sm">
            {data.possibleGroups - comparison.withoutExceptions} combinações sem média neste
            recorte.
          </p>
        </div>
      </div>
      {comparison.historicalOnly.length > 0 ? (
        <div className="space-y-2 rounded-md border border-amber-500 bg-amber-50 p-3 text-sm dark:bg-amber-950/30">
          <p className="font-semibold">
            {comparison.historicalOnly.length} médias dependem exclusivamente dos históricos
          </p>
          <p>
            Existem notas internas nesses casos, mas todas usam apenas o bloco comum. Sem essa
            exceção, a média fica indisponível; não vira zero.
          </p>
          <ul className="space-y-1">
            {modalities.map((modality) => {
              const dependent = comparison.historicalOnly.filter(
                (row) => row.modality === modality,
              );
              return dependent.length ? (
                <li key={modality}>
                  <strong>{scoreModalityLabels[modality]}: </strong>
                  {dependent
                    .map(
                      (s) =>
                        `${s.studentNumber?.padStart(2, "0") ?? "—"} · ${s.warName ?? "Cadete"}`,
                    )
                    .join("; ")}
                </li>
              ) : null;
            })}
          </ul>
          <p>
            Falta uma nota homologada com observação mínima nos dois blocos, na modalidade indicada.
          </p>
        </div>
      ) : null}
      <p className="text-sm text-muted-foreground">
        A comparação preserva todas as avaliações e decisões. Excluir as exceções deste recorte não
        torna as demais notas oficiais nem calcula a nota final.
      </p>
      <div className="grid gap-3 lg:grid-cols-3">
        {modalities.map((modality) => {
          const missing = data.missing.filter((row) => row.modality === modality);
          const calculated = data.students.filter((s) => s.modalities[modality].count > 0).length;
          const withoutExceptions = data.students.filter((s) =>
            s.modalities[modality].members.some((member) => !member.historicalCommon),
          ).length;
          return (
            <section
              key={modality}
              aria-label={`Cobertura de ${scoreModalityLabels[modality]}`}
              className="rounded-md border bg-card p-3"
            >
              <h4 className="flex items-center justify-between gap-2 font-semibold">
                <span>{scoreModalityLabels[modality]}</span>
                <span>
                  {calculated} de {data.students.length}
                </span>
              </h4>
              <p className="text-sm">
                {withoutExceptions} de {data.students.length} sem exceções históricas
              </p>
              <p className="mb-3 text-sm text-muted-foreground">
                {missing.length} sem média interna
              </p>
              {missing.length === 0 ? (
                <p className="text-sm">Todos os cadetes deste quadro têm média.</p>
              ) : (
                <ul className="space-y-4 text-sm">
                  {groupMissing(missing).map((group) => {
                    const item = group[0];
                    if (!item) return null;
                    const [reason, nextStep] = missingAverageGuidance[item.reasonCode];
                    return (
                      <li
                        key={`${item.reasonCode}:${item.studentId}`}
                        className="space-y-2 border-t pt-3"
                      >
                        <p className="font-semibold">
                          {group
                            .map(
                              (s) =>
                                `${s.studentNumber?.padStart(2, "0") ?? "—"} · ${s.warName ?? "Cadete"}`,
                            )
                            .join("; ")}
                        </p>
                        <p>{reason}</p>
                        {item.startsAt && item.endsAt ? (
                          <p className="text-xs text-muted-foreground">
                            {evaluationDate(item.startsAt)} a {evaluationDate(item.endsAt)}
                          </p>
                        ) : null}
                        {item.exclusionReasons.length > 0 ? (
                          <ul className="list-disc pl-4">
                            {item.exclusionReasons.map((reason) => (
                              <li key={reason}>{reason}</li>
                            ))}
                          </ul>
                        ) : null}
                        <p>
                          <span className="font-medium">O que falta: </span>
                          {nextStep}
                        </p>
                        {item.assignmentId ? (
                          <a
                            className="inline-block py-1 text-primary underline"
                            href={`/coordenacao/estagio/avaliacao/${item.assignmentId}`}
                          >
                            Consultar avaliação do plantão
                          </a>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Diagnóstico dos registros do sistema, atualizado junto com as médias. Ausência de média não
        equivale a zero.
      </p>
    </section>
  );
}
