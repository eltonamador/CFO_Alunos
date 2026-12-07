import type { MonitoringSnapshot } from "../domain/monitoring";
import { monitoringProgress } from "../domain/monitoringProgress";
import { formatMinutes } from "../domain/workload";

function percentage(value: number) {
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(value)}%`;
}

export function MonitoringOverview({ snapshot }: { snapshot: MonitoringSnapshot }) {
  const progress = monitoringProgress(snapshot);
  const cards = [
    { label: "Homologadas", value: snapshot.totals.officialMinutes, detail: `${percentage(progress.completedPercent)} do mínimo cumprido`, color: "text-emerald-700 dark:text-emerald-400" },
    { label: "Faltam para o mínimo", value: snapshot.totals.remainingMinutes, detail: `${percentage(progress.remainingPercent)} ainda a cumprir`, color: "text-foreground" },
    { label: "Encerradas pendentes", value: snapshot.totals.pendingMinutes, detail: `${percentage(progress.pendingPercent)} do mínimo · aguardam homologação`, color: "text-amber-700 dark:text-amber-400" },
    { label: "Futuras publicadas", value: snapshot.totals.futureMinutes, detail: `${percentage(progress.futurePercent)} do mínimo · ainda serão realizadas`, color: "text-sky-700 dark:text-sky-400" },
  ];
  const deadline = new Intl.DateTimeFormat("pt-BR", { timeZone: snapshot.timezone }).format(new Date(`${snapshot.endsOn}T12:00:00-03:00`));
  return <section aria-label="Progresso da turma e prazo" className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div className="grid gap-3 sm:grid-cols-2">
      {cards.map((card) => <div className="rounded-xl border bg-card p-4" key={card.label}>
        <p className="text-sm text-muted-foreground">{card.label}</p>
        <p className={`mt-1 text-2xl font-bold tabular-nums ${card.color}`}>{formatMinutes(card.value)}</p>
        <p className="mt-2 text-xs text-muted-foreground">{card.detail}</p>
      </div>)}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 sm:col-span-2">
        <div>
          <p className="text-sm text-muted-foreground">Necessário por semana · turma inteira</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{formatMinutes(Math.round(snapshot.totals.neededWeeklyMinutes))}</p>
        </div>
        <p className="text-sm text-muted-foreground">Média de <strong className="text-foreground">{formatMinutes(snapshot.rows.length ? Math.round(snapshot.totals.neededWeeklyMinutes / snapshot.rows.length) : 0)}</strong><br />por cadete / semana até {deadline}</p>
      </div>
      <p className="text-xs text-muted-foreground sm:col-span-2">Pendentes e futuras já fazem parte das horas que faltam. Só a homologação aumenta o percentual cumprido.</p>
    </div>
    <figure className="flex flex-col items-center justify-center rounded-xl border bg-card p-5">
      <figcaption className="text-base font-semibold">Quanto já cumprimos</figcaption>
      <p className="mt-1 text-xs text-muted-foreground">Mínimo da turma: {formatMinutes(progress.required)}</p>
      <div className="relative my-4 h-40 w-40">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100" role="img" aria-label={`${percentage(progress.completedPercent)} do mínimo homologado; ${percentage(progress.remainingPercent)} a cumprir`}>
          <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" className="stroke-muted" />
          <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" pathLength="100" strokeDasharray={`${progress.completedPercent} 100`} className="stroke-emerald-600 dark:stroke-emerald-400" />
        </svg>
        <div aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold tabular-nums">{percentage(progress.completedPercent)}</span>
          <span className="text-xs text-muted-foreground">homologado</span>
        </div>
      </div>
      <div className="flex w-full justify-between gap-2 text-xs">
        <p><span aria-hidden="true" className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-600" />Cumprido <strong>{percentage(progress.completedPercent)}</strong></p>
        <p><span aria-hidden="true" className="mr-1 inline-block h-2 w-2 rounded-full bg-muted-foreground/40" />Falta <strong>{percentage(progress.remainingPercent)}</strong></p>
      </div>
      <div className="mt-5 w-full border-t pt-4">
        <p className="flex justify-between gap-2 text-sm"><span>Prazo até {deadline}</span><strong>{progress.daysLeft} dias restantes</strong></p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Prazo transcorrido" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.elapsedPercent)}>
          <div className="h-full rounded-full bg-sky-600" style={{ width: `${progress.elapsedPercent}%` }} />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{percentage(progress.elapsedPercent)} do prazo transcorrido.</p>
      </div>
    </figure>
  </section>;
}
