import { z } from "zod";
import { CFSD_T5_CREDIT_MINUTES } from "../domain/cfsdCredit";
import { parseCfsdHomologation } from "./cfsd";

export const cfsdAbmSnapshotSchema = z
  .object({
    assignmentId: z.string().uuid(),
    rosterId: z.string().uuid(),
    studentId: z.string().uuid(),
    classId: z.string().uuid(),
    date: z.string().date(),
    roleId: z.string().uuid(),
    roleCode: z.enum(["aluno_dia", "apoio_1"]),
    status: z.enum(["prevista", "confirmada"]),
    rosterStatus: z.literal("publicada"),
    start: z.string().datetime({ offset: true }),
    end: z.string().datetime({ offset: true }),
  })
  .strict();

export function parseCfsdAbmLink(form: FormData) {
  let snapshot: unknown;
  try {
    snapshot = JSON.parse(String(form.get("sourceSnapshot")));
  } catch {
    return null;
  }
  const parsed = z
    .object({
      activityId: z.string().uuid(),
      requestId: z.string().uuid(),
      sourceId: z.string().uuid(),
      sourceFunction: z.enum(["Cadete de Dia ao 1º Ano", "Apoio ao Dia ao 1º Ano"]),
      reason: z.string().trim().min(10).max(500),
      confirmed: z.literal("on"),
      snapshot: cfsdAbmSnapshotSchema,
    })
    .safeParse({ ...Object.fromEntries(form), snapshot });
  if (!parsed.success || parsed.data.sourceId !== parsed.data.snapshot.assignmentId) return null;
  const x = parsed.data;
  return {
    p_activity_id: x.activityId,
    p_request_id: x.requestId,
    p_duty_assignment_id: x.sourceId,
    p_source_function: x.sourceFunction,
    p_expected_source: x.snapshot,
    p_conciliation_reason: x.reason,
    p_confirmed: true,
  };
}
export function parseCfsdAbmDecision(form: FormData) {
  const parsed = z
    .object({
      linkId: z.string().uuid(),
      status: z.enum(["confirmado", "cancelado"]),
      confirmed: z.literal("on"),
      reason: z.string().trim().min(5).max(500),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return null;
  return {
    p_link_id: parsed.data.linkId,
    p_expected_status: "rascunho",
    p_status: parsed.data.status,
    p_reason: parsed.data.reason,
  };
}
export function parseCfsdAbmHomologation(form: FormData, now = Date.now()) {
  const parsed = parseCfsdHomologation(form, now);
  if (
    !parsed ||
    (parsed.p_decision_reason?.length ?? 0) < 5 ||
    parsed.p_approved_minutes > CFSD_T5_CREDIT_MINUTES ||
    (parsed.p_attendance_status === "integral" &&
      parsed.p_approved_minutes !== CFSD_T5_CREDIT_MINUTES)
  )
    return null;
  const { p_assignment_id, ...data } = parsed;
  return { ...data, p_link_id: p_assignment_id, p_decision_reason: parsed.p_decision_reason! };
}
