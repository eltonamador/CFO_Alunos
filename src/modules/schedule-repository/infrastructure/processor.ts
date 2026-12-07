import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import type { Database, Json } from "@/lib/supabase/types";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { parseScheduleText, SCHEDULE_PARSER_REVISION } from "../domain/parser";
import { isAcademyOfficerSchedule } from "../domain/officerRoster";
import { extractSchedulePdfText, ScheduleExtractionError } from "./pdfText";
import { extractOfficerSchedulePdf } from "./officerPdf";
import { parseDopRosterText } from "@/modules/internship-management/domain/dopRosterParser";
import { validateOfficerRosterDraft } from "@/modules/internship-management/domain/officerRosterInput";

interface ClaimedRun {
  run_id: string;
  document_id: string;
  class_id: string;
  storage_path: string;
  schedule_type_name: string;
  period_start: string | null;
  method: "auto" | "native_text" | "ocr";
  attempt: number;
}

type AdminClient = SupabaseClient<Database>;

async function finishFailure(client: AdminClient, runId: string, error: unknown) {
  const known = error instanceof ScheduleExtractionError;
  const code = known ? error.code : "PROCESSING_FAILED";
  const message = error instanceof Error ? error.message : "Falha inesperada no processamento.";
  const { error: finishError } = await client.rpc("schedule_complete_processing_run", {
    p_run_id: runId,
    p_status: "failed",
    p_metrics: {},
    p_candidates: [],
    p_error_code: code,
    p_error_message: message.slice(0, 2000),
  });
  if (finishError) throw new Error(`Falha ao registrar erro do parser: ${finishError.message}`);
  return { status: "failed" as const, runId, errorCode: code };
}

