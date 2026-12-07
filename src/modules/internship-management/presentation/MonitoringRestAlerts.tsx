import type { MonitoringSnapshot } from "../domain/monitoring";
import { formatMinutes } from "../domain/workload";

export function MonitoringRestAlerts({ snapshot }: { snapshot: MonitoringSnapshot }) {
  const issues = snapshot.restIssues;
  const unresolved = issues.filter((issue) => !issue.historicalReference).length;
  const date = (value: string) => new Intl.DateTimeFormat("pt-BR", {
    timeZone: snapshot.timezone, dateStyle: "short", timeStyle: "short",
  }).format(new Date(value));
  return <section aria-labelledby="rest-heading" className={`rounded-xl border p-4 text-sm ${unresolved ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/30" : "bg-card"}`}>
    <h2 id="rest-heading" className="font-semibold">Descanso nas escalas com horário conhecido</h2>
    <p className="mt-1">{snapshot.totals.shortRests} intervalo(s) abaixo de 24h · {snapshot.totals.overlappingServices} sobreposição(ões).
      {issues.length > 0 ? ` ${issues.length - unresolved} com atesto histórico identificado; ${unresolved} para conferir.` : " Nenhuma ocorrência identificada."}</p>
    {issues.length > 0 ? <details className="mt-3">
      <summary className="cursor-pointer font-semibold text-primary">Ver serviços e origem do aviso</summary>
      <ul className="mt-3 space-y-3">
        {issues.map((issue, index) => <li key={`${issue.studentId}-${index}`} className="rounded-lg border bg-card p-3">
          <p className="font-semibold">{issue.warName} · {issue.kind === "short_rest" ? `${formatMinutes(Math.round(issue.minutes))} entre os serviços` : "Sobreposição de serviços"}</p>
          <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
            <p><strong>{issue.previous.label}</strong><br />{date(issue.previous.startsAt)} a {date(issue.previous.endsAt)}</p>
            <p><strong>{issue.next.label}</strong><br />{date(issue.next.startsAt)} a {date(issue.next.endsAt)}</p>
          </div>
          <p className="mt-2 text-xs">{issue.historicalReference ? `Registro histórico atestado pela Coordenação. ${issue.historicalReference}` : "Conferir os registros e a necessidade de providência com a Coordenação."}</p>
          <a className="mt-2 inline-block text-xs font-semibold text-primary underline" href={`/coordenacao/estagio/agenda?cadete=${issue.studentId}`}>Consultar escala do cadete</a>
        </li>)}
      </ul>
    </details> : null}
    <p className="mt-2 text-xs text-muted-foreground">O histórico atestado permanece visível. Novas escalas exigem descanso mínimo de 24h. QTS e obrigações externas não estão comprovados como folga.</p>
  </section>;
}
