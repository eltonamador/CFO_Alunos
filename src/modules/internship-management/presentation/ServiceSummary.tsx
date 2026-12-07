import { evaluationDate } from "../domain/evaluation";
import { formatMinutes } from "../domain/workload";

export type ServiceInformation = {
  siteName: string;
  activityName: string;
  resourceName?: string | null;
  vehiclePrefix?: string | null;
  entryAt?: string | null;
  exitAt?: string | null;
};

export function ServiceSummary({
  startsAt,
  endsAt,
  plannedMinutes,
  supervisor,
  service,
}: {
  startsAt: string;
  endsAt: string;
  plannedMinutes: number;
  supervisor?: string | null;
  service?: ServiceInformation;
}) {
  return (
    <section
      aria-label="Resumo do serviço"
      className="overflow-hidden rounded-lg border border-primary/20 bg-primary/5 text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-primary/15 p-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-muted-foreground">Local / GBM</p>
          <p className="break-words text-lg font-semibold">
            {service?.siteName ?? "Confira o local na escala"}
          </p>
        </div>
        <div className="rounded-md border border-primary/20 bg-background px-4 py-2">
          <p className="text-xs text-muted-foreground">Carga prevista</p>
          <p className="text-xl font-bold tabular-nums text-primary">
            {formatMinutes(plannedMinutes)}
          </p>
        </div>
      </div>
      <dl className="grid gap-4 p-4 sm:grid-cols-2">
        {service && (
          <div>
            <dt className="text-xs text-muted-foreground">Tipo de serviço</dt>
            <dd className="mt-1 font-semibold">{service.activityName}</dd>
          </div>
        )}
        {service && (
          <div>
            <dt className="text-xs text-muted-foreground">Viatura / posto</dt>
            <dd className="mt-1 break-words font-semibold">
              {service.vehiclePrefix || service.resourceName || "Não informado na ficha"}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-xs text-muted-foreground">Início previsto</dt>
          <dd className="mt-1 font-medium tabular-nums">{evaluationDate(startsAt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Término previsto</dt>
          <dd className="mt-1 font-medium tabular-nums">{evaluationDate(endsAt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Entrada registrada</dt>
          <dd className="mt-1 font-medium tabular-nums">
            {service?.entryAt ? evaluationDate(service.entryAt) : "Sem ponto de entrada"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Saída registrada</dt>
          <dd className="mt-1 font-medium tabular-nums">
            {service?.exitAt ? evaluationDate(service.exitAt) : "Sem ponto de saída"}
          </dd>
        </div>
        <div className="rounded-md border bg-background p-3 sm:col-span-2">
          <dt className="text-xs text-muted-foreground">Oficial responsável pelo serviço</dt>
          <dd className="mt-1 break-words text-base font-semibold">
            {supervisor || "A confirmar"}
          </dd>
        </div>
      </dl>
    </section>
  );
}
