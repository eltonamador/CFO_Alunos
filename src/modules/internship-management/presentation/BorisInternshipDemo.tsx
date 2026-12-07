import Link from "next/link";
import { OfficerDutyToday } from "@/components/app/internship/OfficerDutyToday";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { buildBorisDemo, borisDemoRatings, type BorisDemoShift } from "../domain/borisDemo";
import { addDays, calendarDay } from "../domain/rotation";
import { formatMinutes } from "../domain/workload";
import { AttendancePoint } from "./AttendancePoint";
import { EvaluationResult } from "./EvaluationResult";
import { InternshipProgress } from "./InternshipProgress";
import { OfficerContactFields } from "./OfficerContactFields";

function dateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Belem",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function DemoInvitation({ shift }: { shift: BorisDemoShift }) {
  const messages: Record<BorisDemoShift["invitationStatus"], string> = {
    nao_iniciada: "O link poderá ser gerado a partir do início deste plantão.",
    aguardando: "Convite gerado — aguardando avaliação do oficial.",
    respondida: "Avaliação recebida. Aguarde a revisão da Coordenação.",
    devolvida: "A Coordenação solicitou nova avaliação. Seria necessário gerar outro link.",
    liberada: "Avaliação revisada. Ela aparece em “Minhas avaliações” abaixo.",
  };
  return (
    <details open={shift.invitationStatus === "aguardando"} className="rounded-lg border p-3">
      <summary className="cursor-pointer font-semibold">Avaliação do oficial · enviar link</summary>
      <div className="mt-3 space-y-3">
        <p>{messages[shift.invitationStatus]}</p>
        {(shift.invitationStatus === "aguardando" || shift.invitationStatus === "devolvida") && (
          <div className="space-y-2 rounded-lg border p-4">
            <h3 className="font-display text-xl font-semibold">Enviar ao oficial</h3>
            <p className="text-sm text-muted-foreground">
              Na conta real, o cadete confirma o oficial e o contato antes de gerar o link.
            </p>
            <fieldset disabled className="grid gap-3 sm:grid-cols-2">
              <OfficerContactFields recipientName="Oficial demonstrativo" />
              <button
                type="button"
                className="w-fit rounded-md bg-muted px-4 py-2 text-sm font-semibold text-muted-foreground sm:col-span-2"
              >
                Gerar link e copiar · desativado na simulação
              </button>
            </fieldset>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Nenhum convite ou mensagem será enviado nesta simulação.
        </p>
      </div>
    </details>
  );
}

export function BorisInternshipDemo({ now }: { now: Date }) {
  const demo = buildBorisDemo(now);
  const today = calendarDay(now.toISOString(), "America/Belem");
  const periodStart = addDays(today, -30);
  const periodEnd = addDays(today, 60);
  const released = demo.shifts.find((shift) => shift.invitationStatus === "liberada")!;
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          CFO 2026.1 · Conta de teste
        </p>
        <h1 className="font-display text-3xl font-bold">Meu Estágio</h1>
        <p className="text-sm text-muted-foreground">
          Veja como aparecem o progresso, os plantões, o ponto e as avaliações na visão do aluno.
        </p>
        <p className="rounded-lg border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
          <strong>Simulação de Boris.</strong> Os plantões, pontos, horas e avaliações abaixo são
          fictícios. Não integram escalas, carga curricular nem relatórios oficiais. GPS, convites e
          relatos estão desativados aqui.
        </p>
      </header>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Consulta real disponível a todos os alunos
        </p>
        <OfficerDutyToday />
      </div>
      <InternshipProgress
        startsOn={periodStart}
        endsOn={periodEnd}
        validatedMinutes={demo.validatedMinutes}
        requiredMinutes={15_000}
        plannedMinutes={demo.plannedMinutes}
        shiftEnds={demo.shifts.map((shift) => shift.endsAt)}
        now={now}
        title="Meu progresso · simulação"
      />
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Meus plantões · simulação</h2>
        {demo.shifts.map((shift) => (
          <Card key={shift.id}>
            <CardHeader>
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                {shift.scenario}
              </p>
              <CardTitle>
                {shift.activityName} · {shift.siteName}
              </CardTitle>
              <CardDescription>
                {dateTime(shift.startsAt)} a {dateTime(shift.endsAt)} · {shift.resourceName} ·{" "}
                {formatMinutes(shift.plannedMinutes)} previstos
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p>Responsável informado no plantão: {shift.supervisorName ?? "A confirmar"}</p>
              {shift.approvedMinutes !== undefined && (
                <p className="rounded-md border bg-muted/40 p-2">
                  Horas homologadas neste exemplo: {formatMinutes(shift.approvedMinutes)}.
                </p>
              )}
              {shift.invitationStatus === "respondida" && (
                <p className="rounded-md border bg-muted/40 p-2">
                  O ponto de saída ficou fora do raio e aguarda conferência. Nenhuma hora foi
                  homologada neste exemplo.
                </p>
              )}
              <DemoInvitation shift={shift} />
              <AttendancePoint
                assignmentId={shift.id}
                points={shift.points}
                available={shift.invitationStatus === "aguardando"}
                supervisor={shift.supervisorName}
                endsAt={shift.endsAt}
                earlyExitReason={shift.earlyExitReason}
                demo
              />
            </CardContent>
          </Card>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-semibold">Minhas avaliações · simulação</h2>
        <details className="rounded-lg border bg-card p-4 text-sm">
          <summary className="cursor-pointer font-semibold">
            {released.activityName} · {released.siteName} · {dateTime(released.startsAt)}
          </summary>
          <div className="mt-3">
            <EvaluationResult
              ratings={borisDemoRatings}
              activityName={released.activityName}
              guidance="Continue praticando os procedimentos autorizados sob supervisão."
              details={{
                formVersion: 2,
                evaluatorFunction: "comandante",
                evaluatorFunctionOther: "",
                vehiclePrefix: "DEMO",
                occurrenceCount: 1,
                activities: ["materiais", "apoio"],
                technicalRatings: { ar_preparo: "esperado", ar_apoio: "acima" },
                positiveNote: "Boa comunicação com a equipe.",
                feedbackGiven: "sim",
                coordinationNotified: false,
              }}
            />
          </div>
        </details>
      </section>
      <p className="text-sm text-muted-foreground">
        Para conferir a escala e o QTS reais da turma, volte ao{" "}
        <Link href="/aluno" className="font-semibold text-primary underline">
          início do portal do aluno
        </Link>
        .
      </p>
    </div>
  );
}
