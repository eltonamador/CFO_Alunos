import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, homePathForRole } from "@/modules/identity/presentation/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { canManageActivityCatalog } from "@/modules/internship-management/domain/activityCatalog";
import { loadCfsdContext } from "@/modules/internship-management/infrastructure/cfsdContext";
import { loadCfsdAbmContext } from "@/modules/internship-management/infrastructure/cfsdAbm";
import { CfsdAbmPanel } from "@/modules/internship-management/presentation/CfsdAbmPanel";
import { CFSD_T5_WEEK_ZERO_POLICY } from "@/modules/internship-management/domain/cfsdCredit";
import { readAll } from "@/modules/internship-management/infrastructure/readAll";
import { formatMinutes } from "@/modules/internship-management/domain/workload";
import {
  CfsdActivityForm,
  CfsdTurnForm,
  CfsdTurnDecisionForm,
  CfsdHomologationForm,
} from "@/modules/internship-management/presentation/CfsdForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Apoio ao CFSD — Liderança" };
const date = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Belem",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));

export default async function CfsdPage({ searchParams }: { searchParams?: { programa?: string } }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canManageActivityCatalog(session)) redirect(homePathForRole(session.role));
  const db = createSupabaseServerClient();
  const programs = await readAll((from, to) =>
    db
      .from("internship_programs")
      .select("id,name,status")
      .order("starts_on", { ascending: false })
      .order("id")
      .range(from, to),
  );
  const program = searchParams?.programa
    ? programs.find((row) => row.id === searchParams.programa)
    : programs.find((row) => row.status === "publicado");
  const [context, cadets, hours, abm] = program
    ? await Promise.all([
        loadCfsdContext(db, program.id),
        readAll((from, to) =>
          db
            .rpc("internship_planning_cadets", { p_program_id: program.id })
            .order("id")
            .range(from, to),
        ),
        db.rpc("internship_leadership_workload", { p_program_id: program.id }),
        loadCfsdAbmContext(db, program.id),
      ])
    : [null, [], null, null];
  if (hours?.error) throw new Error("Não foi possível conferir as horas de Liderança.");
  const editable = program?.status === "publicado";
  return (
    <div className="space-y-6">
      <Link href="/coordenacao/estagio" className="text-sm text-primary underline">
        Voltar ao estágio
      </Link>
      <h1 className="text-2xl font-bold">Apoio ao CFSD — Liderança</h1>
      <p className="text-sm text-muted-foreground">
        Apoio ao CFSD na vertente Liderança, com autorização, atesto e crédito por atividade.
        Semana Zero T5: CFSD 2026.3. Batismo de Fogo T4: CFSD 2026.2.
        Os vínculos com Dia ao 1º Ano e apoio preservam os compromissos ABM originais,
        sem duplicar ocupação ou horas.
      </p>
      {program ? (
        <Link
          href={"/coordenacao/estagio/cfsd/previa-t5?programa=" + program.id}
          className="inline-flex min-h-11 items-center rounded-md border px-4 text-sm font-medium"
        >
          Conferir prévia das 20 participações — sem gravar
        </Link>
      ) : null}
      <form className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          Programa de estágio
          <select
            name="programa"
            defaultValue={program?.id ?? ""}
            className="ml-2 min-h-11 max-w-full rounded-md border bg-background px-3"
          >
            <option value="" disabled>
              Selecione
            </option>
            {programs.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name} · {row.status}
              </option>
            ))}
          </select>
        </label>
        <button className="min-h-11 rounded-md border px-4 font-medium">Consultar programa</button>
      </form>
      {!program || !context ? (
        <p role="status">
          Selecione um programa de estágio publicado para cadastrar as atividades.
        </p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Horas da vertente Liderança</CardTitle>
              <CardDescription>
                Subtotal já incluído no total do estágio. Rascunhos não reservam horas. A
                homologação encerra a reserva, inclusive quando aprova zero.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      <th className="p-2">Cadete</th>
                      <th className="p-2">Homologadas</th>
                      <th className="p-2">Realizadas</th>
                      <th className="p-2">Reservadas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cadets.map((cadet) => {
                      const total = hours?.data?.find((row) => row.student_id === cadet.id);
                      return (
                        <tr key={cadet.id} className="border-t">
                          <td className="p-2">
                            {cadet.student_number} · {cadet.war_name}
                          </td>
                          <td className="p-2">
                            {formatMinutes(Number(total?.approved_minutes ?? 0))}
                          </td>
                          <td className="p-2">
                            {formatMinutes(Number(total?.performed_minutes ?? 0))}
                          </td>
                          <td className="p-2">
                            {formatMinutes(Number(total?.reserved_minutes ?? 0))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
          {editable ? (
            <Card>
              <CardHeader>
                <CardTitle>Nova atividade de apoio ao CFSD</CardTitle>
              </CardHeader>
              <CardContent>
                <CfsdActivityForm
                  key={program.id}
                  programId={program.id}
                  requestId={randomUUID()}
                  defaultCreditPolicy={CFSD_T5_WEEK_ZERO_POLICY}
                />
              </CardContent>
            </Card>
          ) : (
            <p role="status">Programa disponível somente para consulta.</p>
          )}
          {context.activities.map((activity) => (
            <section
              key={activity.id}
              className="space-y-4 rounded-lg border p-4"
              aria-labelledby={`activity-${activity.id}`}
            >
              <h2 id={`activity-${activity.id}`} className="text-lg font-semibold">
                {activity.title}
              </h2>
              <p className="text-sm">
                {activity.location} · {date(activity.startsAt)} até {date(activity.endsAt)} ·
                Supervisor: {activity.supervisor}
              </p>
              <p className="text-sm">Documento autorizador: {activity.documentReference}</p>
              {abm ? <CfsdAbmPanel activity={activity} context={abm} editable={editable} /> : null}
              {editable ? (
                <details className="rounded-md border p-3">
                  <summary className="cursor-pointer font-medium">
                    Cadastrar novo turno em rascunho
                  </summary>
                  <div className="mt-4">
                    <CfsdTurnForm
                      key={activity.id}
                      activity={activity}
                      requestId={randomUUID()}
                      cadets={cadets}
                      sources={context.sources}
                    />
                  </div>
                </details>
              ) : null}
              {context.turns
                .filter((turn) => turn.activityId === activity.id)
                .map((turn) => (
                  <article key={turn.id} className="space-y-3 rounded-md border p-4">
                    <h3 className="font-semibold">
                      {date(turn.startsAt)} → {date(turn.endsAt)} ·{" "}
                      {turn.status === "rascunho"
                        ? "Rascunho"
                        : turn.status === "publicado"
                          ? "Confirmado na escala"
                          : "Descartado / cancelado"}
                    </h3>
                    <p className="text-sm">
                      Missão: {turn.mission} · {formatMinutes(turn.plannedMinutes)} operacionais
                      {" · "}
                      {formatMinutes(turn.curricularMinutes ?? turn.plannedMinutes)} curriculares
                      por cadete
                    </p>
                    {turn.participants.map((participant) => (
                      <div
                        key={participant.id}
                        id={`participacao-${participant.id}`}
                        className="space-y-2 rounded-md bg-muted/40 p-3"
                      >
                        <p className="font-medium">
                          {participant.number} · {participant.name} ·{" "}
                          {participant.record?.validationStatus === "homologado"
                            ? `${formatMinutes(participant.record.approvedMinutes ?? 0)} homologadas`
                            : turn.status === "publicado"
                              ? "Aguardando execução / homologação"
                              : "Sem crédito homologado"}
                        </p>
                        {editable &&
                        turn.status === "publicado" &&
                        participant.status === "prevista" ? (
                          <details>
                            <summary className="cursor-pointer text-sm font-medium">
                              {participant.record
                                ? "Conferir atesto e corrigir por nova versão"
                                : "Registrar atesto e homologar horas"}
                            </summary>
                            <div className="mt-4">
                              <CfsdHomologationForm
                                key={participant.record?.id ?? participant.id}
                                turn={turn}
                                participant={participant}
                                supervisor={activity.supervisor}
                                creditPolicy={activity.creditPolicy}
                              />
                            </div>
                          </details>
                        ) : null}
                      </div>
                    ))}
                    {editable && turn.status === "rascunho" ? (
                      <div className="grid gap-4 md:grid-cols-2">
                        <CfsdTurnDecisionForm turnId={turn.id} />
                        <CfsdTurnDecisionForm turnId={turn.id} discard />
                      </div>
                    ) : null}
                  </article>
                ))}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
