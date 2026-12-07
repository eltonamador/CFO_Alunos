"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { calendarDay } from "../domain/rotation";
import type { CancellationPreview } from "../domain/scheduleCancellation";
import { formatMinutes } from "../domain/workload";
import {
  previewInternshipCancellation,
  requestInternshipCancellation,
} from "./cancellationActions";

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Belem",
  dateStyle: "short",
  timeStyle: "short",
});
const field = "mt-1 min-h-11 w-full rounded-md border bg-background px-3";

export function CancelInternshipPanel({ programId }: { programId: string }) {
  const router = useRouter();
  const [start, setStart] = useState(() => calendarDay(Date.now(), "America/Belem"));
  const [end, setEnd] = useState(start);
  const [service, setService] = useState<"gbm" | "praia">("gbm");
  const [preview, setPreview] = useState<CancellationPreview>();
  const [reason, setReason] = useState("");
  const [reasonKind, setReasonKind] = useState<"forca_maior" | "outro">("forca_maior");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function clearPreview() {
    setPreview(undefined);
    setError("");
    setMessage("");
  }

  async function review() {
    clearPreview();
    setBusy(true);
    try {
      const result = await previewInternshipCancellation({ programId, start, end, service });
      if (result.error) setError(result.error);
      else setPreview(result.preview);
    } catch {
      setError("Não foi possível conferir as escalas. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function requestCancellation() {
    if (!preview?.shiftIds.length || reason.trim().length < 5 || reason.trim().length > 1000)
      return;
    setBusy(true);
    setError("");
    try {
      const result = await requestInternshipCancellation({
        programId,
        shiftIds: preview.shiftIds,
        assignmentIds: preview.assignmentIds,
        expectedShifts: preview.expectedShifts,
        reasonKind,
        reason: reason.trim(),
      });
      setPreview(undefined);
      if (result.error) setError(result.error);
      else {
        setMessage(
          "Solicitação enviada para homologação da Coordenação. A escala permanece vigente até a decisão.",
        );
        setReason("");
        router.refresh();
      }
    } catch {
      setPreview(undefined);
      setError(
        "Não foi possível confirmar o pedido. Confira novamente as escalas antes de tentar.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <details id="cancelar-escalas" className="rounded-xl border bg-card p-4">
      <summary className="min-h-8 cursor-pointer font-semibold text-primary">
        Solicitar cancelamento de GBM ou praia
      </summary>
      <p className="mt-3 text-sm text-muted-foreground">
        Confira os plantões que começam no período escolhido, de até 31 dias. Serviços do próprio
        dia podem ser solicitados por força maior quando não houver execução. A escala só será
        cancelada depois da homologação da Coordenação.
      </p>
      <fieldset disabled={busy} className="my-3 grid gap-3 sm:grid-cols-3">
        <legend className="sr-only">Escalas a conferir para cancelamento</legend>
        <label className="text-sm">
          Serviço a cancelar
          <select
            value={service}
            className={field}
            onChange={(event) => {
              setService(event.target.value === "praia" ? "praia" : "gbm");
              clearPreview();
            }}
          >
            <option value="gbm">GBM (AR e APH)</option>
            <option value="praia">Praia (guarda-vida)</option>
          </select>
        </label>
        <label className="text-sm">
          Início do período para cancelar
          <input
            type="date"
            value={start}
            className={field}
            onChange={(event) => {
              setStart(event.target.value);
              clearPreview();
            }}
          />
        </label>
        <label className="text-sm">
          Fim do período para cancelar
          <input
            type="date"
            value={end}
            className={field}
            onChange={(event) => {
              setEnd(event.target.value);
              clearPreview();
            }}
          />
        </label>
      </fieldset>
      <button
        type="button"
        onClick={review}
        disabled={busy || !start || !end || start > end}
        className="min-h-11 rounded-md border px-4 text-sm font-semibold disabled:opacity-50"
      >
        {busy ? "Processando…" : "Conferir escalas para cancelar"}
      </button>
      {preview && (
        <div className="mt-4 space-y-3">
          {preview.shiftIds.length === 0 ? (
            <p role="status">
              Nenhum plantão sem execução disponível para solicitar nesse período.
            </p>
          ) : (
            <>
              <p className="text-sm font-semibold">
                {preview.shiftIds.length} {preview.shiftIds.length === 1 ? "plantão" : "plantões"} ·{" "}
                {preview.assignmentIds.length}{" "}
                {preview.assignmentIds.length === 1 ? "participação" : "participações"} ·{" "}
                {preview.cadetCount} {preview.cadetCount === 1 ? "cadete" : "cadetes"}
              </p>
              <ul className="space-y-2 text-sm" aria-label="Participações que serão canceladas">
                {preview.rows.map((row) => (
                  <li key={row.assignmentId} className="rounded border p-3">
                    <p className="font-semibold">
                      {row.studentNumber === null
                        ? "—"
                        : String(row.studentNumber).padStart(2, "0")}{" "}
                      · {row.warName}
                    </p>
                    <p>
                      {row.activityName} · {row.siteName}
                    </p>
                    <p>
                      {dateTime.format(new Date(row.startsAt))} →{" "}
                      {dateTime.format(new Date(row.endsAt))}
                      {" · "}
                      {formatMinutes(row.plannedMinutes)} previstas
                    </p>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-muted-foreground">
                Todas as participações listadas serão canceladas juntas. As reservas desses plantões
                serão liberadas. As horas já homologadas e o histórico de serviço serão preservados.
              </p>
              <label className="block text-sm">
                Categoria do motivo
                <select
                  value={reasonKind}
                  onChange={(event) =>
                    setReasonKind(event.target.value === "outro" ? "outro" : "forca_maior")
                  }
                  className={field}
                >
                  <option value="forca_maior">Força maior</option>
                  <option value="outro">Outro</option>
                </select>
              </label>
              <label className="block text-sm">
                Justificativa do cancelamento
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  disabled={busy}
                  required
                  minLength={5}
                  maxLength={1000}
                  rows={3}
                  className={`${field} py-2`}
                />
              </label>
              <button
                type="button"
                onClick={requestCancellation}
                disabled={busy || reason.trim().length < 5 || reason.trim().length > 1000}
                className="min-h-11 rounded-md bg-destructive px-4 text-sm font-semibold text-destructive-foreground disabled:opacity-50"
              >
                Enviar cancelamento de {preview.shiftIds.length}{" "}
                {preview.shiftIds.length === 1 ? "plantão" : "plantões"} de{" "}
                {service === "gbm" ? "GBM" : "praia"} para homologação
              </button>
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-3 text-sm">
          {message}
        </p>
      )}
    </details>
  );
}
