"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/identity/presentation/session";

export type ReadinessActionResult = { ok: true; at?: string | null } | { ok: false; error: string };

const uuid = z.string().uuid();

async function requireCoordination(): Promise<string | null> {
  const session = await getSession();
  if (!session || !session.active || session.role !== "coordenacao") return "Apenas a Coordenação.";
  return null;
}

export async function acknowledgeReadinessAction(): Promise<ReadinessActionResult> {
  const session = await getSession();
  if (!session || session.role !== "aluno") return { ok: false, error: "Apenas cadetes confirmam ciência." };
  const { data, error } = await createSupabaseServerClient().rpc("readiness_acknowledge");
  if (error) return { ok: false, error: "Não foi possível confirmar. Tente novamente." };
  revalidatePath("/aluno/prontidao");
  return { ok: true, at: data as string };
}

export async function setReadinessActiveAction(planId: string, active: boolean): Promise<ReadinessActionResult> {
  const denied = await requireCoordination();
  if (denied) return { ok: false, error: denied };
  if (!uuid.safeParse(planId).success) return { ok: false, error: "Plano inválido." };
  const { error } = await createSupabaseServerClient().rpc("readiness_set_active", {
    p_plan_id: planId,
    p_active: active,
  });
  if (error) return { ok: false, error: "Não foi possível alterar o plano." };
  revalidatePath("/coordenacao/prontidao");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setReadinessPresenceAction(
  planId: string,
  studentId: string,
  present: boolean,
): Promise<ReadinessActionResult> {
  const denied = await requireCoordination();
  if (denied) return { ok: false, error: denied };
  if (!uuid.safeParse(planId).success || !uuid.safeParse(studentId).success) {
    return { ok: false, error: "Dados inválidos." };
  }
  const { data, error } = await createSupabaseServerClient().rpc("readiness_set_presence", {
    p_plan_id: planId,
    p_student_id: studentId,
    p_present: present,
  });
  if (error) return { ok: false, error: "Não foi possível registrar a apresentação." };
  revalidatePath("/coordenacao/prontidao");
  return { ok: true, at: (data as string | null) ?? null };
}
