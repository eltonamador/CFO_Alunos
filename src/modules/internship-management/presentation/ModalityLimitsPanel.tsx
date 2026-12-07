"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { endModalityLimit, type ActivityCatalogState } from "./activityCatalogActions";

type Limit = {
  id: string;
  cadet: string;
  startsOn: string;
  endsOn: string | null;
  blocked: string[];
  priority: string[];
};

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Encerrando…" : "Encerrar restrição"}
    </Button>
  );
}

export function ModalityLimitsPanel({ limits, readOnly }: { limits: Limit[]; readOnly: boolean }) {
  const [result, setResult] = useState<ActivityCatalogState>({});
  return (
    <Card>
      <CardHeader>
        <CardTitle>Restrições operacionais dos cadetes</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {result.success && <p role="status">{result.success}</p>}
        {result.error && (
          <p role="alert" className="text-destructive">
            {result.error}
          </p>
        )}
        {!limits.length && <p>Nenhuma restrição ativa neste programa.</p>}
        {limits.map((limit) => (
          <section key={limit.id} className="space-y-2 rounded-md border p-4">
            <h3 className="font-semibold">{limit.cadet}</h3>
            <p className="text-sm">
              Vigência desde {limit.startsOn}
              {limit.endsOn ? ` até ${limit.endsOn}` : ", sem data final"}.
            </p>
            {limit.blocked.length > 0 && (
              <p className="text-sm">
                <strong>Bloqueio</strong> · {limit.blocked.join(", ")}
              </p>
            )}
            {limit.priority.length > 0 && (
              <p className="text-sm">
                <strong>Prioridade</strong> · {limit.priority.join(", ")}
              </p>
            )}
            {!readOnly && (
              <form
                className="space-y-3"
                action={async (form) => {
                  setResult({});
                  try {
                    const response = await endModalityLimit(form);
                    setResult(
                      response.success
                        ? {
                            success: `Restrição de ${limit.cadet} encerrada. Gere uma nova prévia da escala.`,
                          }
                        : response,
                    );
                  } catch {
                    setResult({
                      error: "Falha de comunicação. Atualize a página para conferir a situação.",
                    });
                  }
                }}
              >
                <input type="hidden" name="limitId" value={limit.id} />
                <label className="block text-sm font-medium">
                  Justificativa do encerramento
                  <textarea
                    name="reason"
                    required
                    minLength={10}
                    maxLength={500}
                    rows={2}
                    className="mt-1 w-full rounded-md border bg-background px-3 py-2"
                  />
                </label>
                <p className="text-sm text-muted-foreground">
                  O encerramento retira os bloqueios e prioridades desta determinação nas próximas
                  escalas. A justificativa fica registrada no histórico.
                </p>
                <Submit />
              </form>
            )}
          </section>
        ))}
      </CardContent>
    </Card>
  );
}
