import { notFound } from "next/navigation";
import { requireInternshipManager } from "@/modules/internship-management/presentation/access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { decideInternshipChangeAction } from "@/modules/internship-management/presentation/changeApprovalActions";
import { ScalePdfLinks } from "@/modules/internship-management/presentation/ScalePdfPanel";
import { formatMinutes } from "@/modules/internship-management/domain/workload";
import { reviewChangeFromDatabase } from "@/modules/internship-management/infrastructure/changeImpact";
import { incompleteChangeImpact } from "@/modules/internship-management/domain/changeImpact";
import { ChangeImpactPanel } from "@/modules/internship-management/presentation/ChangeImpactPanel";

export const dynamic = "force-dynamic";
export const metadata = { title: "Permuta de plantões — CFO Alunos" };

function date(value: string) {
  return new Date(value).toLocaleDateString("pt-BR", { timeZone: "America/Belem" });
}
function time(value: string) {
  return new Date(value).toLocaleTimeString("pt-BR", {
    timeZone: "America/Belem", hour: "2-digit", minute: "2-digit",
  });
}
function period(shift: { starts_at: string; ends_at: string }) {
  return `${time(shift.starts_at)}–${time(shift.ends_at)}${date(shift.starts_at) !== date(shift.ends_at) ? ` de ${date(shift.ends_at)}` : ""}`;
}
function week(dateValue: string) {
  const day = new Date(`${dateValue}T12:00:00Z`);
  const monday = new Date(day);
  monday.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return { start: monday.toISOString().slice(0, 10), end: sunday.toISOString().slice(0, 10) };
}

