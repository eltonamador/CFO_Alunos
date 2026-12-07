"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { canManageInternship } from "../domain/access";
import { getSession } from "@/modules/identity/presentation/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { stalePlanningMessage } from "../infrastructure/planningState";
import { loadWeeklyContext } from "../infrastructure/weeklyContext";
import type { WeeklyContext } from "../domain/weeklyPlanning";
import { internshipUniforms } from "../domain/uniforms";

import {
  isInPlanningRange,
  planningRangeError,
  restrictPlanningRange,
} from "../domain/planningDateRange";

const dateRangeSchema = z.object({ startsOn: z.string().date(), endsOn: z.string().date() });
const configSchema = z.object({
  programId: z.string().uuid(),
  weekStart: z.string().date(),
  siteIds: z.array(z.string().uuid()).max(10),
  templateCodes: z.array(z.string().min(3).max(30)).max(20),
  lifeguard: z.boolean(),
  dateRange: dateRangeSchema.optional(),
});
export type WeeklyConfig = z.infer<typeof configSchema>;
export async function previewInternshipWeek(
  input: WeeklyConfig,
): Promise<{ context: WeeklyContext; error?: never } | { error: string; context?: never }> {
  const session = await getSession();
  if (!canManageInternship(session))
    return { error: "Acesso restrito à administração do estágio." };
  const parsed = configSchema.safeParse(input);
  if (!parsed.success) return { error: "Revise a semana e os serviços escolhidos." };
  const range = parsed.data.dateRange;
  const rangeError = range && planningRangeError(parsed.data.weekStart, range);
  if (rangeError) return { error: rangeError };
  try {
    const context = await loadWeeklyContext(createSupabaseServerClient(), parsed.data);
    return { context: range ? restrictPlanningRange(context, range) : context };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Não foi possível montar a semana." };
  }
}
const lineSchema = z.object({
  date: z.string().date(),
  templateCode: z.string().min(3).max(30),
  siteId: z.string().uuid(),
  studentId: z.string().uuid(),
  supervisorName: z
    .string()
    .trim()
    .max(120)
    .refine((value) => !value || value.length >= 3)
    .optional()
    .default(""),
  documentReference: z.string().trim().max(200).optional(),
  uniformCode: z
    .enum(internshipUniforms.map((item) => item.code) as ["3A", "2C", "4A", "4D"])
    .optional(),
});
const publicationSchema = z.object({
  programId: z.string().uuid(),
  weekStart: z.string().date(),
  requestId: z.string().uuid(),
  planningFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  lines: z.array(lineSchema).min(1).max(100),
  dateRange: dateRangeSchema.optional(),
});
export type WeeklyPublication = z.infer<typeof publicationSchema>;
export async function publishInternshipWeek(
  input: WeeklyPublication,
): Promise<{ count: number; error?: never; stale?: never } | { error: string; count?: never; stale?: boolean }> {
  const session = await getSession();
  if (!canManageInternship(session))
    return { error: "Acesso restrito à administração do estágio." };
  const parsed = publicationSchema.safeParse(input);
  if (!parsed.success)
    return { error: "Gere uma prévia atualizada e confira os dados antes de publicar.", stale: true };
  const { programId, weekStart, requestId, lines, dateRange, planningFingerprint } = parsed.data;
  const rangeError = dateRange && planningRangeError(weekStart, dateRange);
  if (rangeError) return { error: rangeError };
  if (dateRange && lines.some((line) => !isInPlanningRange(line.date, dateRange)))
    return { error: "Há plantões fora do intervalo escolhido. Gere a prévia novamente." };
  const db = createSupabaseServerClient();
  // The previous individual 28h authorization remains in its original persisted payload.
  // New publications use the shared 24h floor and the database's atomic validation.
  const { data, error } = await db.rpc("internship_publish_week_checked", {
    p_program_id: programId,
    p_week_start: weekStart,
    p_request_id: requestId,
    p_expected_fingerprint: planningFingerprint,
    p_lines: lines,
  });
  if (error?.code === "P0002") return { error: stalePlanningMessage, stale: true };
  if (error)
    return {
      error:
        error.code === "23514"
          ? error.message
          : "Não foi possível publicar a semana. Atualize a prévia e confira os conflitos.",
    };
  revalidatePath("/coordenacao/estagio");
  revalidatePath("/coordenacao/estagio/agenda");
  revalidatePath("/aluno/estagio");
  for (const dashboard of ["/aluno", "/coordenacao", "/instrutor", "/secretaria"])
    revalidatePath(dashboard);
  return { count: data?.length ?? 0 };
}
