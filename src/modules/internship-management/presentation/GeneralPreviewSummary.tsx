import { generalPreviewWorkloads, workloadRange } from "../domain/generalPreview";
import type { WeeklyChoice, WeeklyContext } from "../domain/weeklyPlanning";
import { formatMinutes } from "../domain/workload";

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Belem",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
export function GeneralPreviewSummary({
  context,
  plan,
}: {
  context: WeeklyContext;
  plan: WeeklyChoice[];
}) {
  const rows = generalPreviewWorkloads(context, plan);
  const services = [...(context.registeredServices ?? [])].sort(
    (a, b) =>
      (a.startsAt ?? a.date).localeCompare(b.startsAt ?? b.date) || a.id.localeCompare(b.id),
  );
  const names = new Map(context.cadets.map((cadet) => [cadet.id, cadet.war_name]));
  const duties = services.filter((service) => service.kind === "permanencia");
  const pending = plan.filter((choice) => choice.error).length;
  return (
    <section aria-label="Equidade da prévia geral" className="space-y-4 rounded-lg border p-4">
      <div>
        <h3 className="text-lg font-semibold">Equidade da escala geral</h3>
        <p className="text-sm text-muted-foreground">
          Horas curriculares homologadas e reservas, incluindo Liderança no apoio ao CFSD, orientam a prioridade de menor carga. Dia ao 1º Ano entra nas
          folgas e nos desempates. Somente o crédito CFSD T5 expressamente vinculado entra em Liderança,
          sem somar novamente a ocupação ABM. As folgas também são
          conferidas com serviços anteriores e posteriores à semana.
        </p>
        <p className="text-sm text-muted-foreground">
          Praias integrais futuras abrangidas pela autorização projetam 9h curriculares,
          incluindo mobilização e desmobilização, com a jornada operacional preservada.
          Projeções e reservas dependem do cumprimento e da homologação; serviços parciais
          não recebem a hora adicional integral por suposição.
        </p>
      </div>
      <p className="text-sm font-medium">
        {plan.length - pending}/{plan.length} vagas sem bloqueio · Diferença de carga entre os
        cadetes: {formatMinutes(workloadRange(rows.map((row) => row.committedMinutes)))} →{" "}
        {formatMinutes(workloadRange(rows.map((row) => row.projectedMinutes)))}.
      </p>
      {!!context.coordinationConfirmedApprovals?.length && (
        <p className="text-sm text-muted-foreground">
          Homologadas incluem a confirmação da Coordenação de 09/10/2026:{" "}
          {context.coordinationConfirmedApprovals
            .map(
              (approval) => `${names.get(approval.studentId)} (${formatMinutes(approval.minutes)})`,
            )
            .join(" e ")}
          . Essas participações não são somadas novamente nas reservas.
        </p>
      )}
      {pending > 0 && (
        <p role="status" className="text-sm text-amber-800">
          Revise {pending} vaga(s) pendente(s). Os totais incluem as escolhas desta prévia.
        </p>
      )}
      {!duties.length && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          Nenhum serviço do Dia ao 1º Ano cadastrado para este período. Cadastre esses serviços e
          gere novamente para conferir todas as folgas.
        </p>
      )}
      {context.instructionCount === 0 && (
        <p className="text-sm text-muted-foreground">
          Nenhuma instrução do QTS cadastrada para este período. Novos compromissos exigem atualizar
          a prévia.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-xs sm:text-sm">
          <caption className="mb-2 text-left text-sm font-medium">
            Carga dos {rows.length} cadetes antes e depois
          </caption>
          <thead>
            <tr className="border-b">
              {[
                "Cadete",
                "Homologadas",
                "Reservas atuais",
                "Carga atual",
                "+ GBM",
                "+ Praia",
                "Projetada",
                "Dia ao 1º Ano no período",
              ].map((label) => (
                <th key={label} scope="col" className="p-2">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b">
                <th scope="row" className="p-2 font-medium">
                  {String(row.student_number ?? "").padStart(2, "0")} · {row.war_name}
                </th>
                {[
                  row.approvedMinutes,
                  row.reservedMinutes,
                  row.committedMinutes,
                  row.gbmMinutes,
                  row.beachMinutes,
                  row.projectedMinutes,
                ].map((value, index) => (
                  <td key={index} className="whitespace-nowrap p-2">
                    {formatMinutes(value)}
                  </td>
                ))}
                <td className="p-2">
                  {formatMinutes(row.permanenceMinutes)}
                  {row.unknownPermanenceCount > 0
                    ? ` · ${row.unknownPermanenceCount} sem horário informado`
                    : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer text-sm font-medium">
          Compromissos já cadastrados · GBM, praia e Dia ao 1º Ano ({services.length})
        </summary>
        {!services.length ? (
          <p className="mt-3 text-sm">Nenhum compromisso cadastrado neste período.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {services.map((service) => (
              <li key={`${service.kind}:${service.id}`}>
                <strong>{names.get(service.studentId) ?? "Cadete"}</strong> · {service.label} ·{" "}
                {service.startsAt && service.endsAt
                  ? `${dateTime.format(new Date(service.startsAt))}–${dateTime.format(new Date(service.endsAt))}`
                  : `${service.date.split("-").reverse().join("/")} · horário não informado`}
              </li>
            ))}
          </ul>
        )}
      </details>
    </section>
  );
}
