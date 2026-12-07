import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession, homePathForRole } from "@/modules/identity/presentation/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { ActivityCatalogForm } from "@/modules/internship-management/presentation/ActivityCatalogForm";
import { ModalityLimitsPanel } from "@/modules/internship-management/presentation/ModalityLimitsPanel";
import {
  canManageActivityCatalog,
  trainingAxes,
} from "@/modules/internship-management/domain/activityCatalog";
import { readAll } from "@/modules/internship-management/infrastructure/readAll";
import { formatMinutes } from "@/modules/internship-management/domain/workload";

export const metadata = { title: "Modalidades de estágio - Coordenação" };
export const dynamic = "force-dynamic";

export default async function ActivityCatalogPage({
  searchParams,
}: {
  searchParams?: { programa?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canManageActivityCatalog(session)) redirect(homePathForRole(session.role));
  const db = createSupabaseServerClient();
  const programs = await readAll((from, to) =>
    db
      .from("internship_programs")
      .select("id,name,status,starts_on")
      .order("starts_on", { ascending: false })
      .order("id")
      .range(from, to),
  );
  const program = searchParams?.programa
    ? programs.find((row) => row.id === searchParams.programa)
    : programs[0];
  const [activities, shifts, limits] = program
    ? await Promise.all([
        readAll((from, to) =>
          db
            .from("internship_activity_types")
            .select(
              "id,program_id,code,name,description,training_axis,default_minutes,requires_operation_plan,active",
            )
            .eq("program_id", program.id)
            .order("name")
            .order("id")
            .range(from, to),
        ),
        readAll((from, to) =>
          db
            .from("internship_shifts")
            .select("id,activity_type_id")
            .eq("program_id", program.id)
            .neq("status", "rascunho")
            .order("id")
            .range(from, to),
        ),
        readAll((from, to) =>
          db
            .from("internship_modality_limits")
            .select(
              "id,starts_on,ends_on,blocked_activity_codes,blocked_site_types,priority_activity_codes,cadet:students!inner(war_name,student_number)",
            )
            .eq("program_id", program.id)
            .eq("active", true)
            .order("starts_on")
            .order("id")
            .range(from, to),
        ),
      ])
    : [[], [], []];
  const activityNames = new Map(activities.map((row) => [row.code, row.name]));
  const siteNames: Record<string, string> = { gbm: "GBM", praia: "Praia", abm: "ABM" };
  const activityName = (code: string) => activityNames.get(code) ?? code;
  const limitRows = limits.map((row) => ({
    id: row.id,
    cadet: [row.cadet.student_number, row.cadet.war_name]
      .filter((part) => part != null)
      .join(" · "),
    startsOn: row.starts_on.split("-").reverse().join("/"),
    endsOn: row.ends_on?.split("-").reverse().join("/") ?? null,
    blocked: [
      ...row.blocked_activity_codes.map(activityName),
      ...row.blocked_site_types.map((site) => siteNames[site] ?? site),
    ],
    priority: row.priority_activity_codes.map(activityName),
  }));
  const used = new Set(shifts.map((row) => row.activity_type_id));
  const closed = program?.status === "encerrado";
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/coordenacao/estagio" className="text-sm text-primary underline">
          Voltar ao estágio
        </Link>
        <h1 className="text-2xl font-bold">Modalidades de estágio</h1>
        <Link
          href={`/coordenacao/estagio/cfsd${program ? `?programa=${program.id}` : ""}`}
          className="inline-block text-sm text-primary underline"
        >
          Cadastrar atividades e turnos de apoio ao CFSD T5
        </Link>
        <p className="text-sm text-muted-foreground">
          Defina as modalidades e suas vertentes. O crédito de horas depende da execução comprovada
          e da homologação de cada participação.
        </p>
      </div>
      {programs.length ? (
        <form className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium">
            Programa de estágio
            <select
              name="programa"
              defaultValue={program?.id ?? ""}
              className="ml-2 min-h-11 max-w-full rounded-md border bg-background px-3"
            >
              {programs.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                  {row.status === "encerrado" ? " (encerrado)" : ""}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="min-h-11 rounded-md border px-4 font-medium">
            Consultar programa
          </button>
        </form>
      ) : null}
      {!program ? (
        <p role="status">
          {programs.length
            ? "Programa não encontrado. Selecione um programa da lista."
            : "Cadastre um programa de estágio para configurar suas modalidades."}
        </p>
      ) : (
        <>
          <ModalityLimitsPanel key={program.id} limits={limitRows} readOnly={closed} />
          <Card>
            <CardHeader>
              <CardTitle>Liderança — Apoio ao CFSD</CardTitle>
              <CardDescription>
                A turma T5 corresponde ao CFSD 2026.3. Na escala da Semana Zero de 26 a 30/10/2026,
                todas as 20 participações, incluindo Dia ao 1º Ano e apoio, recebem crédito proposto
                de 12h de Liderança cada. Esse enquadramento específico não se estende
                automaticamente a outros serviços ABM.
              </CardDescription>
            </CardHeader>
          </Card>
          {closed ? (
            <p role="status">Programa encerrado: modalidades disponíveis somente para consulta.</p>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Nova modalidade</CardTitle>
                <CardDescription>
                  Use uma modalidade para diferentes jornadas e missões. A duração informada é uma
                  sugestão inicial.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ActivityCatalogForm key={program.id} programId={program.id} />
              </CardContent>
            </Card>
          )}
          {!closed &&
          !activities.some((row) => row.code === "apoio_cfsd" || row.code === "apoio_ao_cfsd") ? (
            <Card>
              <CardHeader>
                <CardTitle>Cadastrar Apoio ao CFSD</CardTitle>
                <CardDescription>
                  Definição inicial com vertente Liderança e duração sugerida de 12 horas.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ActivityCatalogForm key={`${program.id}-cfsd`} programId={program.id} cfsd />
              </CardContent>
            </Card>
          ) : null}
          <section aria-labelledby="registered-modalities" className="space-y-3">
            <h2 id="registered-modalities" className="text-lg font-semibold">
              Modalidades cadastradas
            </h2>
            {!activities.length ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma modalidade cadastrada neste programa.
              </p>
            ) : null}
            {activities.map((activity) => (
              <details key={JSON.stringify(activity)} className="rounded-lg border p-4">
                <summary className="cursor-pointer font-medium">
                  {activity.name} ·{" "}
                  {trainingAxes.find((axis) => axis.value === activity.training_axis)?.label ??
                    activity.training_axis}{" "}
                  · {formatMinutes(activity.default_minutes)} ·{" "}
                  {activity.active ? "Ativa" : "Inativa"}
                </summary>
                <div className="mt-4">
                  {closed ? (
                    <p className="whitespace-pre-line text-sm">
                      {activity.description || "Sem descrição adicional."}
                    </p>
                  ) : (
                    <ActivityCatalogForm
                      programId={program.id}
                      activity={activity}
                      inUse={used.has(activity.id)}
                    />
                  )}
                </div>
              </details>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
