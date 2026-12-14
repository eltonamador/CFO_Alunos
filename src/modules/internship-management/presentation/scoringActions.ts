"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireScoreCoordination } from "./scoringAccess";
import type {
  ScorePreview,
  HistoricalScorePreview,
  ScoreAutomationPreview,
} from "../domain/scoring";

const path = "/coordenacao/estagio/pontuacao";
const reason = z.string().trim().min(5).max(2000);
const uuid = z.string().uuid();
function failure(error: { code?: string; message: string }) {
  return {
    error: ["23514", "40001"].includes(error.code ?? "")
      ? error.message
      : "Não foi possível concluir. Atualize a página e confira seu acesso.",
  };
}
export async function simulateScores() {
  await requireScoreCoordination();
  const { data, error } = await createSupabaseServerClient().rpc("internship_score_preview");
  if (error) return failure(error);
  return { preview: data as unknown as ScorePreview };
}
export async function processScores(form: FormData) {
  await requireScoreCoordination();
  const parsed = z
    .object({
      hash: z.string().regex(/^[a-f0-9]{64}$/),
      applicability: z.enum(["historica", "nao_confirmada"]),
      reason,
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Simule primeiro e informe a aplicação e o motivo." };
  const x = parsed.data;
  const { data, error } = await createSupabaseServerClient().rpc("internship_score_process", {
    p_hash: x.hash,
    p_applicability: x.applicability,
    p_reason: x.reason,
  });
  if (error) return failure(error);
  revalidatePath(path);
  return {
    success: true,
    summary: data as {
      inserted?: number;
      calculated?: number;
      pending?: number;
      repeated?: boolean;
    },
  };
}
export async function reviewScore(form: FormData) {
  await requireScoreCoordination();
  const parsed = z
    .object({
      id: uuid,
      expected: z.coerce.number().int().nonnegative(),
      decision: z.enum(["conferida", "pendente", "desfeita", "restaurada"]),
      applicability: z.enum(["historica", "vigente", "nao_confirmada"]),
      effectiveFrom: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
      evidence: reason,
      reason,
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { error: "Confira decisão, aplicação, fundamento e motivo (mínimo 5 caracteres)." };
  const x = parsed.data;
  const { error } = await createSupabaseServerClient().rpc("internship_score_review", {
    p_id: x.id,
    p_expected: x.expected,
    p_decision: x.decision,
    p_applicability: x.applicability,
    p_effective_from: x.effectiveFrom ? `${x.effectiveFrom}T00:00:00-03:00` : null,
    p_evidence: x.evidence,
    p_reason: x.reason,
  });
  if (error) return failure(error);
  revalidatePath(path);
  return { success: true };
}
export async function recalculateScore(form: FormData) {
  await requireScoreCoordination();
  const parsed = z.object({ id: uuid, reason }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Justifique o recálculo (mínimo 5 caracteres)." };
  const { error } = await createSupabaseServerClient().rpc("internship_score_recalculate", {
    p_id: parsed.data.id,
    p_reason: parsed.data.reason,
  });
  if (error) return failure(error);
  revalidatePath(path);
  return { success: true };
}

export async function simulateHistoricalScores() {
  await requireScoreCoordination();
  const { data, error } = await createSupabaseServerClient().rpc(
    "internship_score_historical_preview",
  );
  if (error) return failure(error);
  return { preview: data as unknown as HistoricalScorePreview };
}
export async function processHistoricalScores(form: FormData) {
  await requireScoreCoordination();
  const hash = z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .safeParse(form.get("hash"));
  if (!hash.success) return { error: "Simule a exceção histórica antes de processar." };
  const { data, error } = await createSupabaseServerClient().rpc(
    "internship_score_historical_process",
    { p_hash: hash.data },
  );
  if (error) return failure(error);
  revalidatePath(path);
  return { success: true, summary: data as { inserted?: number; repeated?: boolean } };
}

export async function simulateScoreAutomation() {
  await requireScoreCoordination();
  const { data, error } = await createSupabaseServerClient().rpc(
    "internship_score_automation_preview",
  );
  if (error) return failure(error);
  return { preview: data as unknown as ScoreAutomationPreview };
}
export async function enableScoreAutomation(form: FormData) {
  await requireScoreCoordination();
  const hash = z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .safeParse(form.get("hash"));
  if (!hash.success) return { error: "Simule a homologação interna antes de ativar." };
  const { data, error } = await createSupabaseServerClient().rpc(
    "internship_score_automation_enable",
    { p_hash: hash.data },
  );
  if (error) return failure(error);
  revalidatePath(path);
  return {
    success: true,
    summary: data as { validated: number; converted?: number; repeated: boolean },
  };
}
export async function reviewInternalScore(form: FormData) {
  await requireScoreCoordination();
  const parsed = z
    .object({
      id: uuid,
      expected: z.coerce.number().int().nonnegative(),
      decision: z.enum(["conferida", "pendente", "desfeita", "restaurada"]),
      reason,
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { error: "Escolha a ação e registre o motivo (mínimo 5 caracteres)." };
  const x = parsed.data;
  const { error } = await createSupabaseServerClient().rpc("internship_score_review_internal", {
    p_id: x.id,
    p_expected: x.expected,
    p_decision: x.decision,
    p_reason: x.reason,
  });
  if (error) return failure(error);
  revalidatePath(path);
  return { success: true };
}

const releasePath = "/coordenacao/estagio/pontuacao/publicacao";
const releaseForm = z.object({
  studentIds: z.array(uuid).min(1),
  reason: z.string().trim().min(10).max(2000),
});
/** Publica ou retira a nota do estágio ao aluno, em lotes pequenos para não exceder o tempo do banco. */
async function changeRelease(form: FormData, publish: boolean) {
  await requireScoreCoordination();
  const parsed = releaseForm.safeParse({
    studentIds: [...new Set(form.getAll("studentId").map(String))],
    reason: form.get("reason"),
  });
  if (!parsed.success)
    return { error: "Selecione os cadetes e registre o fundamento (mínimo de 10 caracteres)." };
  if (publish && form.get("confirm") !== "sim")
    return { error: "Confirme que a Coordenação autorizou a publicação." };
  const db = createSupabaseServerClient();
  let done = 0;
  for (let i = 0; i < parsed.data.studentIds.length; i += 5) {
    const ids = parsed.data.studentIds.slice(i, i + 5);
    const { data, error } = publish
      ? await db.rpc("internship_score_release_publish", {
          p_student_ids: ids,
          p_reason: parsed.data.reason,
        })
      : await db.rpc("internship_score_release_withdraw", {
          p_student_ids: ids,
          p_reason: parsed.data.reason,
        });
    if (error) {
      revalidatePath(releasePath);
      return { error: `${failure(error).error} Concluídos antes da falha: ${done}.` };
    }
    done += publish ? (data as { published: number }).published : (data as number);
  }
  revalidatePath(releasePath);
  revalidatePath("/aluno/estagio");
  return { success: true, count: done };
}
export async function publishScoreRelease(form: FormData) {
  return changeRelease(form, true);
}
export async function withdrawScoreRelease(form: FormData) {
  return changeRelease(form, false);
}
