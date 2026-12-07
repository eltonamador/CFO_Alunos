import type { CfsdT5Preview } from "../application/cfsdT5Preview";
import { formatMinutes } from "../domain/workload";

const date = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Belem",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

export function CfsdT5PreviewPanel({ preview }: { preview: CfsdT5Preview }) {
  return (
    <section className="space-y-4" aria-labelledby="cfsd-t5-preview-title">
      <h1 id="cfsd-t5-preview-title" className="text-2xl font-bold">
        Prévia do apoio ao CFSD T5 — Liderança
      </h1>
      <p className="text-sm">
        Semana Zero, de 26 a 30/10/2026, com término em 31/10 às 06h. Por decisão da Coordenação,
        todas as funções desta escala, incluindo Dia ao 1º Ano e apoio, recebem 12h de Liderança por
        participação. J. Borges e Ariadne participam em dois dias diferentes: 24h cada.
      </p>
      <p role="status" className="rounded-md border bg-muted/40 p-3 text-sm">
        Prévia somente para conferência: {preview.summary.participations} participações de{" "}
        {preview.summary.cadets} cadetes; {formatMinutes(preview.summary.creditMinutes)} propostas.
        Horas já homologadas para estas participações:{" "}
        {formatMinutes(preview.summary.existingApprovedMinutes)}. Nenhuma reserva, escala ou hora é
        gravada nesta tela.
      </p>
      <p className="text-sm text-muted-foreground">
        Os horários operacionais do PDF são preservados. Um serviço indicado como 24h recebe crédito
        proposto de 12h nesta autorização. Os compromissos já cadastrados devem ser conciliados, sem
        criar um segundo serviço. Alertas não retiram participantes da prévia nem alteram escalas. A
        conferência abrange duplicidades e intervalos próximos; o futuro lançamento ainda exige
        atesto e validação operacional completa.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="mb-2 text-left font-medium">
            {preview.summary.alreadyScheduledParticipations} participações com compromisso ABM já
            cadastrado; {preview.summary.roleDifferences} divergências de função.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="p-2">
                Linha
              </th>
              <th scope="col" className="p-2">
                Cadete
              </th>
              <th scope="col" className="p-2">
                Função no PDF
              </th>
              <th scope="col" className="p-2">
                Período no PDF
              </th>
              <th scope="col" className="p-2">
                Crédito proposto
              </th>
              <th scope="col" className="p-2">
                Conferência dos registros
              </th>
            </tr>
          </thead>
          <tbody>
            {preview.rows.map((row) => (
              <tr key={row.sourceRow} className="border-t align-top">
                <td className="p-2">{row.sourceRow}</td>
                <th scope="row" className="p-2 font-medium">
                  {row.studentNumber} · {row.registeredName}
                </th>
                <td className="p-2">{row.dutyFunction}</td>
                <td className="p-2">
                  {date(row.startsAt)} → {date(row.endsAt)} ({row.operationalMinutes / 60}h)
                </td>
                <td className="p-2">{formatMinutes(row.creditMinutes)}</td>
                <td className="p-2">
                  {row.issues.length ? (
                    <ul className="list-disc space-y-1 pl-4">
                      {row.issues.map((issue) => (
                        <li key={issue.kind + ":" + issue.referenceId}>{issue.message}</li>
                      ))}
                    </ul>
                  ) : (
                    "Sem correspondência ou alerta nos registros consultados."
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer font-medium">Totais propostos por cadete</summary>
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          {preview.cadets.map((cadet) => (
            <li key={cadet.studentId}>
              {cadet.number} · {cadet.name}: {cadet.participations} participação(ões),{" "}
              {formatMinutes(cadet.creditMinutes)}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
