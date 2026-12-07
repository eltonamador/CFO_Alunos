"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ScheduleDocumentView } from "@/modules/schedule-repository/application/types";
import type { ParsedDopRoster } from "@/modules/internship-management/domain/dopRosterParser";
import {
  OFFICER_SITE_CODES,
  rosterDays,
  validateOfficerRosterDraft,
  type OfficerRosterEntryInput,
  type OfficerSiteCode,
} from "@/modules/internship-management/domain/officerRosterInput";
import { publishOfficerRosterAction } from "@/modules/internship-management/presentation/officerRosterActions";
import { processScheduleNowAction } from "@/modules/schedule-repository/presentation/actions";

type Cell = { name: string; phone: string; isOfficer: boolean };
const siteLabels: Record<OfficerSiteCode, string> = {
  superior: "Superior de Dia",
  gbm1: "1º GBM · Chefe/Comandante do Socorro",
  gbm2: "2º GBM · Oficial de Dia/Chefe/Comandante",
  gbm5: "5º GBM · Oficial de Dia/Chefe do Socorro",
};

export function DopRosterImportReview({
  parsed,
  file,
  classId,
  typeId,
  documents,
}: {
  parsed: ParsedDopRoster;
  file: File;
  classId: string;
  typeId: string;
  documents: ScheduleDocumentView[];
}) {
  const router = useRouter();
  const [reference, setReference] = useState(parsed.reference);
  const [cells, setCells] = useState<Record<string, Cell>>(() =>
    Object.fromEntries(
      parsed.entries.map((entry) => [
        `${entry.duty_date}:${entry.site_code}`,
        { name: entry.responsible_name, phone: entry.phone, isOfficer: entry.is_officer },
      ]),
    ),
  );
  const [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const days = rosterDays(parsed.periodStart, parsed.periodEnd);

  function update(date: string, site: OfficerSiteCode, patch: Partial<Cell>) {
    const key = `${date}:${site}`;
    setCells((current) => ({
      ...current,
      [key]: { name: "", phone: "", isOfficer: true, ...current[key], ...patch },
    }));
    setReviewed(false);
  }

  async function publish() {
    setError(null);
    const entries: OfficerRosterEntryInput[] = days.flatMap((date) =>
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
    const draft = {
      source_reference: reference,
      period_start: parsed.periodStart,
      period_end: parsed.periodEnd,
      source_document_id: documentId,
      entries,
    };
    const validation = validateOfficerRosterDraft(draft);
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(true);
    try {
      const client = createSupabaseBrowserClient();
      let id = documentId;
      let isNewDocument = false;
      if (!id) {
        const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
        const checksum = [...new Uint8Array(digest)]
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");
        const existing = documents.find(
          (item) =>
            item.class_id === classId &&
            item.schedule_type_id === typeId &&
            item.publication_status === "published" &&
            item.checksum_sha256 === checksum,
        );
        if (existing) {
          if (
            existing.period_start !== parsed.periodStart ||
            existing.period_end !== parsed.periodEnd
          ) {
            throw new Error(
              "O PDF já publicado tem vigência diferente. Confira o cadastro existente.",
            );
          }
          id = existing.id;
        } else {
          const registered = await client.rpc("schedule_register_document", {
            p_class_id: classId,
            p_schedule_type_id: typeId,
            p_original_filename: file.name,
            p_size_bytes: file.size,
            p_checksum_sha256: checksum,
            p_period_start: parsed.periodStart,
            p_period_end: parsed.periodEnd,
          });
          if (registered.error || !registered.data)
            throw new Error(registered.error?.message ?? "Não foi possível reservar o PDF.");
          const document = registered.data;
          const upload = await client.storage
            .from("schedule-pdfs")
            .upload(document.storage_path, file, {
              contentType: "application/pdf",
              upsert: false,
            });
          if (upload.error) {
            await client.rpc("schedule_fail_upload", {
              p_document_id: document.id,
              p_reason: "Falha de envio durante a conferência da DOP",
            });
            throw new Error("Falha ao enviar o PDF. Tente novamente.");
          }
          const finalized = await client.rpc("schedule_finalize_document", {
            p_document_id: document.id,
          });
          if (finalized.error) {
            throw new Error("PDF enviado, mas a publicação do documento precisa ser concluída.");
          }
          id = document.id;
          isNewDocument = true;
        }
        setDocumentId(id);
      }
      const result = await publishOfficerRosterAction({ ...draft, source_document_id: id });
      if (!result.ok) throw new Error(result.message);
      let processingNotice = "";
      if (isNewDocument) {
        const queued = await client.rpc("schedule_request_reprocess", {
          p_document_id: id!,
          p_method: "auto",
        });
        if (queued.error) {
          processingNotice =
            " O cadastro está disponível; o PDF ainda precisa de processamento no repositório.";
        } else {
          const processed = await processScheduleNowAction(id!);
          if (!processed.ok) processingNotice = ` ${processed.message}`;
        }
      }
      setSuccess(
        `Escala ${reference.trim()} publicada com ${entries.length} responsáveis. A consulta e os contatos das avaliações foram atualizados.${processingNotice}`,
      );
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível publicar a DOP.");
    } finally {
      setBusy(false);
    }
  }

  if (success) return <Alert variant="success">{success}</Alert>;
  return (
    <section className="space-y-4 rounded-xl border p-4" aria-label="Conferência da DOP">
      <div>
        <h3 className="font-display text-lg font-semibold">Conferir responsáveis da DOP</h3>
        <p className="text-sm text-muted-foreground">
          Foram identificadas {parsed.entries.length} de {days.length * 4} posições. Confira nome,
          patente e telefone no PDF antes de publicar. O arquivo será vinculado à escala.
        </p>
      </div>
      {parsed.warnings.length > 0 && (
        <Alert variant="default">
          <strong>Itens para conferir:</strong>
          <ul className="mt-1 list-disc pl-5">
            {parsed.warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </Alert>
      )}
      {!days.length && (
        <Alert variant="destructive">
          As datas não foram identificadas. Confira o PDF e use o{" "}
          <Link href="/coordenacao/estagio/oficiais" className="underline">
            cadastro manual
          </Link>
          .
        </Alert>
      )}
      <label className="block space-y-1 text-sm">
        <span>Referência da DOP</span>
        <Input
          value={reference}
          onChange={(event) => {
            setReference(event.target.value);
            setReviewed(false);
          }}
          maxLength={120}
        />
      </label>
      <p className="text-sm font-semibold">
        Vigência: {parsed.periodStart} a {parsed.periodEnd}
      </p>
      {days.map((date) => (
        <fieldset key={date} className="rounded-lg border p-3">
          <legend className="px-1 font-semibold">{date}</legend>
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
                    />
                  </label>
                  <label className="block space-y-1">
                    <span>Telefone com DDD</span>
                    <Input
                      type="tel"
                      value={cell.phone}
                      onChange={(event) => update(date, site, { phone: event.target.value })}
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
                      Outro responsável; não sugerir como oficial
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={reviewed}
          onChange={(event) => setReviewed(event.target.checked)}
        />
        Conferi as quatro posições de cada dia, os nomes e os telefones com o PDF original.
      </label>
      <Button
        type="button"
        disabled={busy || !reviewed || !days.length}
        onClick={() => void publish()}
      >
        {busy ? "Publicando…" : `Publicar ${days.length * 4} responsáveis`}
      </Button>
      {error && <Alert variant="destructive">{error}</Alert>}
    </section>
  );
}
