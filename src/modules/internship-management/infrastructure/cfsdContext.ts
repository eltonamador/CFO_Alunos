import { z } from "zod";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

export const cfsdRecordSchema = z.object({
  id: z.string().uuid(),
  validationStatus: z.enum(["pendente", "homologado"]),
  attendance: z.string(),
  actualStartsAt: z.string().nullable(),
  actualEndsAt: z.string().nullable(),
  approvedMinutes: z.number().int().nonnegative().nullable(),
  supervisor: z.string().nullable(),
  reference: z.string().nullable(),
  reason: z.string().nullable(),
});
const participant = z.object({
  id: z.string().uuid(),
  studentId: z.string().uuid(),
  name: z.string(),
  number: z.number().nullable(),
  status: z.string(),
  record: cfsdRecordSchema.nullable(),
});
const activity = z.object({
  id: z.string().uuid(),
  title: z.string(),
  location: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  documentReference: z.string(),
  supervisor: z.string(),
  creditPolicy: z.string().nullable().optional(),
});
const turn = z.object({
  id: z.string().uuid(),
  activityId: z.string().uuid(),
  mission: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  plannedMinutes: z.number().int().positive(),
  curricularMinutes: z.number().int().positive().optional(),
  status: z.string(),
  participants: z.array(participant),
});
const source = z.object({
  id: z.string().uuid(),
  studentId: z.string().uuid(),
  date: z.string().nullable(),
  function: z.string().nullable(),
  start: z.string().nullable(),
  end: z.string().nullable(),
});
const schema = z.object({
  activities: z.array(activity),
  turns: z.array(turn),
  sources: z.array(source),
});
export type CfsdActivity = z.infer<typeof activity>;
export type CfsdTurn = z.infer<typeof turn>;
export type CfsdParticipant = z.infer<typeof participant>;
export type CfsdSource = z.infer<typeof source>;
export type CfsdContext = z.infer<typeof schema>;

export async function loadCfsdContext(
  db: ReturnType<typeof createSupabaseServerClient>,
  programId: string,
) {
  const { data, error } = await db.rpc("internship_cfsd_context", { p_program_id: programId });
  if (error) throw new Error("Não foi possível consultar as atividades de apoio ao CFSD.");
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new Error("A consulta de apoio ao CFSD retornou dados incompletos.");
  return parsed.data;
}
