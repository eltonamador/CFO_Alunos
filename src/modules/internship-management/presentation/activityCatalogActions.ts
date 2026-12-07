"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/identity/presentation/session";
import { canManageActivityCatalog } from "../domain/activityCatalog";
import { parseActivityCatalogForm } from "../application/activityCatalog";

export type ActivityCatalogState = { error?: string; success?: string };

export async function endModalityLimit(form: FormData): Promise<ActivityCatalogState> {
  if (!canManageActivityCatalog(await getSession()))
    return { error: "Somente a Coordenação pode encerrar uma restrição." };
  const id = z.string().uuid().safeParse(form.get("limitId"));
  const reason = z.string().trim().min(10).max(500).safeParse(form.get("reason"));
  if (!id.success) return { error: "Restrição inválida. Atualize a página." };
  if (!reason.success) return { error: "Informe uma justificativa de 10 a 500 caracteres." };
  const { data, error } = await createSupabaseServerClient().rpc("internship_end_modality_limit", {
    p_limit_id: id.data,
    p_reason: reason.data,
  });
  if (error || data !== id.data)
    return {
      error: "Não foi possível confirmar o encerramento. Atualize a página e confira a restrição.",
    };
  revalidatePath("/coordenacao/estagio/modalidades");
  revalidatePath("/coordenacao/estagio");
  return { success: "Restrição encerrada." };
}

export async function saveInternshipActivity(form: FormData): Promise<ActivityCatalogState> {
  if (!canManageActivityCatalog(await getSession()))
    return { error: "Somente a Coordenação pode cadastrar ou alterar modalidades." };
  const input = parseActivityCatalogForm(form);
  if (!input)
    return { error: "Confira nome, vertente e duração sugerida, entre 1 minuto e 72 horas." };
  const { error } = await createSupabaseServerClient().rpc("internship_save_activity_type", input);
  if (error) {
    if (error.code === "23505")
      return { error: "Já existe uma modalidade com esse nome ou identificação neste programa." };
    if (error.code === "40001")
      return {
        error: "A modalidade mudou desde a abertura desta página. Atualize antes de salvar.",
      };
    if (["23514", "42501"].includes(error.code)) return { error: error.message };
    return { error: "Não foi possível salvar a modalidade. Atualize a página e tente novamente." };
  }
  revalidatePath("/coordenacao/estagio/modalidades");
  return { success: input.p_id ? "Modalidade atualizada." : "Modalidade cadastrada." };
}
