import { z } from "zod";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { BeachCreditRule } from "../domain/planningCredit";

export const stalePlanningMessage = "A carga ou os compromissos mudaram desde esta prévia. Gere novamente e confira a distribuição antes de publicar.";
const schema = z.object({
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  asOf: z.string().datetime({ offset: true }),
  beachRule: z.object({ effectiveOn: z.string().date(), mobilizationMinutes: z.literal(30), demobilizationMinutes: z.literal(30) }).nullable(),
  modalityLimits: z.array(z.object({
    studentId: z.string().uuid(), startsOn: z.string().date(), endsOn: z.string().date().nullable(),
    blockedActivityCodes: z.array(z.string()), blockedSiteTypes: z.array(z.string()), priorityActivityCodes: z.array(z.string()),
  })),
});
export type PlanningState = z.infer<typeof schema> & { beachRule: BeachCreditRule | null };
export async function loadPlanningState(db: ReturnType<typeof createSupabaseServerClient>, programId: string): Promise<PlanningState> {
  const result = await db.rpc("internship_planning_state", { p_program_id: programId });
  if (result.error) throw new Error("Não foi possível conferir a atualização do planejamento. Recarregue a página.");
  return schema.parse(result.data);
}
export async function ensurePlanningState(db: ReturnType<typeof createSupabaseServerClient>, programId: string, expected: string) {
  if ((await loadPlanningState(db, programId)).fingerprint !== expected) throw new Error(stalePlanningMessage);
}
