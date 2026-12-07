"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import type { ScoreAutomationPreview } from "../domain/scoring";
import { simulateScoreAutomation, enableScoreAutomation } from "./scoringActions";

export function ScoreAutomationPanel({ state }: { state: ScoreAutomationPreview | null }) {
  const router = useRouter();
  const [preview, setPreview] = useState<ScoreAutomationPreview>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function run(activate: boolean) {
    setBusy(true);
    setMessage("");
    try {
      if (activate && preview) {
        const form = new FormData();
        form.set("hash", preview.previewHash);
        const response = await enableScoreAutomation(form);
        if ("error" in response) {
          setMessage(response.error);
          setPreview(undefined);
        } else {
          setMessage(
            response.summary.repeated
              ? "Homologação automática já ativa."
              : `${response.summary.validated} conversões homologadas internamente. Automação ativa para as próximas avaliações liberadas.`,
          );
          setPreview(undefined);
          router.refresh();
        }
      } else {
        const response = await simulateScoreAutomation();
        if ("error" in response) setMessage(response.error);
        else setPreview(response.preview);
      }
    } catch {
      setMessage("Não foi possível confirmar o resultado. Atualize a página antes de repetir.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-xl font-semibold">Homologação interna automática</h2>
      <p>
        {state?.policy
          ? "Ativa. As conversões compatíveis são homologadas internamente sem confirmação individual."
          : "Simule e ative uma única vez para as conversões atuais e as próximas avaliações liberadas."}
      </p>
      <p className="text-sm">
        Fichas incompletas ou incompatíveis ficam pendentes. Decisões e revogações da Coordenação
        são preservadas. Para questionamentos ou correções, abra o registro e use Revisão por
        exceção.
      </p>
      {!state ? (
        <p role="alert">Não foi possível consultar a automação. Atualize a página.</p>
      ) : null}
      {!state?.policy ? (
        <Button disabled={busy || !state} onClick={() => void run(false)}>
          {busy ? "Aguarde…" : "Simular homologação automática"}
        </Button>
      ) : null}
      {preview && !state?.policy ? (
        <div className="space-y-3">
          <p role="status">
            {preview.eligible} conversões compatíveis para homologar · {preview.pending} pendências
            de cálculo/origem · {preview.preservedDecisions} decisões preservadas · {preview.queued}{" "}
            avaliações liberadas para converter.
          </p>
          <Button disabled={busy} onClick={() => void run(true)}>
            Ativar e homologar as conversões compatíveis
          </Button>
        </div>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
    </section>
  );
}
