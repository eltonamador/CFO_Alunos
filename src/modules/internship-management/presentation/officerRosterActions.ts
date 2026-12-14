"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";
import { getSession } from "@/modules/identity/presentation/session";
import {
  normalizeOfficerPhone,
  validateOfficerRosterDraft,
  type OfficerRosterDraft,
} from "../domain/officerRosterInput";

const draftSchema = z.object({
  source_reference: z.string().max(120),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  source_document_id: z.string().uuid().nullable(),
  entries: z
    .array(
      z.object({
        duty_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        site_code: z.enum(["superior", "gbm1", "gbm2", "gbm5"]),
        responsible_name: z.string().max(120),
        phone: z.string().max(32),
        is_officer: z.boolean(),
      }),
    )
    .min(4)
    .max(124),
});

export type OfficerRosterActionResult = { ok: boolean; message: string };

export async function publishOfficerRosterAction(
  input: OfficerRosterDraft,
): Promise<OfficerRosterActionResult> {
  const session = await getSession();
  if (!session?.active || session.isFirstAccess || session.role !== "coordenacao") {
    return { ok: false, message: "Somente a Coordenação pode cadastrar esta escala." };
  }
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: "Revise a referência, as datas e os responsáveis." };
  const error = validateOfficerRosterDraft(parsed.data);
  if (error) return { ok: false, message: error };
  const entries = parsed.data.entries.map((entry) => ({
    ...entry,
    responsible_name: entry.responsible_name.trim(),
    phone: normalizeOfficerPhone(entry.phone)!,
  }));
  const client = createSupabaseServerClient();
  const result = await client.rpc("internship_publish_officer_roster", {
    p_source_reference: parsed.data.source_reference.trim(),
    p_period_start: parsed.data.period_start,
    p_period_end: parsed.data.period_end,
    p_source_document_id: parsed.data.source_document_id,
    p_entries: entries as unknown as Json,
  });
  if (result.error) {
    if (result.error.code === "23505") {
      return { ok: false, message: "Há data e unidade repetidas. Revise a escala." };
    }
    return {
      ok: false,
      message: "Não foi possível publicar a escala. Confira os dados e o PDF escolhido.",
    };
  }
  for (const path of [
    "/coordenacao",
    "/coordenacao/estagio",
    "/coordenacao/estagio/oficiais",
    "/aluno",
    "/aluno/estagio",
  ]) {
    revalidatePath(path);
  }
  return {
    ok: true,
    message: "Escala DOP publicada. A consulta e as sugestões de contato foram atualizadas.",
  };
}

const beachPath = "/coordenacao/estagio/oficiais";

function beachResult(result: string): never {
  for (const path of [beachPath, "/aluno/estagio"]) revalidatePath(path);
  redirect(`${beachPath}?praia=${result}#oficial-praia`);
}

async function requireCoordination() {
  const session = await getSession();
  if (!session?.active || session.isFirstAccess || session.role !== "coordenacao")
    throw new Error("Somente a Coordenação pode cadastrar o oficial de praia.");
}

const beachSchema = z.object({
  dutyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  officerName: z.string().trim().min(3).max(120),
  phone: z.string().max(32),
});

export async function saveBeachOfficerAction(formData: FormData): Promise<void> {
  await requireCoordination();
  const parsed = beachSchema.safeParse({
    dutyDate: formData.get("dutyDate"),
    officerName: formData.get("officerName"),
    phone: formData.get("phone"),
  });
  const phone = parsed.success ? normalizeOfficerPhone(parsed.data.phone) : null;
  if (!parsed.success || !phone) beachResult("invalido");
  const { error } = await createSupabaseServerClient()
    .from("internship_beach_officer_duties")
    .upsert(
      { duty_date: parsed.data.dutyDate, officer_name: parsed.data.officerName, phone },
      { onConflict: "duty_date" },
    );
  beachResult(error ? "falha" : "salvo");
}

export async function removeBeachOfficerAction(formData: FormData): Promise<void> {
  await requireCoordination();
  const parsed = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).safeParse(formData.get("dutyDate"));
  if (!parsed.success) beachResult("invalido");
  const { error } = await createSupabaseServerClient()
    .from("internship_beach_officer_duties")
    .delete()
    .eq("duty_date", parsed.data);
  beachResult(error ? "falha" : "removido");
}