async function processClaimedSchedule(client: AdminClient, run: ClaimedRun) {
  try {
    const download = await client.storage.from("schedule-pdfs").download(run.storage_path);
    if (download.error || !download.data) {
      throw new Error(`Falha ao baixar PDF: ${download.error?.message ?? "arquivo ausente"}`);
    }
    const pdfBytes = new Uint8Array(await download.data.arrayBuffer());
    if (run.schedule_type_name === "Superior e Comando do Socorro") {
      const extracted = await extractSchedulePdfText(
        pdfBytes,
        run.method,
        env.SCHEDULE_OCR_PROVIDER,
        env.SCHEDULE_OCR_LANGUAGE,
      );
      const parsed = parseDopRosterText(extracted.text);
      const validation = parsed.complete
        ? validateOfficerRosterDraft({
            source_reference: parsed.reference,
            period_start: parsed.periodStart,
            period_end: parsed.periodEnd,
            source_document_id: run.document_id,
            entries: parsed.entries,
          })
        : "As quatro posições de cada dia não foram identificadas.";
      const document = await client
        .from("schedule_documents")
        .select("period_start,period_end")
        .eq("id", run.document_id)
        .single();
      if (document.error || !document.data)
        throw new Error("Não foi possível conferir a vigência do PDF DOP.");
      const periodMatches =
        document.data.period_start === parsed.periodStart &&
        document.data.period_end === parsed.periodEnd;
      let rosterId: string | null = null;
      if (!validation && periodMatches) {
        const imported = await client.rpc("internship_import_officer_roster_from_document", {
          p_document_id: run.document_id,
          p_source_reference: parsed.reference,
          p_entries: parsed.entries as unknown as Json,
        });
        if (imported.error || !imported.data)
          throw new Error(`Falha ao registrar responsáveis da DOP: ${imported.error?.message}`);
        rosterId = imported.data;
      }
      const status = rosterId ? "succeeded" : "partial";
      const metrics = {
        pages: extracted.pages,
        extractionMethod: extracted.extractionMethod,
        officerCount: parsed.entries.length,
        rosterId,
        warnings: parsed.warnings,
        note: rosterId
          ? "Responsáveis DOP importados para consulta e avaliação."
          : `PDF DOP precisa de conferência: ${validation ?? "vigência do documento diferente das datas extraídas"}`,
      };
      const { error } = await client.rpc("schedule_complete_processing_run", {
        p_run_id: run.run_id,
        p_status: status,
        p_metrics: metrics,
        p_candidates: [],
      });
      if (error) throw new Error(`Falha ao concluir o PDF DOP: ${error.message}`);
      return { status, runId: run.run_id, metrics };
    }
    const extracted = await extractSchedulePdfText(
      pdfBytes,
      run.method,
      env.SCHEDULE_OCR_PROVIDER,
      env.SCHEDULE_OCR_LANGUAGE,
    );
    // ODA é uma escala de oficiais, inclusive quando a extração precisa de revisão.
    // Não procurar nomes de cadetes em cabeçalhos, prescrições ou observações.
    if (isAcademyOfficerSchedule(run.schedule_type_name)) {
      const identities = await client
        .from("cfo_coordination_members")
        .select("service_alias,profile_id")
        .eq("active", true)
        .not("service_alias", "is", null);
      if (identities.error)
        throw new Error(`Falha ao carregar oficiais: ${identities.error.message}`);
      const officerEntries = await extractOfficerSchedulePdf(
        pdfBytes,
        (identities.data ?? []).flatMap((identity) =>
          identity.service_alias
            ? [{ serviceAlias: identity.service_alias, profileId: identity.profile_id }]
            : [],
        ),
      );
      if (officerEntries.length) {
        const inserted = await client.from("schedule_officer_assignments").insert(
          officerEntries.map((entry) => ({
            ...entry,
            run_id: run.run_id,
            document_id: run.document_id,
          })),
        );
        if (inserted.error)
          throw new Error(`Falha ao registrar escala ODA: ${inserted.error.message}`);
      }
      const status = officerEntries.length ? "succeeded" : "partial";
      const metrics = {
        officerCount: officerEntries.length,
        candidateCount: 0,
        reviewCount: 0,
        pages: extracted.pages,
        extractionMethod: extracted.extractionMethod,
        extractedText: extracted.text.slice(0, 100_000),
        note: officerEntries.length
          ? "Serviços de oficiais da Academia identificados."
          : "Não foi possível identificar os serviços de oficiais. Use a importação conferida para revisar o original.",
      };
      const { error } = await client.rpc("schedule_complete_processing_run", {
        p_run_id: run.run_id,
        p_status: status,
        p_metrics: metrics,
        p_candidates: [],
      });
      if (error) throw new Error(`Falha ao concluir a escala da Academia: ${error.message}`);
      return { status, runId: run.run_id, metrics };
    }
    const students = await client
      .from("students")
      .select("id,student_number,full_name,war_name")
      .eq("class_id", run.class_id)
      .is("deleted_at", null)
      .eq("course_status", "matriculado");
    if (students.error) throw new Error(`Falha ao carregar cadetes: ${students.error.message}`);

    const parsed = parseScheduleText(
      extracted.text,
      (students.data ?? []).map((student) => ({
        id: student.id,
        studentNumber: student.student_number,
        fullName: student.full_name,
        warName: student.war_name,
      })),
      {
        referenceYear: run.period_start
          ? Number(run.period_start.slice(0, 4))
          : new Date().getUTCFullYear(),
        defaultDutyFunction: run.schedule_type_name,
      },
    );
    const resultStatus = parsed.status;
    const metrics = {
      ...parsed.metrics,
      officerCount: 0,
      pages: extracted.pages,
      extractedCharacters: extracted.text.length,
      extractionMethod: extracted.extractionMethod,
      extractedText: extracted.text.slice(0, 100_000),
      extractedTextTruncated: extracted.text.length > 100_000,
    };
    const { error: completionError } = await client.rpc("schedule_complete_processing_run", {
      p_run_id: run.run_id,
      p_status: resultStatus,
      p_metrics: metrics,
      p_candidates: parsed.candidates as unknown as Json,
    });
    if (completionError)
      throw new Error(`Falha ao concluir processamento: ${completionError.message}`);
    return { status: resultStatus, runId: run.run_id, metrics };
  } catch (error) {
    return finishFailure(client, run.run_id, error);
  }
}

export async function processNextSchedule() {
  const client = createSupabaseAdminClient();
  const { data, error } = await client.rpc("schedule_claim_processing_run", {
    p_parser_revision: SCHEDULE_PARSER_REVISION,
  });
  if (error) throw new Error(`Falha ao obter item da fila: ${error.message}`);
  const run = (data?.[0] ?? null) as ClaimedRun | null;
  return run ? processClaimedSchedule(client, run) : null;
}

/** Processa a solicitação recém-criada sem depender do cron diário. */
export async function processScheduleDocumentNow(documentId: string) {
  const client = createSupabaseAdminClient();
  const { data, error } = await client.rpc("schedule_claim_processing_run_for_document", {
    p_document_id: documentId,
    p_parser_revision: SCHEDULE_PARSER_REVISION,
  });
  if (error) throw new Error(`Falha ao iniciar o processamento imediato: ${error.message}`);
  const run = (data?.[0] ?? null) as ClaimedRun | null;
  return run ? processClaimedSchedule(client, run) : null;
}
