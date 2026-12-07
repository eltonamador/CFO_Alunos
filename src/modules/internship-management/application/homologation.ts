import { z } from "zod";
import { validateApproval } from "../domain/workload";

const schema = z.object({
  assignmentId: z.string().uuid(),
  attendanceStatus: z.enum(["integral", "parcial", "falta", "dispensa"]),
  actualStartsAt: z.string().optional(),
  actualEndsAt: z.string().optional(),
  approvedHours: z.coerce.number().int().min(0),
  approvedExtraMinutes: z.coerce.number().int().min(0).max(59),
  supervisorName: z.string().trim().min(3).max(120),
  paperReference: z.string().trim().min(3).max(200),
  occurrenceReason: z.string().trim().max(500).optional(),
  decisionReason: z.string().trim().max(500).optional(),
});

export function parseHomologation(form: FormData, now = Date.now()) {
  const parsed = schema.safeParse(
    Object.fromEntries(Object.keys(schema.shape).map((key) => [key, form.get(key) || undefined])),
  );
  if (!parsed.success) return { error: "invalid" } as const;
  const input = parsed.data;
  const starts = input.actualStartsAt ? new Date(`${input.actualStartsAt}:00-03:00`) : null;
  const ends = input.actualEndsAt ? new Date(`${input.actualEndsAt}:00-03:00`) : null;
  if (
    (starts && !Number.isFinite(starts.getTime())) ||
    (ends && !Number.isFinite(ends.getTime())) ||
    (starts === null) !== (ends === null)
  )
    return { error: "invalid" } as const;
  if (ends && ends.getTime() > now) return { error: "future" } as const;
  const minutes = input.approvedHours * 60 + input.approvedExtraMinutes;
  if (!Number.isSafeInteger(minutes) || minutes > 2147483647) return { error: "invalid" } as const;
  if (starts && ends) {
    try {
      validateApproval({
        actualStartsAt: starts.toISOString(),
        actualEndsAt: ends.toISOString(),
        approvedMinutes: minutes,
        supervisorName: input.supervisorName,
        paperReference: input.paperReference,
        decisionReason: input.decisionReason,
      });
    } catch {
      return { error: "invalid" } as const;
    }
  } else if (
    !["falta", "dispensa"].includes(input.attendanceStatus) ||
    (minutes > 0 && (input.decisionReason?.length ?? 0) < 5)
  )
    return { error: "invalid" } as const;
  return {
    data: {
      p_assignment_id: input.assignmentId,
      p_attendance_status: input.attendanceStatus,
      p_actual_starts_at: starts?.toISOString() ?? null,
      p_actual_ends_at: ends?.toISOString() ?? null,
      p_approved_minutes: minutes,
      p_supervisor_name: input.supervisorName,
      p_paper_reference: input.paperReference,
      p_occurrence_reason: input.occurrenceReason ?? null,
      p_occurrence_justified: form.get("occurrenceJustified") === "on" ? true : null,
      p_decision_reason: input.decisionReason ?? null,
    },
  } as const;
}
