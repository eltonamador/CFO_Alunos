"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { dispenseInternshipAssignment } from "./cancellationActions";

export function DispenseAssignmentForm({ assignmentId }: { assignmentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  return (
    <details className="rounded-lg border border-amber-500/50 bg-amber-50/40 p-4">
      <summary className="cursor-pointer font-semibold">Registrar dispensa do plantão</summary>
      <div className="mt-3 space-y-3 text-sm">
        <p>
          Encerra somente esta participação, computa <strong>zero horas</strong> e não exige ficha
          de avaliação. Se era o único aluno, o plantão também será cancelado. A decisão fica
          registrada no histórico da participação.
        </p>
        <Button
          type="button"
          variant="destructive"
          disabled={busy || Boolean(message)}
          onClick={async () => {
            if (busy || message) return;
            if (
              !window.confirm(
                "Confirmar a dispensa desta participação? Serão computadas 0 horas e nenhuma avaliação será exigida.",
              )
            )
              return;
            setBusy(true);
            setError("");
            try {
              const result = await dispenseInternshipAssignment(assignmentId);
              if (result.error) {
                setError(result.error);
                return;
              }
              setMessage(
                "Participação dispensada. Nenhuma hora foi computada e não é necessária avaliação.",
              );
              router.refresh();
            } catch {
              setError(
                "Não foi possível registrar a dispensa. Atualize a página e confira o estado da participação.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Registrando…" : "Confirmar dispensa — 0 horas, sem avaliação"}
        </Button>
        {message && <p role="status">{message}</p>}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
