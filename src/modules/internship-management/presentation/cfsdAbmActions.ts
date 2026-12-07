"use server";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/identity/presentation/session";
import { canManageActivityCatalog } from "../domain/activityCatalog";
import {
  parseCfsdAbmLink,
  parseCfsdAbmDecision,
  parseCfsdAbmHomologation,
} from "../application/cfsdAbm";
import type { CfsdActionState } from "./cfsdActions";
function failure(error: { code?: string; message: string }): CfsdActionState {
  return {
    error: ["23514", "23505", "42501", "40001"].includes(error.code ?? "")
      ? error.message
      : "Não foi possível concluir. Atualize a página e confira os dados.",
  };
}
function refresh() {
  for (const path of [
    "/coordenacao/estagio/cfsd",
    "/coordenacao/estagio/cfsd/previa-t5",
    "/coordenacao/estagio",
    "/coordenacao/estagio/relatorios",
    "/aluno/estagio",
    "/aluno",
    "/coordenacao",
  ])
    revalidatePath(path);
}
export async function linkCfsdAbm(form: FormData): Promise<CfsdActionState> {
  if (!canManageActivityCatalog(await getSession()))
    return { error: "Somente a Coordenação concilia serviços ABM." };
  const input = parseCfsdAbmLink(form);
  if (!input)
    return {
      error:
        "Selecione o serviço existente, confira a fonte e explique seu vínculo com o apoio ao CFSD.",
    };
  const result = await createSupabaseServerClient().rpc("internship_cfsd_abm_link", input);
  if (result.error) return failure(result.error);
  refresh();
  return {
    success:
      "Conciliação em rascunho. O serviço ABM foi preservado; nenhuma reserva ou hora homologada criada.",
  };
}
export async function decideCfsdAbm(form: FormData): Promise<CfsdActionState> {
  if (!canManageActivityCatalog(await getSession()))
    return { error: "Somente a Coordenação confirma a conciliação." };
  const input = parseCfsdAbmDecision(form);
  if (!input) return { error: "Confirme a conferência do vínculo e informe a justificativa." };
  const result = await createSupabaseServerClient().rpc("internship_cfsd_abm_decide", input);
  if (result.error) return failure(result.error);
  refresh();
  return {
    success:
      input.p_status === "confirmado"
        ? "Enquadramento confirmado: 12h curriculares reservadas, sem nova escala. A homologação depende do atesto."
        : "Rascunho descartado com histórico preservado.",
  };
}
export async function homologateCfsdAbm(form: FormData): Promise<CfsdActionState> {
  if (!canManageActivityCatalog(await getSession()))
    return { error: "Somente a Coordenação homologa Liderança." };
  const input = parseCfsdAbmHomologation(form);
  if (!input)
    return {
      error:
        "Confira o atesto, os horários cumpridos e a justificativa. O crédito integral é de 12h por participação.",
    };
  const result = await createSupabaseServerClient().rpc("internship_cfsd_abm_homologate", input);
  if (result.error) return failure(result.error);
  refresh();
  return {
    success:
      "Crédito de Liderança homologado uma única vez, com o serviço ABM original preservado.",
  };
}
