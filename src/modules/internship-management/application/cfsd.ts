import { z } from "zod";
import { cfsdInstant } from "../domain/cfsd";
import { minutesBetween } from "../domain/workload";
import { parseHomologation } from "./homologation";

const uuid = z.string().uuid();
const localInstant = z
  .string()
  .transform(cfsdInstant)
  .refine((value) => value !== null);
const activitySchema = z.object({
  programId: uuid,
  requestId: uuid,
  title: z.string().trim().min(3).max(160),
  location: z.string().trim().min(3).max(160),
  startsOn: z.string().date(),
  endsOn: z.string().date(),
  documentReference: z.string().trim().min(5).max(200),
  supervisor: z.string().trim().min(3).max(120),
});

export function parseCfsdActivity(form: FormData) {
  const parsed = activitySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success || parsed.data.endsOn < parsed.data.startsOn) return null;
  const x = parsed.data;
  return {
    p_program_id: x.programId,
    p_request_id: x.requestId,
    p_title: x.title,
    p_location: x.location,
    p_starts_on: x.startsOn,
    p_ends_on: x.endsOn,
    p_document_reference: x.documentReference,
    p_supervisor: x.supervisor,
  };
}

const turnSchema = z.object({
  activityId: uuid,
  requestId: uuid,
  startsAt: localInstant,
  endsAt: localInstant,
  mission: z.string().trim().min(3).max(500),
  studentIds: z.array(uuid).min(1).max(30),
});
export function parseCfsdTurn(form: FormData) {
  const parsed = turnSchema.safeParse({
    ...Object.fromEntries(form),
    studentIds: form.getAll("studentIds"),
  });
  if (!parsed.success) return null;
  const x = parsed.data;
  if (!x.startsAt || !x.endsAt || new Set(x.studentIds).size !== x.studentIds.length) return null;
  try {
    if (minutesBetween(x.startsAt, x.endsAt) > 4320) return null;
  } catch {
    return null;
  }
  const sources: { studentId: string; assignmentId: string; confirmed: boolean }[] = [];
  for (const studentId of x.studentIds) {
    const source = form.get(`source:${studentId}`);
    if (!source) continue;
    const checked = uuid.safeParse(source);
    if (!checked.success || form.get(`sourceConfirmed:${studentId}`) !== "on") return null;
    sources.push({ studentId, assignmentId: checked.data, confirmed: true });
  }
  return {
    p_activity_id: x.activityId,
    p_request_id: x.requestId,
    p_starts_at: x.startsAt,
    p_ends_at: x.endsAt,
    p_mission: x.mission,
    p_student_ids: x.studentIds,
    p_source_links: sources,
  };
}

export function parseCfsdDecision(form: FormData) {
  const parsed = z
    .object({
      turnId: uuid,
      status: z.enum(["publicado", "cancelado"]),
      confirmed: z.literal("on"),
      reason: z.string().trim().min(5).max(500),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return null;
  return {
    p_turn_id: parsed.data.turnId,
    p_expected_status: "rascunho",
    p_status: parsed.data.status,
    p_reason: parsed.data.reason,
  };
}

export function parseCfsdHomologation(form: FormData, now = Date.now()) {
  for (const key of ["actualStartsAt", "actualEndsAt"]) {
    const value = form.get(key);
    if (value && (typeof value !== "string" || !cfsdInstant(value))) return null;
  }
  const parsed = parseHomologation(form, now);
  if ("error" in parsed) return null;
  const expected = form.get("expectedRecordId") || null;
  if (expected !== null && !uuid.safeParse(expected).success) return null;
  const x = parsed.data;
  if (x.p_paper_reference.length < 5) return null;
  if (["falta", "dispensa"].includes(x.p_attendance_status)) {
    if (x.p_approved_minutes !== 0 || x.p_actual_starts_at || x.p_actual_ends_at) return null;
  } else {
    if (!x.p_actual_starts_at || !x.p_actual_ends_at) return null;
    if (x.p_approved_minutes > minutesBetween(x.p_actual_starts_at, x.p_actual_ends_at))
      return null;
  }
  if (expected && (x.p_decision_reason?.length ?? 0) < 5) return null;
  return {
    p_assignment_id: x.p_assignment_id,
    p_expected_record_id: expected as string | null,
    p_attendance_status: x.p_attendance_status,
    p_actual_starts_at: x.p_actual_starts_at,
    p_actual_ends_at: x.p_actual_ends_at,
    p_approved_minutes: x.p_approved_minutes,
    p_supervisor_name: x.p_supervisor_name,
    p_paper_reference: x.p_paper_reference,
    p_decision_reason: x.p_decision_reason,
  };
}
