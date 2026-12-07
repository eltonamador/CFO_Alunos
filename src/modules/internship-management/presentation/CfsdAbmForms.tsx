"use client";
import { useState } from "react";
import { ActionForm } from "./CfsdForms";
import { linkCfsdAbm, decideCfsdAbm } from "./cfsdAbmActions";
import type { CfsdAbmSource } from "../infrastructure/cfsdAbm";

const field = "mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3 py-2";
const date = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Belem",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));

export function CfsdAbmLinkForm({
  activityId,
  requestId,
  sources,
}: {
  activityId: string;
  requestId: string;
  sources: CfsdAbmSource[];
}) {
  const [sourceId, setSourceId] = useState("");
  const source = sources.find((row) => row.id === sourceId);
  return (
    <ActionForm action={linkCfsdAbm} label="Salvar vínculo em rascunho">
      <input type="hidden" name="activityId" value={activityId} />
      <input type="hidden" name="requestId" value={requestId} />
      <input
        type="hidden"
        name="sourceSnapshot"
        value={source ? JSON.stringify(source.snapshot) : ""}
      />
      <label className="block text-sm font-medium">
        Serviço ABM existente
        <select
          name="sourceId"
          required
          value={source?.id ?? ""}
          onChange={(event) => setSourceId(event.target.value)}
          className={field}
        >
          <option value="">Selecione o compromisso já cadastrado</option>
          {sources.map((row) => (
            <option key={row.id} value={row.id}>
              {row.number} · {row.name} · {date(row.start)} · {row.role}
            </option>
          ))}
        </select>
      </label>
      {source ? (
        <p className="text-sm">
          Origem preservada: {source.role}, de {date(source.start)} até {date(source.end)}. Crédito
          curricular proposto: 12h de Liderança. Nenhum plantão será criado.
        </p>
      ) : null}
      <fieldset key={source ? JSON.stringify(source.snapshot) : sourceId} className="space-y-3">
        <label className="block text-sm font-medium">
          Função no documento do apoio CFSD
          <select name="sourceFunction" required defaultValue="" className={field}>
            <option value="">Confira a função no PDF</option>
            <option value="Cadete de Dia ao 1º Ano">Cadete de Dia ao 1º Ano</option>
            <option value="Apoio ao Dia ao 1º Ano">Apoio ao Dia ao 1º Ano</option>
          </select>
        </label>
        <label className="block text-sm font-medium">
          Justificativa da conciliação e divergências de função
          <textarea
            name="reason"
            required
            minLength={10}
            maxLength={500}
            rows={3}
            className={field}
            placeholder="Identifique o mesmo apoio ao CFSD; registre diferenças entre a função no PDF e no sistema, preservando a escala."
          />
        </label>
        <label className="flex gap-2 text-sm">
          <input type="checkbox" name="confirmed" required className="mt-1" />
          Conferi o documento, o cadete e os horários. Este é o mesmo serviço do apoio ao CFSD desta atividade; a
          função original da escala deve ser preservada.
        </label>
      </fieldset>
    </ActionForm>
  );
}
export function CfsdAbmDecisionForm({
  linkId,
  discard = false,
}: {
  linkId: string;
  discard?: boolean;
}) {
  return (
    <ActionForm
      action={decideCfsdAbm}
      label={discard ? "Descartar vínculo em rascunho" : "Confirmar enquadramento e reservar 12h"}
    >
      <input type="hidden" name="linkId" value={linkId} />
      <input type="hidden" name="status" value={discard ? "cancelado" : "confirmado"} />
      <label className="block text-sm font-medium">
        Justificativa da decisão
        <textarea name="reason" required minLength={5} maxLength={500} rows={2} className={field} />
      </label>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" name="confirmed" required className="mt-1" />
        {discard
          ? "Conferi o descarte deste vínculo, preservando o serviço ABM."
          : "Conferi o enquadramento: reservar 12h curriculares, sem publicar outra escala nem homologar horas."}
      </label>
    </ActionForm>
  );
}
