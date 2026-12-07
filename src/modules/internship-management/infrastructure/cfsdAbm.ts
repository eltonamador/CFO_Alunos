import { z } from "zod";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { cfsdAbmSnapshotSchema } from "../application/cfsdAbm";
import { cfsdRecordSchema } from "./cfsdContext";

const source = z.object({
  id: z.string().uuid(),
  studentId: z.string().uuid(),
  name: z.string(),
  number: z.number().nullable(),
  role: z.string(),
  roleCode: z.enum(["aluno_dia", "apoio_1"]),
  start: z.string(),
  end: z.string(),
  snapshot: cfsdAbmSnapshotSchema,
});
const link = z.object({
  id: z.string().uuid(),
  activityId: z.string().uuid(),
  dutyAssignmentId: z.string().uuid(),
  studentId: z.string().uuid(),
  name: z.string(),
  number: z.number().nullable(),
  startsAt: z.string(),
  endsAt: z.string(),
  creditMinutes: z.literal(720),
  sourceFunction: z.string(),
  registeredRole: z.string(),
  reason: z.string(),
  status: z.enum(["rascunho", "confirmado", "cancelado"]),
  sourceMatches: z.boolean(),
  record: cfsdRecordSchema.nullable(),
});
const context = z.object({ sources: z.array(source), links: z.array(link) });
export type CfsdAbmSource = z.infer<typeof source>;
export type CfsdAbmLink = z.infer<typeof link>;
export type CfsdAbmContext = z.infer<typeof context>;
export async function loadCfsdAbmContext(
  db: ReturnType<typeof createSupabaseServerClient>,
  programId: string,
) {
  const result = await db.rpc("internship_cfsd_abm_context", { p_program_id: programId });
  if (result.error)
    throw new Error("Não foi possível conferir as conciliações ABM do apoio ao CFSD.");
  const parsed = context.safeParse(result.data);
  if (!parsed.success) throw new Error("A consulta de conciliação ABM retornou dados incompletos.");
  return parsed.data;
}
const workload = z.object({
  student_id: z.string().uuid(),
  planned_minutes: z.number().int().nonnegative(),
  performed_minutes: z.number().int().nonnegative(),
  approved_minutes: z.number().int().nonnegative(),
  reserved_minutes: z.number().int().nonnegative(),
  assigned_count: z.number().int().nonnegative(),
  awaiting_count: z.number().int().nonnegative(),
});
export async function loadCfsdAbmWorkload(
  db: ReturnType<typeof createSupabaseServerClient>,
  programId: string,
) {
  const result = await db.rpc("internship_cfsd_abm_workload", { p_program_id: programId });
  if (result.error)
    throw new Error("Não foi possível conferir os créditos de Liderança vinculados ao ABM.");
  const parsed = workload.array().safeParse(result.data);
  if (!parsed.success) throw new Error("A carga curricular ABM retornou dados incompletos.");
  return parsed.data;
}
