import { randomUUID } from "node:crypto";
import type { CfsdActivity } from "../infrastructure/cfsdContext";
import type { CfsdAbmContext } from "../infrastructure/cfsdAbm";
import { CFSD_T5_WEEK_ZERO_POLICY } from "../domain/cfsdCredit";
import { formatMinutes } from "../domain/workload";
import { CfsdAbmLinkForm, CfsdAbmDecisionForm } from "./CfsdAbmForms";
import { CfsdHomologationForm } from "./CfsdForms";

const date = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Belem",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
export function CfsdAbmPanel({
  activity,
  context,
  editable,
}: {
  activity: CfsdActivity;
  context: CfsdAbmContext;
  editable: boolean;
}) {
  if (![CFSD_T5_WEEK_ZERO_POLICY, "cfsd_t4_batismo_2026_11_12h", "cfsd_t4_selva_2026_11_12h"].includes(activity.creditPolicy ?? "")) return null;
  const linkedSources = new Set(
    context.links
      .filter((link) => link.status !== "cancelado")
      .map((link) => link.dutyAssignmentId),
  );
  const available = context.sources.filter((source) => !linkedSources.has(source.id) && Date.parse(source.start) >= Date.parse(activity.startsAt) && Date.parse(source.end) <= Date.parse(activity.endsAt));
  return (
    <section className="space-y-4 rounded-md border p-4" aria-label="Conciliação dos serviços ABM">
      <h3 className="font-semibold">
        Dia ao 1º Ano e apoio já cadastrados — conciliação curricular
      </h3>
      <p className="text-sm">
        Vincule o compromisso existente ao apoio ao CFSD desta atividade. A escala, a função e os horários ABM
        permanecem na origem. Cada participação integral terá 12h de Liderança; rascunhos não
        reservam horas e a homologação exige atesto.
      </p>
      {editable && available.length ? (
        <details>
          <summary className="cursor-pointer font-medium">Vincular serviço ABM existente</summary>
          <div className="mt-3">
            <CfsdAbmLinkForm
              activityId={activity.id}
              requestId={randomUUID()}
              sources={available}
            />
          </div>
        </details>
      ) : null}
      {context.links
        .filter((link) => link.activityId === activity.id)
        .map((link) => (
          <article
            key={link.id}
            id={"conciliacao-" + link.id}
            className="space-y-3 rounded-md bg-muted/40 p-3"
          >
            <h4 className="font-medium">
              {link.number} · {link.name} · {date(link.startsAt)} → {date(link.endsAt)}
            </h4>
            <p className="text-sm">
              {activity.creditPolicy === "cfsd_t4_selva_2026_11_12h" ? "Função conciliada" : "Função no documento"}: {link.sourceFunction}. Função preservada no sistema:{" "}
              {link.registeredRole === "aluno_dia" ? "Dia ao 1º Ano" : "Apoio ao Dia ao 1º Ano"}.
            </p>
            <p className="text-sm">Conciliação: {link.reason}</p>
            <p className="text-sm">
              {link.status === "rascunho"
                ? "Vínculo em rascunho, sem reserva."
                : link.status === "cancelado"
                  ? "Vínculo descartado, com serviço original preservado."
                  : link.record
                    ? formatMinutes(link.record.approvedMinutes ?? 0) + " homologadas em Liderança."
                    : link.sourceMatches
                      ? "12h de Liderança reservadas, aguardando atesto."
                      : "Reserva suspensa para conferir a fonte."}
            </p>
            {!link.sourceMatches && link.status !== "cancelado" ? (
              <p role="alert" className="text-sm text-destructive">
                O serviço ABM mudou desde a conferência. As horas já homologadas foram preservadas.
                Atualize a conciliação antes de conceder crédito; eventual retirada exige nova
                versão com zero e justificativa.
              </p>
            ) : null}
            {editable && link.status === "rascunho" ? (
              <div className="grid gap-4 md:grid-cols-2">
                {link.sourceMatches ? <CfsdAbmDecisionForm linkId={link.id} /> : null}
                <CfsdAbmDecisionForm linkId={link.id} discard />
              </div>
            ) : null}
            {editable && link.status === "confirmado" && (link.sourceMatches || link.record) ? (
              <details>
                <summary className="cursor-pointer font-medium">
                  Atestar e homologar o crédito de Liderança
                </summary>
                <div className="mt-3">
                  <CfsdHomologationForm
                    key={link.id + ":" + (link.record?.id ?? "initial") + ":" + link.sourceMatches}
                    sourceKind="abm"
                    creditPolicy={activity.creditPolicy}
                    supervisor={activity.supervisor}
                    participant={{
                      id: link.id,
                      studentId: link.studentId,
                      name: link.name,
                      number: link.number,
                      status: "prevista",
                      record: link.record,
                    }}
                    turn={{
                      id: link.id,
                      activityId: activity.id,
                      mission: link.sourceFunction,
                      startsAt: link.startsAt,
                      endsAt: link.endsAt,
                      plannedMinutes: (Date.parse(link.endsAt) - Date.parse(link.startsAt)) / 60000,
                      curricularMinutes: link.creditMinutes,
                      status: "publicado",
                      participants: [],
                    }}
                  />
                </div>
              </details>
            ) : null}
          </article>
        ))}
    </section>
  );
}
