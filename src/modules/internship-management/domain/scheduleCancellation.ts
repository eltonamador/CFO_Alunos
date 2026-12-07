import { z } from "zod";
import { addDays, calendarDay } from "./rotation";

export const individualCancellationSchema = z
  .object({
    assignmentId: z.string().uuid(),
    expectedStudentId: z.string().uuid(),
    expectedStartsAt: z.string().datetime({ offset: true }),
    expectedEndsAt: z.string().datetime({ offset: true }),
    reasonKind: z.enum(["forca_maior", "outro"]),
    reason: z.string().trim().min(5).max(1000),
  })
  .refine((v) => Date.parse(v.expectedEndsAt) > Date.parse(v.expectedStartsAt));

export type IndividualCancellation = z.infer<typeof individualCancellationSchema>;

export function individualCancellationWindow(startsAt: string, now: number) {
  const start = Date.parse(startsAt);
  const today = calendarDay(now, "America/Belem");
  const day = calendarDay(start, "America/Belem");
  return { available: start > now || day === today, forceMajeureOnly: start <= now };
}

export const scheduleCancellationPeriodSchema = z
  .object({
    programId: z.string().uuid(),
    start: z.string().date(),
    end: z.string().date(),
    service: z.enum(["gbm", "praia"]),
  })
  .refine(
    (v) =>
      z.string().date().safeParse(v.start).success &&
      z.string().date().safeParse(v.end).success &&
      v.start <= v.end &&
      v.end <= addDays(v.start, 30),
    {
      message: "Selecione um período de até 31 dias, em ordem.",
    },
  );

const expectedShiftSchema = z.object({
  id: z.string().uuid(),
  starts_at: z.string().datetime({ offset: true }),
  ends_at: z.string().datetime({ offset: true }),
});

export const scheduleCancellationBatchSchema = z
  .object({
    programId: z.string().uuid(),
    shiftIds: z.array(z.string().uuid()).min(1).max(500),
    assignmentIds: z.array(z.string().uuid()).min(1).max(1000),
    expectedShifts: z.array(expectedShiftSchema).min(1).max(500),
    reasonKind: z.enum(["forca_maior", "outro"]),
    reason: z.string().trim().min(5).max(1000),
  })
  .refine(
    (v) =>
      new Set(v.shiftIds).size === v.shiftIds.length &&
      new Set(v.assignmentIds).size === v.assignmentIds.length &&
      new Set(v.expectedShifts.map((s) => s.id)).size === v.shiftIds.length &&
      v.expectedShifts.length === v.shiftIds.length &&
      v.expectedShifts.every(
        (s) => v.shiftIds.includes(s.id) && Date.parse(s.ends_at) > Date.parse(s.starts_at),
      ),
    { message: "Confira novamente os plantões selecionados." },
  );

export type CancellationPeriod = z.infer<typeof scheduleCancellationPeriodSchema>;
export type CancellationBatch = z.infer<typeof scheduleCancellationBatchSchema>;
export type CancellationRow = {
  assignmentId: string;
  shiftId: string;
  studentId: string;
  studentNumber: number | null;
  warName: string;
  siteName: string;
  activityName: string;
  startsAt: string;
  endsAt: string;
  plannedMinutes: number;
};
export type CancellationPreview = {
  rows: CancellationRow[];
  shiftIds: string[];
  assignmentIds: string[];
  cadetCount: number;
  expectedShifts: z.infer<typeof expectedShiftSchema>[];
};
export type CancellationScheduleRow = {
  assignment_id: string | null;
  shift_id: string;
  student_id: string | null;
  student_number: number | null;
  war_name: string | null;
  site_name: string;
  activity_code: string;
  activity_name: string;
  starts_at: string;
  ends_at: string;
  planned_minutes: number;
  shift_status: string;
  assignment_status: string | null;
  validation_status: string | null;
  cadet_report_count: number;
};

export function previewScheduleCancellation(
  rows: CancellationScheduleRow[],
  period: CancellationPeriod,
  blockedAssignments: ReadonlySet<string>,
  now: number,
): CancellationPreview {
  const blockedShifts = new Set(
    rows
      .filter(
        (r) =>
          r.assignment_status === "prevista" &&
          (r.validation_status ||
            r.cadet_report_count > 0 ||
            (r.assignment_id && blockedAssignments.has(r.assignment_id))),
      )
      .map((r) => r.shift_id),
  );
  const selected: CancellationRow[] = rows
    .filter((r) => {
      const day = calendarDay(Date.parse(r.starts_at), "America/Belem");
      return (
        r.assignment_id &&
        r.student_id &&
        r.assignment_status === "prevista" &&
        r.shift_status === "publicado" &&
        day >= calendarDay(now, "America/Belem") &&
        day >= period.start &&
        day <= period.end &&
        !blockedShifts.has(r.shift_id) &&
        (period.service === "praia"
          ? r.activity_code === "guarda_vida"
          : ["ar", "usb"].includes(r.activity_code))
      );
    })
    .map((r) => ({
      assignmentId: r.assignment_id!,
      shiftId: r.shift_id,
      studentId: r.student_id!,
      studentNumber: r.student_number,
      warName: r.war_name ?? "Cadete",
      siteName: r.site_name,
      activityName: r.activity_name,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      plannedMinutes: r.planned_minutes,
    }))
    .sort(
      (a, b) =>
        a.startsAt.localeCompare(b.startsAt) ||
        a.siteName.localeCompare(b.siteName) ||
        (a.studentNumber ?? 0) - (b.studentNumber ?? 0),
    );
  const shifts = new Map(
    selected.map((r) => [r.shiftId, { id: r.shiftId, starts_at: r.startsAt, ends_at: r.endsAt }]),
  );
  return {
    rows: selected,
    shiftIds: [...shifts.keys()],
    assignmentIds: selected.map((r) => r.assignmentId),
    cadetCount: new Set(selected.map((r) => r.studentId)).size,
    expectedShifts: [...shifts.values()],
  };
}
