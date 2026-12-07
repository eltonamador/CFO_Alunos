"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { evaluationDate } from "../domain/evaluation";
import { scoreDisplay, type HistoricalScorePreview } from "../domain/scoring";
import { processHistoricalScores, simulateHistoricalScores } from "./scoringActions";

export function HistoricalScorePanel() {
  const [preview, setPreview] = useState<HistoricalScorePreview>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  async function simulate() {
    setBusy(true);
    setMessage("");
    setPreview(undefined);
    try {
      const result = await simulateHistoricalScores();
      if ("error" in result) setMessage(result.error);
      else setPreview(result.preview);
    } catch {
      setMessage("Não foi possível simular. Atualize a página e tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  async function process() {
    if (!preview) return;
    setBusy(true);
    setMessage("");
    try {
      const form = new FormData();
      form.set("hash", preview.previewHash);
      const result = await processHistoricalScores(form);
      if ("error" in result) setMessage(result.error);
      else {
        setMessage(
          result.summary.repeated
            ? "Exceção já processada; nenhuma revisão duplicada."
            : `${result.summary.inserted} notas históricas calculadas exclusivamente pelo bloco comum. Revisões anteriores preservadas; aguardam conferência interna.`,
        );
        router.refresh();
      }
      setPreview(undefined);
    } catch {
      setMessage("Não foi possível confirmar o resultado. Simule novamente antes de repetir.");
      setPreview(undefined);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-xl font-semibold">Exceção dos 24 registros históricos</h2>
      <p className="text-sm">
        Somente o conjunto autorizado em 15/10/2026. Média comum com peso de 100%, dois N técnicos
        preservados e aproveitamento oficial condicionado à formalização. Novas avaliações seguem a
        regra regular.
      </p>
      <Button variant="outline" disabled={busy} onClick={() => void simulate()}>
        {busy ? "Aguarde…" : "Simular exceção histórica"}
      </Button>
      {preview ? (
        <div className="space-y-3">
          <p role="status">
            {preview.scopeCount} no conjunto autorizado · {preview.rows.length} elegíveis ·{" "}
            {preview.completed} já processados · {preview.blocked.length} bloqueados.
          </p>
          {preview.blocked.map((item) => (
            <p key={item.conversionId} className="text-sm">
              {item.conversionId}: {item.reason}
            </p>
          ))}
          {preview.rows.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      <th className="p-2">Cadete / serviço</th>
                      <th className="p-2">Comum</th>
                      <th className="p-2">Técnicos</th>
                      <th className="p-2">Nota interna</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row) => (
                      <tr key={row.conversionId} className="border-t">
                        <td className="p-2">
                          {row.source.context.student_number} · {row.source.context.war_name}
                          <br />
                          {row.source.context.activity_name} ·{" "}
                          {evaluationDate(row.source.context.starts_at)}
                        </td>
                        <td className="p-2">{scoreDisplay(row.result.commonScore)}</td>
                        <td className="p-2">N / N</td>
                        <td className="p-2 font-semibold">
                          {scoreDisplay(row.result.recordScore ?? null)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button disabled={busy || preview.blocked.length > 0} onClick={() => void process()}>
                Aplicar exceção aos registros simulados
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
    </section>
  );
}
