"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import { cfsdEndInput, cfsdInstant, cfsdLocalInput } from "../domain/cfsd";
import { CFSD_T5_WEEK_ZERO_POLICY } from "../domain/cfsdCredit";
import { homologateCfsdAbm } from "./cfsdAbmActions";
import { formatMinutes } from "../domain/workload";
import type {
  CfsdActivity,
  CfsdTurn,
  CfsdParticipant,
  CfsdSource,
} from "../infrastructure/cfsdContext";
import {
  createCfsdActivity,
  createCfsdTurn,
  decideCfsdTurn,
  homologateCfsd,
  type CfsdActionState,
} from "./cfsdActions";

const field = "mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3 py-2";
function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Salvando…" : label}
    </Button>
  );
}
export function ActionForm({
  action,
  label,
  children,
}: {
  action: (form: FormData) => Promise<CfsdActionState>;
  label: string;
  children: ReactNode;
}) {
  const [result, setResult] = useState<CfsdActionState>({});
  return (
    <form
      className="space-y-4"
      action={async (data) => {
        setResult({});
        try {
          setResult(await action(data));
        } catch {
          setResult({ error: "Não foi possível concluir. Atualize a página e tente novamente." });
        }
      }}
    >
      {children}
      {result.error ? (
        <p role="alert" className="text-sm text-destructive">
          {result.error}
        </p>
      ) : null}
      {result.success ? (
        <p role="status" className="text-sm">
          {result.success}
        </p>
      ) : null}
      <Submit label={label} />
    </form>
  );
}

