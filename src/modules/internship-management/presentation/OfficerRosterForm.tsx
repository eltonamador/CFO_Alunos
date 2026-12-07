"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { OFFICER_SITE_CODES, rosterDays, type OfficerSiteCode } from "../domain/officerRosterInput";
import { publishOfficerRosterAction } from "./officerRosterActions";

type DocumentOption = {
  id: string;
  original_filename: string;
  period_start: string | null;
  period_end: string | null;
};
type Cell = { name: string; phone: string; isOfficer: boolean };

const siteLabels: Record<OfficerSiteCode, string> = {
  superior: "Superior de Dia",
  gbm1: "1º GBM · Chefe/Comandante do Socorro",
  gbm2: "2º GBM · Oficial de Dia/Chefe/Comandante",
  gbm5: "5º GBM · Oficial de Dia/Chefe do Socorro",
};

function nextSixDays(from: string) {
  const date = new Date(`${from}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 6);
  return date.toISOString().slice(0, 10);
}

export function OfficerRosterForm({ documents }: { documents: DocumentOption[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [reference, setReference] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [cells, setCells] = useState<Record<string, Cell>>({});
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const dates = rosterDays(from, to);

  function update(date: string, site: OfficerSiteCode, patch: Partial<Cell>) {
    const key = `${date}:${site}`;
    setCells((current) => ({
      ...current,
      [key]: { name: "", phone: "", isOfficer: true, ...current[key], ...patch },
    }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    if (!dates.length) {
      setNotice({ ok: false, text: "Informe um período válido de até 31 dias." });
      return;
    }
    const entries = dates.flatMap((date) =>
      OFFICER_SITE_CODES.map((site) => {
        const cell = cells[`${date}:${site}`] ?? { name: "", phone: "", isOfficer: true };
        return {
          duty_date: date,
          site_code: site,
          responsible_name: cell.name,
          phone: cell.phone,
          is_officer: site === "superior" ? true : cell.isOfficer,
        };
      }),
    );
    startTransition(async () => {
      try {
        const result = await publishOfficerRosterAction({
          source_reference: reference,
          period_start: from,
          period_end: to,
          source_document_id: documentId || null,
          entries,
        });
        setNotice({ ok: result.ok, text: result.message });
        if (result.ok) router.refresh();
      } catch {
        setNotice({ ok: false, text: "Não foi possível enviar a escala. Tente novamente." });
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border bg-card p-4">
      <div>
        <h2 className="font-display text-xl font-bold">Cadastrar escala DOP</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Informe Superior de Dia, Oficial Chefe e Comandante do Socorro nos três GBMs. Uma nova
          publicação para o mesmo período substitui a previsão na consulta e preserva o histórico.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-sm sm:col-span-3">
          <span>Referência da DOP</span>
          <Input
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="DOP 0122/2026"
            maxLength={120}
            required
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>De</span>
          <Input
            type="date"
            value={from}
            onChange={(event) => {
              const value = event.target.value;
              setFrom(value);
              if (value && (!to || to < value)) setTo(nextSixDays(value));
            }}
            required
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>Até</span>
          <Input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => setTo(event.target.value)}
            required
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>PDF publicado · opcional</span>
          <Select value={documentId} onChange={(event) => setDocumentId(event.target.value)}>
            <option value="">Sem PDF vinculado</option>
            {documents.map((document) => (
              <option key={document.id} value={document.id}>
                {document.original_filename}
                {document.period_start ? ` · ${document.period_start}` : ""}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <p className="text-sm text-muted-foreground">
        Para ler uma nova DOP e conferir os responsáveis antes de publicar, use o tipo “Superior e
        Comando do Socorro” em{" "}
        <Link href="/coordenacao/escalas" className="font-semibold text-primary underline">
          Escalas PDF
        </Link>
        . Este formulário também permite cadastrar ou corrigir uma escala manualmente.
      </p>
      {from && to && !dates.length && (
        <Alert variant="destructive">Período inválido ou maior que 31 dias.</Alert>
      )}
      {dates.map((date) => (
        <fieldset key={date} className="space-y-3 rounded-lg border p-3">
          <legend className="px-1 font-semibold">
            {new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(
              new Date(`${date}T00:00:00Z`),
            )}
          </legend>
          <div className="grid gap-3 lg:grid-cols-2">
            {OFFICER_SITE_CODES.map((site) => {
              const cell = cells[`${date}:${site}`] ?? { name: "", phone: "", isOfficer: true };
              return (
                <div key={site} className="space-y-2 rounded-md bg-muted/30 p-3 text-sm">
                  <p className="font-semibold">{siteLabels[site]}</p>
                  <label className="block space-y-1">
                    <span>Posto e nome</span>
                    <Input
                      value={cell.name}
                      onChange={(event) => update(date, site, { name: event.target.value })}
                      maxLength={120}
                      required
                    />
                  </label>
                  <label className="block space-y-1">
                    <span>Telefone com DDD</span>
                    <Input
                      type="tel"
                      value={cell.phone}
                      onChange={(event) => update(date, site, { phone: event.target.value })}
                      placeholder="(96) 99999-9999"
                      required
                    />
                  </label>
                  {site !== "superior" && (
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={!cell.isOfficer}
                        onChange={(event) =>
                          update(date, site, { isOfficer: !event.target.checked })
                        }
                      />
                      Outro responsável (ex.: subtenente); não sugerir como oficial
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      {notice && <Alert variant={notice.ok ? "success" : "destructive"}>{notice.text}</Alert>}
      <Button type="submit" disabled={pending || !dates.length}>
        {pending ? "Publicando…" : "Publicar escala DOP"}
      </Button>
    </form>
  );
}
