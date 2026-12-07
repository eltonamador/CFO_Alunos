import type { ChangeImpact } from "../domain/changeImpact";
import { formatMinutes } from "../domain/workload";

const hours = (n: number | null) => (n === null ? "sem intervalo comparável" : formatMinutes(n));

export function ChangeImpactPanel({ impact }: { impact: ChangeImpact }) {
  return (
    <section
      className="space-y-3 rounded-md border bg-muted/20 p-3 text-sm"
      aria-label="Análise de impacto da alteração"
    >
      <h3 className="font-semibold">Análise de impacto da alteração</h3>
      <p className="text-xs text-muted-foreground">
        Conferida em {new Date(impact.asOf).toLocaleString("pt-BR", { timeZone: "America/Belem" })}.
        A confirmação recalcula os dados. Esta análise não altera a escala.
      </p>
      <div className="grid gap-3 lg:grid-cols-2">
        {impact.movements.map((m) => (
          <div key={m.name} className="rounded border bg-background p-3">
            <p className="font-semibold">{m.name}</p>
            <p>Atual: {m.current}</p>
            <p className="mt-1 font-medium">Se confirmado: {m.next}</p>
          </div>
        ))}
      </div>
      {impact.impediment && (
        <p className="rounded border border-amber-500/50 p-3 font-medium">{impact.impediment}</p>
      )}
      {impact.issues.map((issue, i) => (
        <p
          key={`${issue.code}-${i}`}
          role={issue.severity === "block" || issue.severity === "warning" ? "alert" : undefined}
          className={`rounded border p-3 ${issue.severity === "block" ? "border-destructive text-destructive" : issue.severity === "warning" ? "border-amber-500/60" : "border-border"}`}
        >
          <strong>
            {issue.severity === "block"
              ? "Bloqueio obrigatório"
              : issue.severity === "warning"
                ? "Atenção"
                : "Observação"}
            :{" "}
          </strong>
          {issue.message}
        </p>
      ))}
      {impact.complete && impact.loads.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <caption className="mb-2 text-left font-semibold">
                Carga curricular dos envolvidos
              </caption>
              <thead>
                <tr>
                  {[
                    "Cadete",
                    "Homologadas",
                    "Reservas atuais",
                    "Alteração",
                    "Comprometidas antes → depois",
                  ].map((h) => (
                    <th key={h} className="p-2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {impact.loads.map((c) => (
                  <tr key={c.id} className="border-t">
                    <th className="p-2">{c.name}</th>
                    <td className="p-2">{hours(c.approved)}</td>
                    <td className="p-2">{hours(c.reserved)}</td>
                    <td className="p-2">
                      {c.delta > 0 ? "+" : c.delta < 0 ? "−" : ""}
                      {hours(Math.abs(c.delta))}
                    </td>
                    <td className="p-2">
                      {hours(c.before)} → {hours(c.after)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {impact.loads
            .filter((c) => c.confirmed > 0)
            .map((c) => (
              <p key={c.id} className="text-xs">
                {c.name}: {hours(c.confirmed)} incluídas por confirmação da Coordenação de
                09/10/2026, conciliadas por participação sem duplicação.
              </p>
            ))}
          <p>
            Diferença de horas da turma:{" "}
            <strong>
              {hours(impact.rangeBefore)} → {hours(impact.rangeAfter)}
            </strong>
            .
          </p>
          <p className="text-xs text-muted-foreground">
            Comprometidas = homologadas + reservas ativas. Pedidos pendentes não somam horas. Dia ao
            1º Ano orienta descanso e desgaste, sem crédito curricular. As horas executadas dependem
            de homologação.
          </p>
          <details>
            <summary className="cursor-pointer font-medium">Comparar todos os cadetes</summary>
            <ul className="mt-2 space-y-1">
              {impact.cohort.map((c) => (
                <li key={c.id}>
                  {c.name}: {hours(c.approved)} homologadas + {hours(c.reserved)} reservadas;
                  comprometidas {hours(c.before)} → {hours(c.after)}
                </li>
              ))}
            </ul>
          </details>
          <details>
            <summary className="cursor-pointer font-medium">
              Descanso, noites e fins de semana
            </summary>
            <div className="mt-2 grid gap-3 lg:grid-cols-2">
              {impact.rest.map((r) => (
                <div key={r.name} className="rounded border p-2">
                  <p className="font-semibold">{r.name}</p>
                  <p>
                    Descanso antes / depois do destino: {hours(r.restBefore)} / {hours(r.restAfter)}
                  </p>
                  <p>
                    Menor descanso conhecido: {hours(r.before.minimumRestMinutes)} →{" "}
                    {hours(r.after.minimumRestMinutes)}
                  </p>
                  <p>
                    Máximo de intervalos exatos de 24h em 28 dias:{" "}
                    {r.before.maximumExactRestIn28Days} → {r.after.maximumExactRestIn28Days}
                  </p>
                  <p>
                    Horas de fim de semana: {hours(r.before.weekendMinutes)} →{" "}
                    {hours(r.after.weekendMinutes)}
                  </p>
                  <p>
                    Maior sequência de fins de semana: {r.before.weekendStreak} →{" "}
                    {r.after.weekendStreak}
                  </p>
                  <p>
                    Plantões com pernoite: {r.nightsBefore} → {r.nightsAfter}
                  </p>
                </div>
              ))}
            </div>
          </details>
          {impact.alternatives.length > 0 && (
            <p>
              Outras opções com menor carga e sem bloqueio identificado nesta conferência:{" "}
              {impact.alternatives.map((a) => `${a.name} (${hours(a.committed)})`).join("; ")}.
              Confira também a necessidade de oportunidade na modalidade antes de escolher.
            </p>
          )}
          {!impact.issues.some((i) => i.severity === "block") && (
            <p>
              Nenhum bloqueio obrigatório identificado nesta conferência. O banco revalida os
              critérios na confirmação.
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function ChangeAnalysisFields({
  impact,
  pending,
  refresh,
}: {
  impact: ChangeImpact | null;
  pending: boolean;
  refresh: () => void;
}) {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy={pending}>
      {pending ? (
        <p>Conferindo horas, disponibilidade e impacto…</p>
      ) : impact ? (
        <ChangeImpactPanel impact={impact} />
      ) : (
        <p>
          Selecione os envolvidos para conferir o impacto. Se a consulta falhar, atualize a análise.
        </p>
      )}
      <input type="hidden" name="impactFingerprint" value={impact?.fingerprint ?? ""} />
      <button type="button" onClick={refresh} className="min-h-11 font-semibold underline">
        Atualizar análise
      </button>
      {impact?.requiresJustification && (
        <label className="block space-y-1">
          <span className="font-medium">Justificativa para prosseguir apesar dos alertas</span>
          <textarea
            aria-label="Justificativa para prosseguir apesar dos alertas"
            name="analysisNote"
            required
            minLength={20}
            maxLength={180}
            className="min-h-24 w-full rounded border bg-background p-2"
            placeholder="Explique a necessidade operacional e como será acompanhada a perda de horas ou de oportunidade. Sem diagnóstico."
          />
          <span className="block text-xs text-muted-foreground">
            Será registrada no histórico. Não libera bloqueios obrigatórios.
          </span>
        </label>
      )}
    </div>
  );
}
