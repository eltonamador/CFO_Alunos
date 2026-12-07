"use client";

import { useState } from "react";
import { useChangeImpact } from "./useChangeImpact";
import { ChangeAnalysisFields } from "./ChangeImpactPanel";
import { requestInternshipPairSwapAction } from "./changeApprovalActions";
import { formatMinutes } from "../domain/workload";
import { isPairSwapPairAllowed } from "../domain/pairSwap";

export type PairSwapOption = {
  assignmentId: string;
  shiftId: string;
  studentId: string;
  shiftDate: string;
  cadet: string;
  service: string;
  activityCode: string;
  site: string;
  startsAt: string;
  endsAt: string;
  minutes: number;
};

function time(value: string) {
  return new Date(value).toLocaleTimeString("pt-BR", {
    timeZone: "America/Belem", hour: "2-digit", minute: "2-digit",
  });
}

function label(option: PairSwapOption) {
  return `${option.cadet} · ${option.service} · ${option.site} · ${option.shiftDate.split("-").reverse().join("/")} · ${period(option)} · ${formatMinutes(option.minutes)}`;
}

function period(option: PairSwapOption) {
  const localDate = (value: string) => new Date(value).toLocaleDateString("pt-BR", { timeZone: "America/Belem" });
  const endDate = localDate(option.endsAt);
  return `${time(option.startsAt)}–${time(option.endsAt)}${localDate(option.startsAt) !== endDate ? ` de ${endDate}` : ""}`;
}

function workloadChange(current: PairSwapOption, next: PairSwapOption) {
  const difference = next.minutes - current.minutes;
  return difference === 0 ? "sem alteração na carga prevista"
    : `${difference > 0 ? "+" : "−"}${formatMinutes(Math.abs(difference))} na carga prevista`;
}

export function PairSwapForm({ options, initialAssignmentId, initialDate }: {
  options: PairSwapOption[];
  initialAssignmentId?: string;
  initialDate?: string;
}) {
  const initial = options.find((option) => option.assignmentId === initialAssignmentId);
  const defaultDate = initial?.shiftDate
    ?? (options.some((option) => option.shiftDate === initialDate) ? initialDate : options[0]?.shiftDate)
    ?? "";
  const [firstDate, setFirstDate] = useState(defaultDate);
  const [secondDate, setSecondDate] = useState(defaultDate);
  const [firstId, setFirstId] = useState(
    initial?.assignmentId ?? "",
  );
  const [secondId, setSecondId] = useState("");
  const first = options.find((option) => option.assignmentId === firstId);
  const second = options.find((option) => option.assignmentId === secondId);
  const review = useChangeImpact(first && second ? { assignmentId: first.assignmentId, otherAssignmentId: second.assignmentId } : null);
  const firstOptions = options.filter((option) => option.shiftDate === firstDate);
  const secondOptions = options.filter((option) => option.shiftDate === secondDate
    && (!first || isPairSwapPairAllowed(first, option)));
  return (
    <form action={requestInternshipPairSwapAction} className="space-y-3 text-sm">
      <input type="hidden" name="shiftDate" value={first?.shiftDate ?? ""} />
      <label className="block space-y-1">
        <span className="font-medium">Data do primeiro plantão</span>
        <input type="date" value={firstDate} onChange={(event) => {
          setFirstDate(event.target.value);
          setFirstId("");
          setSecondId("");
        }} className="h-11 w-full rounded-md border border-input bg-background px-3" />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">1. Plantão atual do primeiro cadete</span>
        <select name="firstAssignmentId" required value={firstId} onChange={(event) => {
          setFirstId(event.target.value);
          setSecondId("");
        }} className="h-11 w-full rounded-md border border-input bg-background px-3">
          <option value="">Selecione um plantão</option>
          {firstOptions.map((option) => <option key={option.assignmentId} value={option.assignmentId}>{label(option)}</option>)}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="font-medium">Data do segundo plantão</span>
        <input type="date" value={secondDate} onChange={(event) => {
          setSecondDate(event.target.value);
          setSecondId("");
        }} className="h-11 w-full rounded-md border border-input bg-background px-3" />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">2. Plantão do outro cadete</span>
        <select name="secondAssignmentId" required value={secondId}
          onChange={(event) => setSecondId(event.target.value)}
          disabled={!firstId}
          className="h-11 w-full rounded-md border border-input bg-background px-3">
          <option value="">Selecione outro plantão elegível</option>
          {secondOptions.map((option) => <option key={option.assignmentId} value={option.assignmentId}>{label(option)}</option>)}
        </select>
      </label>
      {first && second && (
        <div className="rounded-md border bg-muted/40 p-3" aria-live="polite">
          <p className="font-semibold">Como ficará após a homologação</p>
          <p>{first.cadet} → {second.service} · {second.site} · {second.shiftDate.split("-").reverse().join("/")} · {period(second)} · {formatMinutes(second.minutes)} ({workloadChange(first, second)})</p>
          <p>{second.cadet} → {first.service} · {first.site} · {first.shiftDate.split("-").reverse().join("/")} · {period(first)} · {formatMinutes(first.minutes)} ({workloadChange(second, first)})</p>
          <p className="mt-2 text-muted-foreground">Cada vaga mantém seus horários, função e carga. As horas previstas de cada cadete passam a ser as do destino; a execução continua sujeita à homologação de horas.</p>
          {first.shiftDate !== second.shiftDate && <p className="mt-2 text-muted-foreground">Entre dias, modalidade e duração são iguais. A Coordenação ainda deve conferir folga, QTS, noites e fins de semana antes de homologar.</p>}
        </div>
      )}
      {first && second && <ChangeAnalysisFields {...review} />}
      <label className="block space-y-1">
        <span className="font-medium">Motivo registrado no histórico</span>
        <input name="reason" required minLength={5} maxLength={250}
          defaultValue="Permuta consensual por logística de deslocamento."
          className="h-11 w-full rounded-md border border-input bg-background px-3" />
      </label>
      <p className="text-muted-foreground">
        A proposta não altera a escala. Só a Coordenação pode homologar; na decisão,
        o sistema confere novamente impedimentos, conflitos e descanso de 24 horas.
      </p>
      <button type="submit" disabled={!first || !second || !review.ready}
        className="min-h-11 rounded-md bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50">
        Enviar permuta para homologação
      </button>
    </form>
  );
}
