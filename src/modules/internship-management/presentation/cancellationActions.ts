"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/identity/presentation/session";
import { canManageInternship } from "../domain/access";
import {
  previewScheduleCancellation,
  scheduleCancellationPeriodSchema,
  scheduleCancellationBatchSchema,
  type CancellationPeriod,
  type CancellationBatch,
  type CancellationPreview,
  individualCancellationSchema,
  type IndividualCancellation,
} from "../domain/scheduleCancellation";
import { loadScheduleCancellation } from "../infrastructure/scheduleCancellation";

export async function requestIndividualInternshipCancellation(
  input: IndividualCancellation,
): Promise<{ error?: string; requestId?: string }> {
  if (!canManageInternship(await getSession()))
    return { error: "Acesso restrito à administração do estágio." };
  const parsed = individualCancellationSchema.safeParse(input);
  if (!parsed.success)
    return {
      error: "Confira a participação, a categoria e a justificativa de 5 a 1.000 caracteres.",
    };
  const value = parsed.data;
  const { data, error } = await createSupabaseServerClient().rpc(
    "internship_request_individual_cancellation",
    {
      p_assignment_id: value.assignmentId,
      p_expected_student_id: value.expectedStudentId,
      p_expected_starts_at: value.expectedStartsAt,
      p_expected_ends_at: value.expectedEndsAt,
      p_reason_kind: value.reasonKind,
      p_reason: value.reason,
    },
  );
  if (error)
    return {
      error: ["23514", "23505", "40001", "42501"].includes(error.code)
        ? error.message
        : "Não foi possível solicitar. Atualize a página e confira a participação.",
    };
  revalidatePath("/coordenacao/estagio");
  revalidatePath("/coordenacao/estagio/agenda");
  return { requestId: data };
}

export async function dispenseInternshipAssignment(
  assignmentId: string,
): Promise<{ error?: string; success?: true }> {
  const session = await getSession();
  if (!session?.active || session.role !== "coordenacao")
    return { error: "Somente a Coordenação pode registrar esta dispensa." };
  const parsed = z.string().uuid().safeParse(assignmentId);
  if (!parsed.success) return { error: "Participação inválida." };
  const { error } = await createSupabaseServerClient().rpc("internship_dispense_assignment", {
    p_assignment_id: parsed.data,
  });
  if (error)
    return {
      error: ["23514", "42501"].includes(error.code)
        ? error.message
        : "Não foi possível registrar a dispensa. Atualize a página e confira a participação.",
    };
  for (const path of [
    "/coordenacao/estagio",
    `/coordenacao/estagio/avaliacao/${parsed.data}`,
    "/coordenacao/estagio/pendencias",
    "/coordenacao/estagio/relatorios",
    "/aluno/estagio",
    "/aluno",
  ])
    revalidatePath(path);
  return { success: true };
}

export async function previewInternshipCancellation(
  input: CancellationPeriod,
): Promise<{ error?: string; preview?: CancellationPreview }> {
  if (!canManageInternship(await getSession()))
    return { error: "Acesso restrito à administração do estágio." };
  const parsed = scheduleCancellationPeriodSchema.safeParse(input);
  if (!parsed.success)
    return { error: "Selecione o serviço e datas válidas, em um período de até 31 dias." };
  try {
    const { rows, blocked } = await loadScheduleCancellation(
      createSupabaseServerClient(),
      parsed.data,
    );
    return { preview: previewScheduleCancellation(rows, parsed.data, blocked, Date.now()) };
  } catch {
    return {
      error: "Não foi possível conferir as escalas. Tente novamente ou selecione um período menor.",
    };
  }
}

export async function requestInternshipCancellation(
  input: CancellationBatch,
): Promise<{ error?: string; requestId?: string }> {
  if (!canManageInternship(await getSession()))
    return { error: "Acesso restrito à administração do estágio." };
  const parsed = scheduleCancellationBatchSchema.safeParse(input);
  if (!parsed.success)
    return { error: "Confira os plantões e informe um motivo de 5 a 1.000 caracteres." };
  const value = parsed.data;
  const { data, error } = await createSupabaseServerClient().rpc(
    "internship_request_cancellation_batch",
    {
      p_program_id: value.programId,
      p_shift_ids: value.shiftIds,
      p_assignment_ids: value.assignmentIds,
      p_expected_shifts: value.expectedShifts,
      p_reason_kind: value.reasonKind,
      p_reason: value.reason,
    },
  );
  if (error)
    return {
      error: ["23514", "40001", "42501"].includes(error.code)
        ? error.message
        : "Não foi possível solicitar o cancelamento. Confira novamente a escala.",
    };
  for (const path of [
    "/coordenacao/estagio",
    "/coordenacao/estagio/agenda",
    "/coordenacao/estagio/semana",
    "/coordenacao/estagio/pendencias",
    "/coordenacao/estagio/relatorios",
    "/aluno/estagio",
    "/aluno",
    "/coordenacao",
    "/instrutor",
    "/secretaria",
  ])
    revalidatePath(path);
  return { requestId: data };
}

export async function decideInternshipCancellationAction(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session?.active || session.role !== "coordenacao")
    throw new Error("Somente a Coordenação homologa cancelamentos.");
  const requestId = String(formData.get("requestId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (
    !z.string().uuid().safeParse(requestId).success ||
    !["homologar", "recusar"].includes(decision) ||
    (decision === "recusar" && (note.length < 5 || note.length > 500))
  )
    return;
  const { error } = await createSupabaseServerClient().rpc("internship_decide_cancellation", {
    p_request_id: requestId,
    p_approve: decision === "homologar",
    p_note: note || null,
  });
  if (!error) {
    for (const path of [
      "/coordenacao/estagio",
      "/coordenacao/estagio/agenda",
      "/coordenacao/estagio/semana",
      "/coordenacao/estagio/pendencias",
      "/coordenacao/estagio/relatorios",
      "/aluno/estagio",
      "/aluno",
      "/coordenacao",
      "/instrutor",
      "/secretaria",
    ])
      revalidatePath(path);
  }
}