export default async function PairSwapPage({ params, searchParams }: {
  params: { id: string };
  searchParams?: { resultado?: string };
}) {
  const manager = await requireInternshipManager();
  const db = createSupabaseServerClient();
  const { data: request, error } = await db.from("internship_change_requests")
    .select("*").eq("id", params.id).maybeSingle();
  if (error || !request || request.change_type !== "permuta" || !request.other_assignment_id)
    notFound();
  const { data: assignments, error: assignmentsError } = await db.from("internship_assignments")
    .select("id,shift_id,student_id,status")
    .in("id", [request.assignment_id, request.other_assignment_id]);
  if (assignmentsError || assignments?.length !== 2)
    throw new Error("Não foi possível consultar as participações da permuta.");
  const first = assignments.find((item) => item.id === request.assignment_id)!;
  const second = assignments.find((item) => item.id === request.other_assignment_id)!;
  const shiftsResult = await db.from("internship_shifts")
    .select("id,site_id,activity_type_id,starts_at,ends_at,planned_minutes,program_id")
    .in("id", [first.shift_id, second.shift_id]);
  if (shiftsResult.error || shiftsResult.data?.length !== 2)
    throw new Error("Não foi possível consultar os plantões da permuta.");
  const firstShift = shiftsResult.data.find((item) => item.id === first.shift_id)!;
  const secondShift = shiftsResult.data.find((item) => item.id === second.shift_id)!;
  const cadetsResult = await db.rpc("internship_planning_cadets", { p_program_id: firstShift.program_id });
  if (cadetsResult.error || !cadetsResult.data)
    throw new Error("Não foi possível consultar os cadetes da permuta.");
  const firstCadet = cadetsResult.data.find((item) => item.id === first.student_id);
  const secondCadet = cadetsResult.data.find((item) => item.id === second.student_id);
  if (!firstCadet || !secondCadet) throw new Error("Cadetes da permuta indisponíveis.");
  const siteIds = [...new Set([firstShift.site_id, secondShift.site_id])];
  const [sitesResult, activitiesResult] = await Promise.all([
    db.from("internship_sites").select("id,name").in("id", siteIds),
    db.from("internship_activity_types").select("id,code,name")
      .in("id", [firstShift.activity_type_id, secondShift.activity_type_id]),
  ]);
  if (sitesResult.error || !sitesResult.data || activitiesResult.error || !activitiesResult.data)
    throw new Error("Não foi possível consultar os serviços da permuta.");
  const sites = sitesResult.data;
  const activities = activitiesResult.data;
  const affectedScales = [...new Map([firstShift, secondShift].map((shift) => {
    const site = sites.find((item) => item.id === shift.site_id)!;
    const isBeach = activities.find((item) => item.id === shift.activity_type_id)?.code === "guarda_vida";
    const target = isBeach
      ? { key: "praia", service: "praia" as const, name: "Guarda-vida · Praia", gbm: undefined }
      : { key: `gbm-${site.id}`, service: "gbm" as const, name: site.name, gbm: site };
    return [target.key, target] as const;
  })).values()];
  const shiftDates = [firstShift, secondShift].map((shift) => new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Belem",
  }).format(new Date(shift.starts_at)));
  const shiftDate = shiftDates[0];
  const minDate = [...shiftDates].sort()[0];
  const maxDate = [...shiftDates].sort()[1];
  const issued = request.status === "homologada"
    ? await db.from("internship_scale_numbers")
      .select("id,service,gbm_site_id,period_start,period_end")
      .eq("program_id", firstShift.program_id)
      .in("service", [...new Set(affectedScales.map((scale) => scale.service))])
      .is("voided_at", null)
      .lte("period_start", maxDate)
      .gte("period_end", minDate)
    : { data: [], error: null };
  if (issued.error) throw new Error("Não foi possível consultar as escalas emitidas.");
  const revisions = (issued.data ?? []).length
    ? await db.from("internship_scale_revisions")
      .select("scale_number_id,snapshot,revision")
      .in("scale_number_id", (issued.data ?? []).map((number) => number.id))
      .order("revision", { ascending: false })
    : { data: [], error: null };
  if (revisions.error) throw new Error("Não foi possível consultar as assinaturas dos PDFs.");
  const signatoryByNumber = new Map<string, "coordenador" | "supervisor">();
  for (const revision of revisions.data ?? []) {
    if (signatoryByNumber.has(revision.scale_number_id)) continue;
    const signatory = (revision.snapshot as { signatory?: string } | null)?.signatory;
    signatoryByNumber.set(revision.scale_number_id,
      signatory === "supervisor" ? "supervisor" : "coordenador");
  }
  const impact = request.status === "pendente"
    ? await reviewChangeFromDatabase(db, { assignmentId: first.id, otherAssignmentId: second.id }, { requestId: request.id })
      .catch(() => incompleteChangeImpact()) : null;
  const decisionBlocked = Boolean(impact && (!impact.complete || impact.issues.some(i => i.severity === "block")));
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <a href={`/coordenacao/estagio/agenda?inicio=${shiftDate}&fim=${shiftDate}&situacao=ativos`}
        className="text-sm font-semibold text-primary underline">← Voltar à agenda de {date(firstShift.starts_at)}</a>
      <div>
        <h1 className="font-display text-3xl font-bold">Permuta de plantões</h1>
        <p className="text-sm text-muted-foreground">
          {request.status === "pendente" ? "A escala ainda não foi alterada."
            : request.status === "homologada" ? "Permuta homologada e escala atualizada."
              : "Permuta recusada; a escala não foi alterada."}
        </p>
      </div>
      {searchParams?.resultado && (
        <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">
          {searchParams.resultado === "analise_justificativa" ? "Justifique em pelo menos 20 caracteres por que é necessário prosseguir apesar dos alertas."
            : "Não foi possível homologar. Atualize e confira novamente a análise: os dados podem ter mudado, a consulta pode estar incompleta ou há bloqueio obrigatório."}
        </p>
      )}
      <section className="rounded-lg border p-4">
        <h2 className="font-semibold">Antes e depois</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {[
            { cadet: firstCadet, current: firstShift, next: secondShift },
            { cadet: secondCadet, current: secondShift, next: firstShift },
          ].map(({ cadet, current, next }) => {
            const delta = (next.planned_minutes ?? 0) - (current.planned_minutes ?? 0);
            return (
            <div key={cadet.id} className="rounded-md border bg-muted/30 p-3 text-sm">
              <p className="font-semibold">{String(cadet.student_number ?? "").padStart(2, "0")} · {cadet.war_name}</p>
              <p>{request.status === "homologada" ? "Antes" : "Atual"}: {activities.find((activity) => activity.id === current.activity_type_id)?.name} · {sites.find((site) => site.id === current.site_id)?.name} · {formatMinutes(current.planned_minutes ?? 0)} · {date(current.starts_at)} · {period(current)}</p>
              <p className="font-medium text-primary">{request.status === "homologada" ? "Agora" : "Após homologar"}: {activities.find((activity) => activity.id === next.activity_type_id)?.name} · {sites.find((site) => site.id === next.site_id)?.name} · {formatMinutes(next.planned_minutes ?? 0)} · {date(next.starts_at)} · {period(next)}</p>
              {delta !== 0 && (
                <p className="text-muted-foreground">Carga prevista: {delta > 0 ? "+" : "−"}{formatMinutes(Math.abs(delta))}</p>
              )}
            </div>
          ); })}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Cada cadete assume os horários, a função e a carga prevista da vaga de destino. A permuta ajusta as reservas; as horas executadas dependem da homologação do serviço.</p>
        {shiftDates[0] !== shiftDates[1] && <p className="mt-2 text-sm text-muted-foreground">Entre dias, as horas reservadas são iguais. Confira também descanso, QTS, noites e fins de semana antes da decisão. O banco revalida os impedimentos ao homologar.</p>}
        <p className="mt-3 text-sm">Motivo: {request.reason}</p>
      </section>
      {impact && <ChangeImpactPanel impact={impact} />}
      {request.status === "pendente" && manager.role === "coordenacao" && (
        <section className="space-y-3 rounded-lg border p-4 text-sm">
          <h2 className="font-semibold">Decisão da Coordenação</h2>
          <p>Ao homologar, os dois cadetes trocam de plantão juntos. O sistema verifica disponibilidade e descanso; se houver conflito, nada muda.</p>
          <div className="flex flex-wrap items-end gap-3">
            <form action={decideInternshipChangeAction}>
              <input type="hidden" name="requestId" value={request.id} />
              <input type="hidden" name="decision" value="homologar" />
              <input type="hidden" name="impactFingerprint" value={impact?.fingerprint ?? ""} />
              {(shiftDates[0] !== shiftDates[1] || impact?.requiresJustification) && <label className="mb-2 block">Justificativa da homologação e dos alertas
                <input name="note" required minLength={impact?.requiresJustification ? 20 : 5} maxLength={500}
                  placeholder="Conferi descanso, equidade, noites e fins de semana"
                  className="block h-11 w-full rounded-md border bg-background px-3" />
              </label>}
              <button type="submit" disabled={decisionBlocked} className="min-h-11 rounded-md bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50">
                Homologar os dois plantões
              </button>
            </form>
            <form action={decideInternshipChangeAction} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="requestId" value={request.id} />
              <input type="hidden" name="decision" value="recusar" />
              <label>Motivo da recusa
                <input name="note" required minLength={5} maxLength={500}
                  className="block h-11 rounded-md border bg-background px-3" />
              </label>
              <button type="submit" className="min-h-11 rounded-md border px-4 font-semibold">Recusar</button>
            </form>
          </div>
        </section>
      )}
      {request.status === "homologada" && (
        <section className="space-y-3 rounded-lg border p-4">
          <h2 className="font-semibold">Publicar as escalas atualizadas</h2>
          <p className="text-sm text-muted-foreground">
            Baixe os PDFs dos serviços afetados e encaminhe as versões atualizadas. Se já havia emissão
            arquivada para o mesmo período, o PDF atualizado mantém o número e registra a retificação.
            Se não havia, será a primeira emissão. Confira a assinatura antes de compartilhar.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {affectedScales.map((scale) => {
              const dates = [firstShift, secondShift]
                .filter((shift) => scale.service === "praia"
                  ? activities.find((activity) => activity.id === shift.activity_type_id)?.code === "guarda_vida"
                  : shift.site_id === scale.gbm?.id)
                .map((shift) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Belem" })
                  .format(new Date(shift.starts_at)));
              const periods = (issued.data ?? [])
                .filter((number) => number.service === scale.service
                  && number.gbm_site_id === (scale.gbm?.id ?? null)
                  && dates.some((day) => number.period_start <= day && number.period_end >= day))
                .map((number) => ({ start: number.period_start, end: number.period_end, id: number.id }));
              for (const day of dates) {
                if (periods.some((period) => period.start <= day && period.end >= day)) continue;
                const fallback = week(day);
                if (!periods.some((period) => period.start === fallback.start && period.end === fallback.end))
                  periods.push({ ...fallback, id: `new-${scale.key}-${day}` });
              }
              periods.sort((left, right) => left.start.localeCompare(right.start));
              return <div key={scale.key} className="space-y-3 rounded-md border p-3">
                <h3 className="font-semibold">{scale.name}</h3>
                {periods.map((period) => (
                  <div key={period.id} className="space-y-2 text-sm">
                    <p>{period.start.split("-").reverse().join("/")} a {period.end.split("-").reverse().join("/")}
                      {period.id.startsWith("new-") ? " · primeira emissão" : " · escala já emitida"}</p>
                    <p className="text-xs text-muted-foreground">Assinatura: {signatoryByNumber.get(period.id) === "supervisor" ? "Supervisor do CFO" : "Coordenador do CFO"}</p>
                    <ScalePdfLinks start={period.start} end={period.end}
                      service={scale.service} gbm={scale.gbm} signatory={signatoryByNumber.get(period.id) ?? "coordenador"} />
                  </div>
                ))}
              </div>;
            })}
          </div>
        </section>
      )}
    </div>
  );
}
