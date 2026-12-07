"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { calendarDay } from "../domain/rotation";
import { servicePeriod } from "../domain/changeImpact";
import {
  replaceInternshipCadetFromAgendaAction,
  substituteInternshipAssignmentAction,
} from "./actions";
import { ChangeAnalysisFields } from "./ChangeImpactPanel";
import { useChangeImpact } from "./useChangeImpact";

const inputClass = "h-11 w-full rounded-md border border-input bg-background px-3";
type Cadet = { id: string; war_name: string; student_number: number | null };

export function SubstitutionForm(props: {
  assignmentId: string;
  studentId: string;
  startsAt: string;
  endsAt: string;
  cadets: Cadet[];
  requiresApproval: boolean;
  cancelled?: boolean;
  impediment?: { shiftDate: string; modality: string };
}) {
  const [open, setOpen] = useState(false);
  const [newStudentId, setNewStudentId] = useState("");
  const [until, setUntil] = useState(calendarDay(Date.parse(props.endsAt) - 1, "America/Belem"));
  const [reasonKind, setReasonKind] = useState("");
  const review = useChangeImpact(
    open && newStudentId && (!props.impediment || until)
      ? {
          assignmentId: props.assignmentId,
          newStudentId,
          ...(props.impediment ? { impedimentUntil: until } : {}),
        }
      : null,
  );
  const outgoing = props.cadets.find((c) => c.id === props.studentId)?.war_name ?? "Cadete atual";
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="min-h-11 rounded-md border p-3 text-left font-semibold text-primary"
        >
          {props.cancelled ? "Preencher vaga" : "Substituir cadete neste plantão"}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border bg-background p-4 shadow-xl sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-lg font-semibold">
              Substituição — conferir impacto
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="min-h-11 px-3 font-semibold underline">
                Fechar
              </button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="text-sm text-muted-foreground">
            Confira quem sai, quem entra e os efeitos antes de confirmar ou encaminhar o pedido.
          </Dialog.Description>
          <form
            action={
              props.impediment
                ? replaceInternshipCadetFromAgendaAction
                : substituteInternshipAssignmentAction
            }
            className="mt-3 space-y-3 text-sm"
          >
            <input type="hidden" name="assignmentId" value={props.assignmentId} />
            <input type="hidden" name="studentId" value={props.studentId} />
            {props.impediment && (
              <>
                <input type="hidden" name="shiftDate" value={props.impediment.shiftDate} />
                <input type="hidden" name="modality" value={props.impediment.modality} />
              </>
            )}
            <p>
              <strong>
                {props.cancelled ? "Vaga anteriormente ocupada por" : "Quem sai"}: {outgoing}.
              </strong>{" "}
              {servicePeriod(props)}
            </p>
            <p>
              O cadete escolhido assume este mesmo serviço. {outgoing} não recebe outro plantão por
              esta substituição. Para trocar dois serviços entre si, use “Permutar dois plantões”.
            </p>
            <label className="block space-y-1">
              <span className="font-medium">Quem entra neste plantão</span>
              <select
                name="newStudentId"
                required
                value={newStudentId}
                onChange={(e) => setNewStudentId(e.target.value)}
                className={inputClass}
              >
                <option value="" disabled>
                  Selecione o substituto
                </option>
                {props.cadets
                  .filter((c) => c.id !== props.studentId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.war_name} · {String(c.student_number ?? "").padStart(2, "0")}
                    </option>
                  ))}
              </select>
            </label>
            {props.impediment ? (
              <>
                <label className="block space-y-1">
                  <span className="font-medium">Motivo da saída</span>
                  <select
                    name="reasonKind"
                    required
                    value={reasonKind}
                    onChange={(e) => setReasonKind(e.target.value)}
                    className={inputClass}
                  >
                    <option value="" disabled>
                      Selecione o motivo
                    </option>
                    <option value="saude">Impedimento de saúde</option>
                    <option value="outro">Outro impedimento</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-medium">
                    Descrição operacional do motivo (sem diagnóstico)
                  </span>
                  <input
                    name="reasonDetails"
                    required={reasonKind === "outro"}
                    minLength={reasonKind === "outro" ? 5 : undefined}
                    maxLength={180}
                    className={inputClass}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium">
                    Último dia inteiro de impedimento de {outgoing}
                  </span>
                  <input
                    type="date"
                    name="impedimentUntil"
                    required
                    min={calendarDay(Date.parse(props.endsAt) - 1, "America/Belem")}
                    value={until}
                    onChange={(e) => setUntil(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <p>
                  Após a confirmação, o bloqueio vale desde{" "}
                  {props.impediment.shiftDate.split("-").reverse().join("/")} até a data acima,
                  inclusive. Não é prazo do pedido. Os outros serviços publicados não são cancelados
                  automaticamente.
                </p>
              </>
            ) : (
              <>
                <label className="block space-y-1">
                  <span className="font-medium">Motivo da substituição</span>
                  <input
                    name="reason"
                    required
                    minLength={5}
                    maxLength={250}
                    className={inputClass}
                  />
                </label>
                <p>Esta opção não cria um período de impedimento.</p>
              </>
            )}
            <ChangeAnalysisFields {...review} />
            {props.requiresApproval && (
              <p>O pedido mantém a escala vigente até a Coordenação homologar.</p>
            )}
            <button
              type="submit"
              disabled={!review.ready}
              className="min-h-11 rounded-md bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50"
            >
              {props.requiresApproval
                ? "Solicitar substituição para homologação"
                : props.impediment
                  ? "Confirmar substituição e impedimento"
                  : "Confirmar substituição"}
            </button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ReplacementCadetForm({
  row,
  ...props
}: {
  row: {
    assignment_id: string | null;
    student_id: string | null;
    starts_at: string;
    ends_at: string;
    shift_date: string;
    activity_code: string;
  };
  cadets: Cadet[];
  requiresApproval: boolean;
  cancelled: boolean;
}) {
  if (!row.assignment_id || !row.student_id) return null;
  return (
    <SubstitutionForm
      {...props}
      assignmentId={row.assignment_id}
      studentId={row.student_id}
      startsAt={row.starts_at}
      endsAt={row.ends_at}
      impediment={{ shiftDate: row.shift_date, modality: row.activity_code }}
    />
  );
}
