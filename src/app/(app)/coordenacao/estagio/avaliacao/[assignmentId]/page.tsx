import { notFound, redirect } from "next/navigation";
import { isCfsdActivity } from "@/modules/internship-management/domain/cfsd";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireInternshipManager } from "@/modules/internship-management/presentation/access";
import { EvaluationInvite } from "@/modules/internship-management/presentation/EvaluationInvite";
import { EvaluationForm } from "@/modules/internship-management/presentation/EvaluationForm";
import { EvaluationReview } from "@/modules/internship-management/presentation/EvaluationReview";
import { EvaluationResult } from "@/modules/internship-management/presentation/EvaluationResult";
import { DispenseAssignmentForm } from "@/modules/internship-management/presentation/DispenseAssignmentForm";
import {
  HomologationForm,
  type HomologationProps,
} from "@/modules/internship-management/presentation/HomologationForm";
import { isDispensedWithoutCredit } from "@/modules/internship-management/domain/pending";
import { formatMinutes } from "@/modules/internship-management/domain/workload";
import { locationLabels } from "@/modules/internship-management/domain/attendance";
import { loadReviewShortcuts } from "@/modules/internship-management/infrastructure/reviewShortcuts";
import {
  evaluationVehiclePrefix,
  type OfficerContact,
} from "@/modules/internship-management/domain/officerContact";
import {
  belemDate,
  officerChoicesForShift,
} from "@/modules/internship-management/domain/officerDutyRoster";
import { loadOfficerDutiesForDates } from "@/modules/internship-management/infrastructure/officerRosters";
import {
  evaluationDate,
  evaluationStatus,
  type EvaluationContext,
  type EvaluationRatings,
} from "@/modules/internship-management/domain/evaluation";
export const dynamic = "force-dynamic";
export const metadata = { title: "Ficha de avaliação do estágio" };
export default async function ManageEvaluation({ params }: { params: { assignmentId: string } }) {
  const session = await requireInternshipManager();
  if (!z.string().uuid().safeParse(params.assignmentId).success) notFound();
  const db = createSupabaseServerClient();
  const [contextResult, rows, assignment, records, reports, points] = await Promise.all([
    db.rpc("internship_evaluation_assignment", { p_assignment_id: params.assignmentId }),
    db
      .from("internship_evaluations")
      .select("*")
      .eq("assignment_id", params.assignmentId)
      .order("version", { ascending: false }),
    db
      .from("internship_assignments")
      .select(
        "student_id, status, shift:internship_shifts(program_id,starts_at,ends_at,planned_minutes,planned_supervisor_name,resource:internship_resources(display_name),activity:internship_activity_types(code))",
      )
      .eq("id", params.assignmentId)
      .maybeSingle(),
    db.from("internship_execution_records").select("*").eq("assignment_id", params.assignmentId),
    db
      .from("internship_cadet_reports")
      .select("*")
      .eq("assignment_id", params.assignmentId)
      .order("reported_at", { ascending: false }),
    db
      .from("internship_attendance_points")
      .select("*")
      .eq("assignment_id", params.assignmentId)
      .order("recorded_at"),
  ]);
  if ([contextResult, rows, assignment, records, reports, points].some((result) => result.error))
    return <p role="alert">Não foi possível carregar a ficha. Tente novamente.</p>;
  if (isCfsdActivity(assignment.data?.shift?.activity?.code))
    redirect(`/coordenacao/estagio/cfsd?programa=${assignment.data?.shift?.program_id}#participacao-${params.assignmentId}`);
  const c = (contextResult.data ?? rows.data?.[0]?.context) as EvaluationContext | null;
  if (!c) notFound();
  const available = Boolean(contextResult.data);
  const open = rows.data?.find((e) => e.status === "aguardando");
  const latest = rows.data?.[0];
  const recipient = rows.data?.find((e) => e.source === "digital");
  const studentId = assignment.data?.student_id ?? latest?.student_id;
  const back = "/coordenacao/estagio#cadetes";
  const revised = new Set(records.data?.map((record) => record.revision_of_id));
  const current = records.data?.find((record) => !revised.has(record.id));
  const dispensed = isDispensedWithoutCredit(current);
  const pendingReview = !dispensed && latest?.status === "respondida" ? latest : undefined;
  const earlyExit = reports.data?.find(
    (report) => report.report_type === "saida_antecipada" && report.reported_exit_at,
  );
  const shift = assignment.data?.shift;
  const homologation: HomologationProps | undefined =
    available && studentId && shift
      ? {
          assignmentId: params.assignmentId,
          studentId,
          startsAt: shift.starts_at,
          endsAt: shift.ends_at,
          plannedMinutes: shift.planned_minutes ?? 0,
          service: {
            siteName: c.site_name,
            activityName: c.activity_name,
            resourceName: shift.resource?.display_name,
            vehiclePrefix: evaluationVehiclePrefix(latest?.details),
            entryAt: points.data?.find((point) => point.point_type === "entrada")?.recorded_at,
            exitAt: points.data?.find((point) => point.point_type === "saida")?.recorded_at,
          },
          supervisor:
            latest?.evaluator_name ??
            current?.supervisor_name ??
            points.data?.find((point) => point.supervisor_name)?.supervisor_name ??
            shift.planned_supervisor_name,
          current,
          evaluationReference:
            latest && ["respondida", "liberada"].includes(latest.status)
              ? `Avaliação ${latest.source === "papel" ? "em papel" : "digital"} ${latest.id} · versão ${latest.version}`
              : undefined,
          evaluationStatus: pendingReview || dispensed ? undefined : latest?.status,
          earlyExitAt: earlyExit?.reported_exit_at,
          earlyExitReason: earlyExit?.reason,
          now: new Date().toISOString(),
        }
      : undefined;
  const [shortcuts, officerResult, dopDuties] = await Promise.all([
    available && studentId && shift
      ? loadReviewShortcuts(db, shift.program_id, Date.now(), params.assignmentId)
      : Promise.resolve({} as Awaited<ReturnType<typeof loadReviewShortcuts>>),
    shift
      ? db.rpc("internship_officer_choices", { p_program_id: shift.program_id })
      : Promise.resolve({ data: [], error: null }),
    loadOfficerDutiesForDates([belemDate(c.starts_at)]).catch(() => []),
  ]);
  const nextReview = studentId ? shortcuts[studentId] : undefined;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <a href={back} className="text-sm font-semibold text-primary underline">
        Voltar aos cadetes e horas
      </a>
      <header>
        <p className="text-sm text-muted-foreground">Estágio supervisionado</p>
        <h1 className="font-display text-3xl font-bold">Ficha de avaliação</h1>
        <p>
          {String(c.student_number).padStart(2, "0")} · {c.war_name} · {c.course_phase}
        </p>
        <p>
          {c.activity_name} · {c.site_name}
        </p>
        <p className="text-sm">
          {evaluationDate(c.starts_at)} a {evaluationDate(c.ends_at)}
        </p>
      </header>
      <div className="space-y-2 rounded-lg bg-muted p-4 text-sm">
        <p className="font-semibold">
          {dispensed
            ? "Participação dispensada · pendência encerrada"
            : "Confira a avaliação e confirme as horas do plantão nesta tela."}
        </p>
        <p>
          {dispensed
            ? "Dispensa homologada com zero horas. A avaliação permanece no histórico, sem exigir revisão ou novo convite."
            : pendingReview
              ? "Após conferir o protocolo e a jornada, use a confirmação única para liberar a avaliação e homologar as horas."
              : "Se a resposta do oficial ainda não chegou, confira o convite ou use a ficha física como referência para as horas."}
        </p>
        {pendingReview && (
          <a href="#avaliacao-recebida" className="font-semibold text-primary underline">
            Avaliação recebida: conferir agora
          </a>
        )}
        {!dispensed && !pendingReview && latest?.status === "liberada" && (
          <a href="#homologacao" className="font-semibold text-primary underline">
            Avaliação liberada: conferir horas abaixo
          </a>
        )}
      </div>
      {available ? (
        <>
          <a
            href={`/api/estagio/avaliacao/${params.assignmentId}/imprimir`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center rounded-md border px-4 font-semibold"
          >
            Imprimir ficha / salvar PDF
          </a>
          {session.role === "coordenacao" &&
            assignment.data?.status === "prevista" &&
            records.data?.length === 0 &&
            reports.data?.length === 0 &&
            points.data?.length === 0 &&
            (!latest || ["aguardando", "revogada"].includes(latest.status)) && (
              <DispenseAssignmentForm assignmentId={params.assignmentId} />
            )}
        </>
      ) : (
        <p>
          Esta participação foi encerrada ou substituída. O histórico abaixo permanece disponível.
        </p>
      )}
      {homologation && ((points.data?.length ?? 0) > 0 || (reports.data?.length ?? 0) > 0) && (
        <details
          id="relatos"
          className="scroll-mt-24 rounded-lg border p-4 text-sm"
          open={Boolean(reports.data?.length)}
        >
          <summary className="cursor-pointer font-semibold">Ponto e relatos do cadete</summary>
          <div className="mt-3 space-y-2">
            {points.data?.map((point) => (
              <p key={point.id}>
                {point.point_type === "entrada" ? "Entrada" : "Saída"}:{" "}
                {evaluationDate(point.recorded_at)} ·{" "}
                {locationLabels[point.location_status] ?? point.location_status}
                {point.supervisor_name && ` · Oficial: ${point.supervisor_name}`}
              </p>
            ))}
            {reports.data?.map((report) => (
              <p key={report.id}>
                {evaluationDate(report.reported_at)} · {report.reason}
                {report.reported_exit_at && ` · Saída: ${evaluationDate(report.reported_exit_at)}`}
              </p>
            ))}
          </div>
        </details>
      )}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold">Avaliações e conferência</h2>
        {!rows.data?.length ? (
          <p className="text-sm text-muted-foreground">Nenhum convite ou avaliação registrado.</p>
        ) : (
          rows.data.map((e) => (
            <article
              key={e.id}
              id={e.id === pendingReview?.id ? "avaliacao-recebida" : undefined}
              className="scroll-mt-24 space-y-3 rounded-lg border bg-card p-4 text-sm"
            >
              <div className="flex flex-wrap justify-between gap-2">
                <h3 className="font-semibold">
                  Versão {e.version} · {dispensed && e.status === "respondida" ? "Recebida" : evaluationStatus[e.status]}
                  {dispensed && " · histórico da dispensa"}
                </h3>
                <span>{e.source === "papel" ? "Ficha em papel" : "Convite digital"}</span>
              </div>
              <p>
                {e.evaluator_name ?? e.recipient_name}
                {e.evaluator_unit ? ` · ${e.evaluator_unit}` : ""}
              </p>
              <p className="text-xs text-muted-foreground">
                Criada em {evaluationDate(e.created_at)}
                {e.submitted_at ? ` · Respondida em ${evaluationDate(e.submitted_at)}` : ""}
                {e.status === "aguardando" && e.expires_at
                  ? ` · ${Date.parse(e.expires_at) < Date.now() ? "Expirou" : "Válida até"} ${evaluationDate(e.expires_at)}`
                  : ""}
              </p>
              {e.source === "digital" && e.submitted_at && (
                <p className="rounded-md border bg-muted p-3 text-xs">
                  {dispensed ? "Protocolo da avaliação: " : "Protocolo para conferir no WhatsApp: "}
                  <strong>AV-{e.id.toUpperCase()}</strong>
                  {e.whatsapp_targets.length > 0 && (
                    <>
                      {" "}
                      · Destino{e.whatsapp_targets.length > 1 ? "s" : ""}:{" "}
                      {e.whatsapp_targets.map((phone) => `+${phone}`).join(" e ")}
                    </>
                  )}
                  {e.whatsapp_sender_phone && (
                    <> · Remetente conferido: +{e.whatsapp_sender_phone}</>
                  )}
                </p>
              )}
              {e.ratings && (
                <>
                  <EvaluationResult
                    ratings={e.ratings as EvaluationRatings}
                    guidance={e.guidance}
                    details={e.details}
                    activityName={c.activity_name}
                  />
                  {(e.incident ||
                    (e.ratings as EvaluationRatings).seguranca === "reforco" ||
                    (e.ratings as EvaluationRatings).postura === "reforco" ||
                    (e.details &&
                      typeof e.details === "object" &&
                      "technicalRatings" in e.details &&
                      e.details.technicalRatings &&
                      typeof e.details.technicalRatings === "object" &&
                      (("usb_abordagem" in e.details.technicalRatings &&
                        e.details.technicalRatings.usb_abordagem === "reforco") ||
                        ("ar_preparo" in e.details.technicalRatings &&
                          e.details.technicalRatings.ar_preparo === "reforco") ||
                        ("praia_prevencao" in e.details.technicalRatings &&
                          e.details.technicalRatings.praia_prevencao === "reforco")))) &&
                    !(
                      e.details &&
                      typeof e.details === "object" &&
                      "coordinationNotified" in e.details &&
                      e.details.coordinationNotified === true
                    ) && (
                      <p role="alert" className="rounded-md border border-amber-500 p-3 text-sm">
                        Confira a comunicação imediata à Coordenação sobre segurança ou conduta.
                      </p>
                    )}
                  {e.incident && (
                    <div role="status" className="rounded-md border border-amber-500 p-3">
                      <strong>Situação relevante relatada</strong>
                      <p className="whitespace-pre-wrap">{e.incident_note}</p>
                    </div>
                  )}
                  <a
                    href={`/api/estagio/avaliacao/${params.assignmentId}/imprimir?avaliacao=${e.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-primary underline"
                  >
                    Imprimir resposta / salvar PDF
                  </a>
                  {e.id === pendingReview?.id && (
                    <EvaluationReview
                      id={e.id}
                      assignmentId={params.assignmentId}
                      needsWhatsApp={e.source === "digital" && e.whatsapp_targets.length > 0}
                      recipientContact={e.recipient_contact}
                      evaluatorName={e.evaluator_name}
                      recipientName={e.recipient_name}
                      homologation={homologation}
                    />
                  )}
                  {e.reviewed_at && (
                    <p className="whitespace-pre-wrap text-muted-foreground">
                      Revisada em {evaluationDate(e.reviewed_at)}. {e.review_note}
                    </p>
                  )}
                  {!dispensed && e.status === "devolvida" && (
                    <p>Gere um novo convite e encaminhe a solicitação de correção ao oficial.</p>
                  )}
                </>
              )}
            </article>
          ))
        )}
      </section>
      {nextReview && (
        <a
          className="inline-flex min-h-11 items-center rounded-md border px-4 font-semibold text-primary"
          href={nextReview.href}
        >
          Próxima conferência de {c.war_name}
        </a>
      )}
      {homologation && !pendingReview && (
        <section id="homologacao" className="scroll-mt-24 space-y-3 rounded-lg border bg-card p-4">
          <h2 className="text-xl font-semibold">Ficha e homologação de horas</h2>
          {current?.validation_status === "homologado" ? (
            <>
              <p role="status" className="text-green-800">
                Horas confirmadas: {formatMinutes(current.approved_minutes ?? 0)}.
              </p>
              <details>
                <summary className="cursor-pointer font-semibold">
                  Corrigir horas por nova versão
                </summary>
                <div className="mt-3">
                  <HomologationForm {...homologation} />
                </div>
              </details>
            </>
          ) : (
            <HomologationForm {...homologation} />
          )}
        </section>
      )}
      {available && !dispensed && (
        <section className="space-y-4">
          <details
            className="rounded-lg border p-4"
            open={!latest || latest.status === "devolvida" || latest.status === "revogada"}
          >
            <summary className="cursor-pointer font-semibold">
              Enviar nova avaliação ao oficial
            </summary>
            <div className="mt-4">
              {pendingReview && (
                <p className="mb-3 text-sm text-amber-800">
                  Já existe uma resposta aguardando conferência. Envie outro convite apenas se
                  precisar substituí-la.
                </p>
              )}
              {officerResult.error && (
                <p role="status">
                  Não foi possível carregar os contatos confirmados. Confira a previsão da DOP ou
                  informe o oficial e o número abaixo.
                </p>
              )}
              <EvaluationInvite
                assignmentId={params.assignmentId}
                openId={open?.id}
                recipientName={recipient?.recipient_name}
                recipientContact={recipient?.recipient_contact}
                contacts={officerChoicesForShift(
                  c.site_name,
                  c.starts_at,
                  (officerResult.data ?? []) as OfficerContact[],
                  dopDuties,
                )}
              />
            </div>
          </details>
          <details className="rounded-lg border p-4">
            <summary className="cursor-pointer font-semibold">
              Recebi a ficha em papel — lançar avaliação
            </summary>
            <div className="mt-4">
              <EvaluationForm
                mode="papel"
                assignmentId={params.assignmentId}
                activityName={c.activity_name}
                disabled={Date.parse(c.ends_at) > Date.now()}
              />
              {Date.parse(c.ends_at) > Date.now() && (
                <p className="mt-2 text-sm">Aguarde o término do plantão para registrar.</p>
              )}
            </div>
          </details>
        </section>
      )}
    </div>
  );
}
