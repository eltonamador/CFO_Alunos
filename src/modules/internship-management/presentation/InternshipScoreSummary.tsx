import {
  scoreDisplay,
  scoreModalityLabels,
  type ScoreReleasePayload,
} from "../domain/scoring";

const day = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Belem", dateStyle: "short" }).format(
    new Date(value),
  );

/** Nota do estágio do próprio cadete. Mesma tela na prévia da Coordenação e no portal do aluno. */
export function InternshipScoreSummary({
  score,
  linkToEvaluation = true,
}: {
  score: ScoreReleasePayload;
  linkToEvaluation?: boolean;
}) {
  return (
    <section className="space-y-4 rounded-lg border bg-card p-4 text-sm">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-semibold">Nota do estágio</h2>
        <p className="text-3xl font-bold">{scoreDisplay(score.finalScore)}</p>
        {score.band && (
          <p>
            {score.band.label} <span className="text-muted-foreground">({score.band.range})</span>
          </p>
        )}
      </div>
      {score.modalities.map((m) => (
        <div key={m.code} className="space-y-2">
          <h3 className="font-semibold">
            {m.label}: {scoreDisplay(m.score)}{" "}
            <span className="font-normal text-muted-foreground">
              · {m.count} {m.count === 1 ? "plantão computado" : "plantões computados"}
            </span>
          </h3>
          <table className="w-full text-left">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="py-1 font-medium">Data</th>
                <th className="py-1 font-medium">Comum (40%)</th>
                <th className="py-1 font-medium">Técnico (60%)</th>
                <th className="py-1 font-medium">Nota do plantão</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {m.services.map((s) => (
                <tr key={s.evaluationId}>
                  <td className="py-1">
                    {linkToEvaluation ? (
                      <a href={`#avaliacao-${s.evaluationId}`} className="text-primary underline">
                        {day(s.startsAt)}
                      </a>
                    ) : (
                      day(s.startsAt)
                    )}
                  </td>
                  <td className="py-1">{scoreDisplay(s.commonScore)}</td>
                  <td className="py-1">{scoreDisplay(s.technicalScore)}</td>
                  <td className="py-1 font-medium">{scoreDisplay(s.score)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {score.notComputed.length > 0 && (
        <div className="space-y-1">
          <h3 className="font-semibold">Plantões registrados fora da média</h3>
          <ul className="list-disc pl-5">
            {score.notComputed.map((n) => (
              <li key={n.evaluationId}>
                {day(n.startsAt)} · {scoreModalityLabels[n.modality]}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">
            {score.notComputed.some((n) => n.reason === "pendencia")
              ? "Há registro pendente de revisão pela Coordenação."
              : "Registrados para acompanhamento pedagógico. Não compõem a média por não atingir a observação mínima de 50% dos critérios em cada bloco (Anexo IV, itens 5.1 e 5.2). As horas não são afetadas."}
          </p>
        </div>
      )}
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer font-semibold">Como a nota foi calculada</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            Regra: Norma de Estágio Supervisionado do CFO 2026, Anexo IV, aprovada em 12/10/2026.
          </li>
          <li>Conceitos: A = 10 · E = 8 · R = 5 · I = 0. N não pontua e sai do cálculo.</li>
          <li>
            Nota do plantão = bloco comum × 40% + bloco técnico × 60%, desde que ao menos 50% dos
            critérios de cada bloco tenham sido observados.
          </li>
          <li>
            Nota da modalidade = média simples dos plantões válidos. Nota final = média das três
            modalidades (USB/APH, AR/Salvamento e Prevenção Aquática).
          </li>
          <li>Duas casas decimais, com arredondamento ao final de cada cálculo.</li>
          <li>
            Os conceitos de cada plantão estão na respectiva ficha. Pedidos de revisão seguem a
            Norma de Estágio, por meio da Coordenação.
          </li>
        </ul>
      </details>
      {score.publishedAt && (
        <p className="text-xs text-muted-foreground">
          Publicada em {day(score.publishedAt)} · versão {score.releaseVersion}
        </p>
      )}
    </section>
  );
}
