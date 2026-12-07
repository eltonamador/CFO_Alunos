"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/identity/presentation/session";
import { canManageActivityCatalog } from "../domain/activityCatalog";
import { CFSD_T5_WEEK_ZERO_POLICY } from "../domain/cfsdCredit";
import {
  parseCfsdActivity,
  parseCfsdTurn,
  parseCfsdDecision,
  parseCfsdHomologation,
} from "../application/cfsd";

export type CfsdActionState = { error?: string; success?: string };
const path = "/coordenacao/estagio/cfsd";
async function authorized() {
  return canManageActivityCatalog(await getSession());
}
function failure(error: { code?: string; message: string }): CfsdActionState {
  return {
    error: ["23514", "23505", "42501", "40001"].includes(error.code ?? "")
      ? error.message
      : "Não foi possível concluir. Atualize a página e tente novamente.",
  };
}
function refresh() {
  for (const target of [
    path,
    "/coordenacao/estagio",
    "/coordenacao/estagio/agenda",
    "/coordenacao/estagio/pendencias",
    "/coordenacao/estagio/relatorios",
    "/aluno/estagio",
    "/aluno",
    "/coordenacao",
  ])
    revalidatePath(target);
}

export async function createCfsdActivity(form: FormData): Promise<CfsdActionState> {
  if (!(await authorized())) return { error: "Somente a Coordenação cadastra atividades de CFSD." };
  const input = parseCfsdActivity(form);
  if (!input)
    return { error: "Confira título, local, período, documento autorizador e supervisor." };
  const policy = form.get("creditPolicy") || "";
  if (policy !== "" && policy !== CFSD_T5_WEEK_ZERO_POLICY)
    return { error: "Selecione um enquadramento de crédito válido." };
  if (policy && (input.p_starts_on !== "2026-10-26" || input.p_ends_on !== "2026-10-31"))
    return { error: "Esta autorização T5 abrange 26 a 31/10/2026, incluindo o término da madrugada." };
  const { error } = await createSupabaseServerClient().rpc(
    policy ? "internship_cfsd_t5_create_activity" : "internship_cfsd_create_activity", input);
  if (error) return failure(error);
  revalidatePath(path);
  return { success: "Atividade cadastrada. Cadastre os turnos em rascunho para revisão." };
}
export async function createCfsdTurn(form: FormData): Promise<CfsdActionState> {
  if (!(await authorized())) return { error: "Somente a Coordenação cadastra turnos de CFSD." };
  const input = parseCfsdTurn(form);
  if (!input)
    return {
      error:
        "Confira missão, cadetes distintos e horários de início e término, com até 72 horas por turno.",
    };
  const { error } = await createSupabaseServerClient().rpc("internship_cfsd_create_turn", input);
  if (error) return failure(error);
  revalidatePath(path);
  return {
    success: "Rascunho cadastrado para revisão. Ainda não há reserva nem crédito de horas.",
  };
}
export async function decideCfsdTurn(form: FormData): Promise<CfsdActionState> {
  if (!(await authorized()))
    return { error: "Somente a Coordenação confirma ou descarta turnos de CFSD." };
  const input = parseCfsdDecision(form);
  if (!input) return { error: "Confirme a conferência do rascunho e informe uma justificativa." };
  const { error } = await createSupabaseServerClient().rpc(
    "internship_cfsd_set_turn_status",
    input,
  );
  if (error) return failure(error);
  refresh();
  return {
    success:
      input.p_status === "publicado"
        ? "Turno confirmado na escala. Horas reservadas; crédito depende da homologação."
        : "Rascunho descartado, com histórico preservado.",
  };
}
export async function homologateCfsd(form: FormData): Promise<CfsdActionState> {
  if (!(await authorized())) return { error: "Somente a Coordenação homologa Liderança." };
  const input = parseCfsdHomologation(form);
  if (!input)
    return {
      error:
        "Confira presença, horários efetivos, minutos, supervisor, atesto e justificativa da correção. Horas futuras não podem ser homologadas.",
    };
  const { error } = await createSupabaseServerClient().rpc("internship_cfsd_homologate", input);
  if (error) return failure(error);
  refresh();
  return {
    success: "Horas homologadas em Liderança e incluídas uma única vez no total do estágio.",
  };
}
