import { requireInternshipManager } from "@/modules/internship-management/presentation/access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadInternshipMonitoring } from "@/modules/internship-management/infrastructure/monitoring";
import { MonitoringTable } from "@/modules/internship-management/presentation/MonitoringTable";
import { MonitoringComparison } from "@/modules/internship-management/presentation/MonitoringComparison";
import { MonitoringOverview } from "@/modules/internship-management/presentation/MonitoringOverview";
import { MonitoringRestAlerts } from "@/modules/internship-management/presentation/MonitoringRestAlerts";
import { formatMinutes } from "@/modules/internship-management/domain/workload";

export const metadata = { title: "Monitoramento do Estágio - Coordenação" };
export const dynamic = "force-dynamic";

function dateTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: timezone, dateStyle: "short", timeStyle: "short",
  }).format(new Date(value));
}

export default async function InternshipMonitoringPage() {
  await requireInternshipManager();
  const snapshot = await loadInternshipMonitoring(createSupabaseServerClient());
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="space-y-2">
        <a href="/coordenacao/estagio" className="text-sm text-primary underline">Voltar ao estágio</a>
        <h1 className="font-display text-3xl font-bold">Prazo, carga e descanso</h1>
        <p className="text-sm text-muted-foreground">{snapshot.programName} · retrato em {dateTime(snapshot.asOf, snapshot.timezone)}.</p>
      </header>
      <MonitoringOverview snapshot={snapshot} />
      <div className="rounded-xl border bg-card p-4 text-sm">
        <p><strong>{snapshot.rows.length} cadetes</strong> · {snapshot.totals.concludedCount} com 250 h homologadas · mínimo até {snapshot.endsOn} · meta de {formatMinutes(snapshot.targetMinutes)} por cadete.</p>
        <p className="mt-2">Último serviço publicado: <strong>{snapshot.lastPublishedEndsAt ? dateTime(snapshot.lastPublishedEndsAt, snapshot.timezone) : "nenhum"}</strong>. Após essa data, a escala não confirma novos plantões.</p>
        <p className="mt-2">Horas futuras e pendentes não contam como cumpridas. O cenário pessoal usa as últimas quatro semanas, somente após duas semanas de observação e três plantões homologados; a faixa mostra ritmos de 75% a 125% do observado, sem garantir vagas ou conclusão.</p>
      </div>
      <MonitoringRestAlerts snapshot={snapshot} />
      <div className="flex flex-wrap gap-3 text-sm">
        <a className="rounded-lg border px-4 py-3 font-semibold text-primary" href="/api/reports/estagio-monitoramento?format=xlsx">Baixar Excel gerencial</a>
        <a className="rounded-lg border px-4 py-3 font-semibold text-primary" href="/api/reports/estagio-monitoramento?format=pdf">Baixar PDF gerencial</a>
        <a className="rounded-lg border px-4 py-3 font-semibold text-primary" href="/coordenacao/estagio/semana">Planejar próxima semana</a>
      </div>
      <MonitoringTable rows={snapshot.rows} endsOn={snapshot.endsOn} />
      <MonitoringComparison snapshot={snapshot} />
    </div>
  );
}
