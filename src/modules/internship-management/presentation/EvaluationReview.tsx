"use client";
import { startTransition, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { normalizeEvaluatorWhatsApp } from "../domain/whatsappSender";
import { reviewEvaluation } from "./evaluationActions";
import { HomologationFields, type HomologationProps } from "./HomologationForm";
import { ServiceSummary } from "./ServiceSummary";
import { formatOfficerPhone } from "../domain/officerContact";
export function EvaluationReview({
  id,
  assignmentId,
  needsWhatsApp,
  recipientContact,
  evaluatorName,
  recipientName,
  homologation,
}: {
  id: string;
  assignmentId: string;
  needsWhatsApp: boolean;
  recipientContact?: string | null;
  evaluatorName?: string | null;
  recipientName?: string | null;
  homologation?: HomologationProps;
}) {
  const [message, setMessage] = useState("");
  const canHomologate = Boolean(
    homologation &&
    homologation.current?.validation_status !== "homologado" &&
    (Date.parse(homologation.endsAt) <= Date.parse(homologation.now) || homologation.earlyExitAt),
  );
  const [decision, setDecision] = useState(canHomologate ? "liberar_homologar" : "liberada");
  const releasing = decision !== "devolvida";
  const combined = decision === "liberar_homologar";
  const invitedPhone = recipientContact?.includes("@")
    ? null
    : normalizeEvaluatorWhatsApp(recipientContact ?? "");
  const [otherAreaCode, setOtherAreaCode] = useState(
    Boolean(invitedPhone && !invitedPhone.startsWith("5596")),
  );
  const [phone, setPhone] = useState(
    invitedPhone
      ? invitedPhone.startsWith("5596")
        ? invitedPhone.slice(4)
        : invitedPhone.slice(2)
      : "",
  );
  const phoneId = useId();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [completed, setCompleted] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (pending || completed) return;
        const data = new FormData(e.currentTarget);
        data.set("decision", releasing ? "liberada" : "devolvida");
        if (combined) data.set("homologate", "on");
        setPending(true);
        // A revalidação da ação atualiza a rota dentro da transição do App Router.
        // O estado explícito mantém o botão bloqueado durante o await no React 18.
        startTransition(async () => {
          try {
            const result = await reviewEvaluation(data);
            if (result.error) {
              setMessage(result.error);
              return;
            }
            setMessage(combined ? "Avaliação liberada e horas homologadas." : "Revisão registrada.");
            setCompleted(true);
            if (combined && homologation) {
              router.push(
                `/coordenacao/estagio?carga=pendencias&aposRevisao=${encodeURIComponent(homologation.studentId)}#cadetes`,
              );
            }
          } catch {
            setMessage("Falha ao registrar a revisão. Atualize a página para conferir o resultado antes de tentar novamente.");
          } finally {
            setPending(false);
          }
        });
      }}
      className="space-y-4 rounded-lg border border-primary/30 bg-primary/5 p-4"
    >
      <input type="hidden" name="id" value={id} />
      {!combined && <input type="hidden" name="assignmentId" value={assignmentId} />}
      <h4 className="text-base font-semibold">Conferir e concluir esta avaliação</h4>
      {homologation && <ServiceSummary {...homologation} />}
      <p className="text-sm">
        Confira a resposta acima e o protocolo da mensagem recebida. Você pode liberar a avaliação e
        homologar as horas nesta tela.
      </p>
      <div className="space-y-2 rounded-md border border-primary/20 bg-background p-4 text-sm">
        <p className="text-base font-semibold">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Oficial avaliador</span>
          {evaluatorName ?? recipientName ?? "Confira a identificação na resposta acima"}
        </p>
        <p className="font-medium tabular-nums">
          <span className="mr-1 text-xs text-muted-foreground">Contato de destino do convite:</span> {invitedPhone ? formatOfficerPhone(invitedPhone) : recipientContact ?? "Não informado"}
        </p>
        {recipientName && recipientName !== evaluatorName && (
          <p className="text-xs text-muted-foreground">
            Convite enviado para: {recipientName}. Confira se o remetente é o oficial que respondeu.
          </p>
        )}
      </div>
      <label className="block space-y-1">
        <span>O que deseja fazer?</span>
        <select
          name="decision"
          required
          value={decision}
          onChange={(event) => setDecision(event.target.value)}
          className="h-11 w-full rounded-md border bg-background px-3"
        >
          {canHomologate && (
            <option value="liberar_homologar">Liberar avaliação e homologar horas</option>
          )}
          <option value="liberada">Liberar avaliação ao cadete</option>
          <option value="devolvida">Pedir nova avaliação ao oficial</option>
        </select>
      </label>
      {releasing && (
        <>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              name="identityConfirmed"
              defaultChecked
              required
              className="mt-1"
            />
            {needsWhatsApp
              ? "Conferi o protocolo no WhatsApp da Coordenação e reconheci o número do oficial que acompanhou o cadete."
              : "Conferi que a resposta é do oficial que acompanhou o cadete."}
          </label>
          {needsWhatsApp && (
            <div className="space-y-2">
              <div className="space-y-1">
                <label htmlFor={phoneId} className="block">
                  Celular que enviou a confirmação
                </label>
                <div className="flex items-center rounded-md border border-input bg-background">
                  <span className="shrink-0 border-r px-3 text-muted-foreground">
                    {otherAreaCode ? "+55" : "+55 (96)"}
                  </span>
                  <input
                    id={phoneId}
                    name="whatsappSenderPhone"
                    type="tel"
                    inputMode="numeric"
                    required
                    value={phone}
                    onChange={(event) => setPhone(event.target.value.replace(/\D/g, ""))}
                    pattern={otherAreaCode ? "[0-9]{11}" : "9[0-9]{8}"}
                    maxLength={otherAreaCode ? 11 : 9}
                    placeholder={otherAreaCode ? "DDD + 9XXXXXXXX" : "9XXXXXXXX"}
                    title={
                      otherAreaCode
                        ? "Digite o DDD e os 9 dígitos do celular"
                        : "Digite 9 e os oito números seguintes"
                    }
                    className="h-11 w-full rounded-r-md bg-transparent px-3"
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {invitedPhone
                  ? "Contato do convite sugerido. Confirme o número remetente da mensagem e corrija se necessário."
                  : "Digite apenas o número que enviou a mensagem. Não use o número da Coordenação."}
              </p>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={otherAreaCode}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setPhone((current) =>
                      checked
                        ? /^9\d{8}$/.test(current)
                          ? `96${current}`
                          : current
                        : /^969\d{8}$/.test(current)
                          ? current.slice(2)
                          : "",
                    );
                    setOtherAreaCode(checked);
                  }}
                />
                O oficial usa outro DDD
              </label>
            </div>
          )}
        </>
      )}
      <label className="block space-y-1">
        <span>
          {decision === "devolvida"
            ? "Motivo para pedir nova avaliação"
            : "Observação administrativa (opcional)"}
        </span>
        <textarea
          name="note"
          maxLength={1000}
          rows={2}
          required={decision === "devolvida"}
          className="w-full rounded-md border bg-background p-2"
        />
      </label>
      {decision === "devolvida" && (
        <p className="text-xs text-muted-foreground">
          Depois, gere um novo convite e envie ao oficial. A resposta anterior permanece no
          histórico.
        </p>
      )}
      {combined && homologation && <HomologationFields {...homologation} lockEvaluationReference hideServiceSummary />}
      <Button
        type="submit"
        disabled={pending || completed}
        className="h-auto min-h-11 w-full whitespace-normal text-center sm:w-auto"
      >
        {pending
          ? "Salvando…"
          : combined
            ? "Liberar avaliação e homologar horas"
            : releasing
              ? "Confirmar e liberar avaliação"
              : "Pedir nova avaliação"}
      </Button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
