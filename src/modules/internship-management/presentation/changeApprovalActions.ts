"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/identity/presentation/session";
import { canManageInternship } from "../domain/access";
import { validateChangeBeforeWrite, reasonWithAnalysis } from "../infrastructure/changeReviewGuard";

const pairSchema = z.object({
  firstAssignmentId: z.string().uuid(),
  secondAssignmentId: z.string().uuid(),
  shiftDate: z.string().date(),
  reason: z.string().trim().min(5).max(500),
}).refine((value) => value.firstAssignmentId !== value.secondAssignmentId);

export async function requestInternshipPairSwapAction(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!canManageInternship(session)) throw new Error("Acesso restrito à administração do estágio.");
  const parsed = pairSchema.safeParse({
    firstAssignmentId: formData.get("firstAssignmentId"),
    secondAssignmentId: formData.get("secondAssignmentId"),
    shiftDate: formData.get("shiftDate"),
    reason: formData.get("reason"),
  });
  if (!parsed.success)
    redirect("/coordenacao/estagio/agenda?resultado=permuta_invalida#permuta");
  const reason = reasonWithAnalysis(parsed.data.reason, formData);
  if (reason.length > 500)
    redirect("/coordenacao/estagio/agenda?resultado=permuta_invalida#permuta");
  const db = createSupabaseServerClient();
  const reviewFailure = await validateChangeBeforeWrite(db, {
    assignmentId: parsed.data.firstAssignmentId, otherAssignmentId: parsed.data.secondAssignmentId,
  }, formData);
  if (reviewFailure) redirect(`/coordenacao/estagio/agenda?resultado=${reviewFailure}#permuta`);
  const { data, error } = await db.rpc("internship_request_pair_swap", {
    p_first_assignment_id: parsed.data.firstAssignmentId,
    p_second_assignment_id: parsed.data.secondAssignmentId,
    p_reason: reason,
  });
  if (error || !data) {
    const result = error?.code === "23505" ? "troca_ja_pendente" : "permuta_falhou";
    redirect(`/coordenacao/estagio/agenda?inicio=${parsed.data.shiftDate}&fim=${parsed.data.shiftDate}&resultado=${result}#permuta`);
  }
  revalidatePath("/coordenacao/estagio/agenda");
  redirect(`/coordenacao/estagio/permuta/${data}`);
}

const decisionSchema = z.object({
  requestId: z.string().uuid(),
  decision: z.enum(["homologar", "recusar"]),
  note: z.string().trim().max(500),
});

export async function decideInternshipChangeAction(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session?.active || session.role !== "coordenacao")
    throw new Error("Somente a Coordenação homologa trocas de plantão.");
  const parsed = decisionSchema.safeParse({
    requestId: formData.get("requestId"),
    decision: formData.get("decision"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success || (parsed.data.decision === "recusar" && parsed.data.note.length < 5))
    redirect("/coordenacao/estagio/agenda?resultado=decisao_invalida#trocas-pendentes");
  const db = createSupabaseServerClient();
  const { data: request } = await db.from("internship_change_requests")
    .select("*")
    .eq("id", parsed.data.requestId)
    .maybeSingle();
  if (parsed.data.decision === "homologar" && request && ["troca", "substituicao", "permuta"].includes(request.change_type)) {
    const failure = request.status !== "pendente" ? "analise_desatualizada" : await validateChangeBeforeWrite(db, {
      assignmentId: request.assignment_id,
      ...(request.change_type === "permuta" ? { otherAssignmentId: request.other_assignment_id ?? undefined }
        : { newStudentId: request.new_student_id ?? undefined }),
      ...(request.change_type === "troca" ? { impedimentUntil: request.impediment_until ?? undefined } : {}),
    }, formData, { requestId: request.id, justification: parsed.data.note });
    if (failure) redirect(request.change_type === "permuta" ? `/coordenacao/estagio/permuta/${parsed.data.requestId}?resultado=${failure}`
      : `/coordenacao/estagio/agenda?resultado=${failure}#trocas-pendentes`);
  }
  if (!request) redirect("/coordenacao/estagio/agenda?resultado=analise_incompleta#trocas-pendentes");
  const { error } = await db.rpc("internship_decide_change", {
    p_request_id: parsed.data.requestId,
    p_approve: parsed.data.decision === "homologar",
    p_note: parsed.data.note || null,
  });
  if (!error) {
    for (const path of [
      "/coordenacao/estagio",
      "/coordenacao/estagio/agenda",
      `/coordenacao/estagio/permuta/${parsed.data.requestId}`,
      "/coordenacao/estagio/relatorios",
      "/aluno/estagio",
      "/aluno",
      "/coordenacao",
      "/instrutor",
      "/secretaria",
    ]) revalidatePath(path);
  }
  const result = error ? "decisao_falhou"
    : parsed.data.decision === "homologar" ? "troca_homologada" : "troca_recusada";
  if (request?.change_type === "permuta") {
    const query = error ? "?resultado=decisao_falhou" : "";
    redirect(`/coordenacao/estagio/permuta/${parsed.data.requestId}${query}`);
  }
  redirect(`/coordenacao/estagio/agenda?resultado=${result}#trocas-pendentes`);
}

const lateHealthSchema = z.object({
  requestId: z.string().uuid(),
  note: z.string().trim().min(20).max(500),
});

export async function decideLateInternshipHealthChangeAction(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session?.active || session.role !== "coordenacao")
    throw new Error("Somente a Coordenação homologa trocas de plantão.");
  const parsed = lateHealthSchema.safeParse({
    requestId: formData.get("requestId"),
    note: formData.get("note"),
  });
  if (!parsed.success)
    redirect("/coordenacao/estagio/agenda?resultado=decisao_invalida#trocas-pendentes");
  const db = createSupabaseServerClient();
  const { data: request } = await db.from("internship_change_requests").select("*").eq("id", parsed.data.requestId).maybeSingle();
  if (!request || request.status !== "pendente") redirect("/coordenacao/estagio/agenda?resultado=analise_desatualizada#trocas-pendentes");
  const reviewFailure = await validateChangeBeforeWrite(db, { assignmentId: request.assignment_id,
    newStudentId: request.new_student_id ?? undefined, impedimentUntil: request.impediment_until ?? undefined },
    formData, { requestId: request.id, allowStartedHealth: true, justification: parsed.data.note });
  if (reviewFailure) redirect(`/coordenacao/estagio/agenda?resultado=${reviewFailure}#trocas-pendentes`);
  const { error } = await db.rpc("internship_decide_late_health_change", {
    p_request_id: parsed.data.requestId,
    p_note: parsed.data.note,
  });
  if (!error) {
    for (const path of [
      "/coordenacao/estagio",
      "/coordenacao/estagio/agenda",
      "/coordenacao/estagio/relatorios",
      "/aluno/estagio",
      "/aluno",
      "/coordenacao",
      "/instrutor",
      "/secretaria",
    ]) revalidatePath(path);
  }
  redirect(`/coordenacao/estagio/agenda?resultado=${error ? "decisao_falhou" : "troca_homologada"}#trocas-pendentes`);
}