export function CfsdActivityForm({
  programId,
  requestId,
  defaultCreditPolicy = "",
}: {
  programId: string;
  requestId: string;
  defaultCreditPolicy?: string;
}) {
  const [creditPolicy, setCreditPolicy] = useState(defaultCreditPolicy);
  const t5 = creditPolicy === CFSD_T5_WEEK_ZERO_POLICY;
  return (
    <ActionForm action={createCfsdActivity} label="Cadastrar atividade">
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="requestId" value={requestId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium sm:col-span-2">
          Enquadramento curricular
          <select
            name="creditPolicy"
            value={creditPolicy}
            onChange={(event) => setCreditPolicy(event.target.value)}
            className={field}
          >
            <option value="">Apoio ao CFSD — regras gerais da atividade</option>
            <option value={CFSD_T5_WEEK_ZERO_POLICY}>
              Semana Zero T5, 26–30/10/2026 — 12h por participação, incluindo Dia e apoio
            </option>
          </select>
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Título da atividade
          <input
            name="title"
            minLength={3}
            maxLength={160}
            required
            placeholder="Apoio à Semana Zero — CFSD T5"
            className={field}
          />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Local de apresentação e serviço
          <input name="location" minLength={3} maxLength={160} required className={field} />
        </label>
        <label className="text-sm font-medium">
          Primeiro dia
          <input
            key={"starts-" + creditPolicy}
            type="date"
            name="startsOn"
            required
            defaultValue={t5 ? "2026-10-26" : ""}
            readOnly={t5}
            className={field}
          />
        </label>
        <label className="text-sm font-medium">
          Último dia de atividade
          <input
            key={"ends-" + creditPolicy}
            type="date"
            name="endsOn"
            required
            defaultValue={t5 ? "2026-10-31" : ""}
            readOnly={t5}
            className={field}
          />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Documento que autoriza a atividade
          <input
            name="documentReference"
            minLength={5}
            maxLength={200}
            required
            placeholder="Referência da ordem, escala ou documento autorizador"
            className={field}
          />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Oficial supervisor
          <input name="supervisor" minLength={3} maxLength={120} required className={field} />
        </label>
      </div>
      <p className="text-sm text-muted-foreground">
        Turma apoiada: T5 / CFSD 2026.3. Modalidade: Apoio ao CFSD. Vertente: Liderança. O cadastro
        da atividade não publica uma escala nem concede horas.
      </p>
      {t5 ? (
        <p className="text-sm">
          As dez participações de Dia e apoio devem ser vinculadas aos serviços ABM existentes. O
          crédito integral é de 12h por participação, mantendo os horários operacionais do PDF.
        </p>
      ) : null}
    </ActionForm>
  );
}

export function CfsdTurnForm({
  activity,
  requestId,
  cadets,
  sources,
}: {
  activity: CfsdActivity;
  requestId: string;
  cadets: { id: string; war_name: string | null; student_number: number | null }[];
  sources: CfsdSource[];
}) {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const duration =
    cfsdInstant(start) && cfsdInstant(end)
      ? (Date.parse(cfsdInstant(end)!) - Date.parse(cfsdInstant(start)!)) / 60000
      : 0;
  return (
    <ActionForm action={createCfsdTurn} label="Salvar turno em rascunho">
      <input type="hidden" name="activityId" value={activity.id} />
      <input type="hidden" name="requestId" value={requestId} />
      <label className="block text-sm font-medium">
        Missão do turno
        <textarea
          name="mission"
          rows={2}
          minLength={3}
          maxLength={500}
          required
          className={field}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Início do turno
          <input
            name="startsAt"
            type="datetime-local"
            required
            value={start}
            onChange={(event) => setStart(event.target.value)}
            min={cfsdLocalInput(activity.startsAt)}
            max={cfsdLocalInput(activity.endsAt)}
            className={field}
          />
        </label>
        <label className="text-sm font-medium">
          Término do turno
          <input
            name="endsAt"
            type="datetime-local"
            required
            value={end}
            onChange={(event) => setEnd(event.target.value)}
            min={start || cfsdLocalInput(activity.startsAt)}
            max={cfsdLocalInput(activity.endsAt)}
            className={field}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Button
          type="button"
          variant="outline"
          disabled={!cfsdInstant(start)}
          onClick={() => setEnd(cfsdEndInput(start, 720))}
        >
          Completar 12h
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!cfsdInstant(start)}
          onClick={() => setEnd(cfsdEndInput(start, 1440))}
        >
          Completar 24h
        </Button>
        {duration > 0 && Number.isInteger(duration) ? (
          <span>Previsto por cadete: {formatMinutes(duration)}</span>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">
        Horários de Belém. Madrugadas e fins de semana usam o mesmo cálculo em minutos, sem
        multiplicadores.
      </p>
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-semibold">Cadetes do turno ({selected.length})</legend>
        {cadets.map((cadet) => (
          <div key={cadet.id} className="rounded-md border p-3">
            <label className="flex min-h-8 items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="studentIds"
                value={cadet.id}
                checked={selected.includes(cadet.id)}
                onChange={(event) =>
                  setSelected((current) =>
                    event.target.checked
                      ? [...current, cadet.id]
                      : current.filter((id) => id !== cadet.id),
                  )
                }
              />
              {cadet.student_number} · {cadet.war_name}
            </label>
            {selected.includes(cadet.id) &&
            sources.some((source) => source.studentId === cadet.id) ? (
              <div className="mt-2 block text-sm">
                <label>
                  Mesmo compromisso em escala PDF (opcional)
                  <select name={`source:${cadet.id}`} className={field} defaultValue="">
                    <option value="">Sem vínculo com PDF</option>
                    {sources
                      .filter((source) => source.studentId === cadet.id)
                      .map((source) => (
                        <option key={source.id} value={source.id}>
                          {source.date} · {source.function} · conferir horários no PDF
                        </option>
                      ))}
                  </select>
                </label>
                <label className="mt-2 flex items-start gap-2">
                  <input type="checkbox" name={`sourceConfirmed:${cadet.id}`} className="mt-1" />
                  Conferi o PDF e confirmo que este registro corresponde ao mesmo serviço, com os
                  horários exatos deste turno.
                </label>
              </div>
            ) : null}
          </div>
        ))}
      </fieldset>
      <p className="text-sm text-muted-foreground">
        O repositório de PDFs registra data e função; a conferência dos horários no documento é
        manual e obrigatória para o vínculo. Outros compromissos próximos sem horário completo são
        bloqueados. O rascunho será revalidado na confirmação.
      </p>
    </ActionForm>
  );
}

export function CfsdTurnDecisionForm({
  turnId,
  discard = false,
}: {
  turnId: string;
  discard?: boolean;
}) {
  return (
    <ActionForm
      action={decideCfsdTurn}
      label={discard ? "Descartar rascunho" : "Confirmar turno na escala"}
    >
      <input type="hidden" name="turnId" value={turnId} />
      <input type="hidden" name="status" value={discard ? "cancelado" : "publicado"} />
      {discard ? (
        <label className="block text-sm">
          Motivo do descarte
          <input name="reason" minLength={5} maxLength={500} required className={field} />
        </label>
      ) : (
        <>
          <input
            type="hidden"
            name="reason"
            value="Conferência deliberada do turno e dos cadetes pela Coordenação."
          />
          <p className="text-sm">
            Esta confirmação publica apenas este novo turno e passa a reservar horas. O crédito
            oficial depende de execução e homologação posteriores.
          </p>
        </>
      )}
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirmed" required className="mt-1" />
        {discard
          ? "Confirmo o descarte deste rascunho."
          : "Conferi missão, datas, cadetes e vínculos. Confirmo a inclusão deste turno na escala."}
      </label>
    </ActionForm>
  );
}

export function CfsdHomologationForm({
  turn,
  participant,
  supervisor,
  creditPolicy,
  sourceKind = "cfsd",
}: {
  turn: CfsdTurn;
  participant: CfsdParticipant;
  supervisor: string;
  creditPolicy?: string | null;
  sourceKind?: "cfsd" | "abm";
}) {
  const fixedT5Credit = [CFSD_T5_WEEK_ZERO_POLICY, "cfsd_t4_batismo_2026_11_12h"].includes(creditPolicy ?? "") || sourceKind === "abm";
  const record = participant.record;
  const [attendance, setAttendance] = useState(record?.attendance ?? "integral");
  const [start, setStart] = useState(cfsdLocalInput(record?.actualStartsAt ?? turn.startsAt));
  const [end, setEnd] = useState(cfsdLocalInput(record?.actualEndsAt ?? turn.endsAt));
  const [override, setOverride] = useState<number | null>(record?.approvedMinutes ?? null);
  const absent = attendance === "falta" || attendance === "dispensa";
  const calculated =
    cfsdInstant(start) && cfsdInstant(end)
      ? Math.max(0, (Date.parse(cfsdInstant(end)!) - Date.parse(cfsdInstant(start)!)) / 60000)
      : 0;
  const approved = absent
    ? 0
    : (override ?? (fixedT5Credit ? Math.min(720, calculated) : calculated));
  const creditLimit = fixedT5Credit ? 720 : 4320;
  return (
    <ActionForm
      action={sourceKind === "abm" ? homologateCfsdAbm : homologateCfsd}
      label={record ? "Corrigir horas por nova versão" : "Homologar horas de Liderança"}
    >
      <input type="hidden" name="assignmentId" value={participant.id} />
      <input type="hidden" name="expectedRecordId" value={record?.id ?? ""} />
      <label className="block text-sm font-medium">
        Presença
        <select
          name="attendanceStatus"
          value={attendance}
          onChange={(event) => {
            setAttendance(event.target.value);
            setOverride(null);
          }}
          className={field}
        >
          <option value="integral">Integral</option>
          <option value="parcial">Parcial</option>
          <option value="falta">Falta — zero horas</option>
          <option value="dispensa">Dispensa — zero horas</option>
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          Início efetivamente cumprido
          <input
            name="actualStartsAt"
            type="datetime-local"
            required={!absent}
            disabled={absent}
            value={start}
            onChange={(event) => {
              setStart(event.target.value);
              setOverride(null);
            }}
            min={cfsdLocalInput(turn.startsAt)}
            max={cfsdLocalInput(turn.endsAt)}
            className={field}
          />
        </label>
        <label className="text-sm">
          Término efetivamente cumprido
          <input
            name="actualEndsAt"
            type="datetime-local"
            required={!absent}
            disabled={absent}
            value={end}
            onChange={(event) => {
              setEnd(event.target.value);
              setOverride(null);
            }}
            min={start}
            max={cfsdLocalInput(turn.endsAt)}
            className={field}
          />
        </label>
        <label className="text-sm">
          Horas a homologar
          <input
            name="approvedHours"
            type="number"
            min={0}
            max={fixedT5Credit ? 12 : 72}
            required
            value={Math.floor(approved / 60)}
            readOnly={absent}
            onChange={(event) =>
              setOverride(
                Math.min(
                  creditLimit,
                  Math.max(
                    0,
                    Math.min(fixedT5Credit ? 12 : 72, Math.trunc(Number(event.target.value) || 0)),
                  ) *
                    60 +
                    (approved % 60),
                ),
              )
            }
            className={field}
          />
        </label>
        <label className="text-sm">
          Minutos adicionais
          <input
            name="approvedExtraMinutes"
            type="number"
            min={0}
            max={59}
            required
            value={approved % 60}
            readOnly={absent}
            onChange={(event) =>
              setOverride(
                Math.min(
                  creditLimit,
                  Math.floor(approved / 60) * 60 +
                    Math.max(0, Math.min(59, Math.trunc(Number(event.target.value) || 0))),
                ),
              )
            }
            className={field}
          />
        </label>
      </div>
      <p className="text-sm">
        Crédito de Liderança: {formatMinutes(Math.max(0, approved))}. As horas homologadas já
        compõem o total do estágio.
      </p>
      <label className="block text-sm font-medium">
        Oficial que atesta a execução
        <input
          name="supervisorName"
          minLength={3}
          maxLength={120}
          required
          defaultValue={record?.supervisor ?? supervisor}
          className={field}
        />
      </label>
      <label className="block text-sm font-medium">
        Referência do atesto de execução
        <input
          name="paperReference"
          minLength={5}
          maxLength={200}
          required
          defaultValue={record?.reference ?? ""}
          placeholder="Identifique o documento que comprova presença e horários"
          className={field}
        />
      </label>
      <label className="block text-sm font-medium">
        {record ? "Justificativa da correção" : "Justificativa de diferenças ou observações"}
        <textarea
          name="decisionReason"
          rows={2}
          minLength={5}
          maxLength={500}
          required={!!record || absent || approved !== calculated}
          defaultValue={
            record
              ? ""
              : fixedT5Credit
                ? "Crédito curricular de 12h por participação no apoio ao CFSD desta atividade, separado da duração operacional."
                : ""
          }
          className={field}
        />
      </label>
      <p className="text-sm text-muted-foreground">
        Falta e dispensa concedem zero. Horas futuras ou além do período cumprido são recusadas.
        Correções preservam o registro anterior. O atesto de Liderança não cria nota nem avaliação
        técnica.
      </p>
      {fixedT5Credit ? (
        <p className="text-sm">
          A participação integral recebe 12h de Liderança, inclusive quando o serviço operacional
          dura 24h. Não crie outro compromisso para lançar o crédito.
        </p>
      ) : null}
    </ActionForm>
  );
}
