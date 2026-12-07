"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { individualCancellationWindow } from "../domain/scheduleCancellation";
import { requestIndividualInternshipCancellation } from "./cancellationActions";

type Props = {
  assignmentId: string;
  studentId: string;
  startsAt: string;
  endsAt: string;
  now: string;
  pending?: boolean;
};

export function IndividualCancellationForm(props: Props) {
  const router = useRouter();
  const [reasonKind, setReasonKind] = useState<"forca_maior" | "outro">("forca_maior");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const window = individualCancellationWindow(props.startsAt, Date.parse(props.now));
  if (!window.available) return null;
  if (sent || props.pending)
    return (
      <p role="status">
        Cancelamento individual aguardando homologação da Coordenação. A escala permanece vigente
        até a decisão.
      </p>
    );

  return (
    <details className="rounded-md border p-3">
      <summary className="cursor-pointer font-medium text-primary">
        Solicitar cancelamento individual
      </summary>
      <form
        className="mt-3 space-y-3 text-sm"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy || reason.trim().length < 5 || reason.trim().length > 1000) return;
          setBusy(true);
          setError("");
          try {
            const result = await requestIndividualInternshipCancellation({
              assignmentId: props.assignmentId,
              expectedStudentId: props.studentId,
              expectedStartsAt: props.startsAt,
              expectedEndsAt: props.endsAt,
              reasonKind: window.forceMajeureOnly ? "forca_maior" : reasonKind,
              reason: reason.trim(),
            });
            if (result.error) setError(result.error);
            else {
              setSent(true);
              router.refresh();
            }
          } catch {
            setError(
              "Não foi possível confirmar o envio. Atualize a página antes de tentar novamente.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="text-muted-foreground">
          Solicita o cancelamento somente desta participação. A escala permanece vigente até a
          homologação da Coordenação. Plantões iniciados exigem força maior no próprio dia e
          ausência de execução.
        </p>
        <fieldset disabled={busy} className="space-y-3">
          <legend className="sr-only">Motivo do cancelamento individual</legend>
          <label className="block">
            Categoria do motivo
            <select
              className="mt-1 min-h-11 w-full rounded-md border bg-background px-3"
              value={window.forceMajeureOnly ? "forca_maior" : reasonKind}
              disabled={window.forceMajeureOnly}
              onChange={(event) =>
                setReasonKind(event.target.value === "outro" ? "outro" : "forca_maior")
              }
            >
              <option value="forca_maior">Força maior</option>
              {!window.forceMajeureOnly && <option value="outro">Outro</option>}
            </select>
          </label>
          <label className="block">
            Justificativa do cancelamento individual
            <textarea
              required
              minLength={5}
              maxLength={1000}
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="mt-1 w-full rounded-md border bg-background p-3"
            />
          </label>
          <Button
            type="submit"
            variant="destructive"
            size="sm"
            disabled={busy || reason.trim().length < 5 || reason.trim().length > 1000}
          >
            {busy ? "Enviando…" : "Enviar solicitação para homologação"}
          </Button>
        </fieldset>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
      </form>
    </details>
  );
}
