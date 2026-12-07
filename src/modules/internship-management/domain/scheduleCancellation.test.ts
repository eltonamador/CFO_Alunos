import { describe, expect, it } from "vitest";
import {
  previewScheduleCancellation,
  scheduleCancellationBatchSchema,
  scheduleCancellationPeriodSchema,
  type CancellationPeriod,
  type CancellationScheduleRow,
} from "./scheduleCancellation";

const programId = "10000000-0000-4000-8000-000000000001";
const shiftId = "20000000-0000-4000-8000-000000000001";
const assignmentId = "30000000-0000-4000-8000-000000000001";
const period: CancellationPeriod = {
  programId,
  start: "2026-10-11",
  end: "2026-10-12",
  service: "gbm",
};
const now = Date.parse("2026-10-10T15:00:00-03:00");
const row = (
  id: string,
  changes: Partial<CancellationScheduleRow> = {},
): CancellationScheduleRow => ({
  assignment_id: id,
  shift_id: `shift-${id}`,
  student_id: `student-${id}`,
  student_number: 1,
  war_name: "CADETE",
  site_name: "1º GBM",
  activity_code: "usb",
  activity_name: "USB",
  starts_at: "2026-10-11T18:00:00-03:00",
  ends_at: "2026-10-12T06:00:00-03:00",
  planned_minutes: 720,
  shift_status: "publicado",
  assignment_status: "prevista",
  validation_status: null,
  cadet_report_count: 0,
  ...changes,
});
const batch = {
  programId,
  shiftIds: [shiftId],
  assignmentIds: [assignmentId],
  expectedShifts: [
    { id: shiftId, starts_at: "2026-10-11T18:00:00-03:00", ends_at: "2026-10-12T06:00:00-03:00" },
  ],
  reasonKind: "forca_maior" as const,
  reason: "Cancelamento determinado pela administração",
};

describe("validação de cancelamento de escala", () => {
  it("aceita de um a 31 dias inclusivos, também atravessando o ano", () => {
    expect(
      scheduleCancellationPeriodSchema.safeParse({ ...period, end: period.start }).success,
    ).toBe(true);
    expect(
      scheduleCancellationPeriodSchema.safeParse({
        ...period,
        start: "2026-12-20",
        end: "2027-01-19",
      }).success,
    ).toBe(true);
  });
  it.each([
    { start: "inválida", end: "inválida" },
    { start: "2026-02-30", end: "2026-03-01" },
    { start: "2026-10-12", end: "2026-10-11" },
    { start: "2026-10-01", end: "2026-11-01" },
    { service: "evento" },
    { programId: "programa-inválido" },
  ])("rejeita período inválido sem lançar exceção (%j)", (change) => {
    expect(scheduleCancellationPeriodSchema.safeParse({ ...period, ...change }).success).toBe(
      false,
    );
  });
  it("mantém IDs e horários conferidos e normaliza o motivo", () => {
    expect(
      scheduleCancellationBatchSchema.parse({ ...batch, reason: `  ${batch.reason}  ` }),
    ).toEqual(batch);
  });
  it.each([
    { shiftIds: [] },
    { assignmentIds: [] },
    { expectedShifts: [] },
    { shiftIds: [shiftId, shiftId] },
    { assignmentIds: [assignmentId, assignmentId] },
    { expectedShifts: [batch.expectedShifts[0], batch.expectedShifts[0]] },
    { expectedShifts: [{ ...batch.expectedShifts[0], id: assignmentId }] },
    { expectedShifts: [{ ...batch.expectedShifts[0], starts_at: "2026-10-12T06:00:00-03:00" }] },
    { expectedShifts: [{ ...batch.expectedShifts[0], ends_at: "inválido" }] },
    { reason: "    " },
    { reason: "a".repeat(1001) },
  ])("rejeita lote incompleto, repetido ou inconsistente (%j)", (change) => {
    expect(scheduleCancellationBatchSchema.safeParse({ ...batch, ...change }).success).toBe(false);
  });
});

describe("prévia de cancelamento de escala", () => {
  it("seleciona apenas participações futuras publicadas do serviço e período escolhidos", () => {
    const rows = [
      row("gbm"),
      row("ar", { activity_code: "ar" }),
      row("praia", { activity_code: "guarda_vida" }),
      row("evento", { activity_code: "evento" }),
      row("rascunho", { shift_status: "rascunho" }),
      row("cancelada", { assignment_status: "cancelada" }),
      row("substituida", { assignment_status: "substituida" }),
      row("sem-aluno", { student_id: null }),
      row("sem-participacao", { assignment_id: null }),
      row("iniciado", { starts_at: new Date(now).toISOString() }),
      row("anterior", { starts_at: "2026-10-10T18:00:00-03:00" }),
      row("posterior", { starts_at: "2026-10-13T10:00:00-03:00" }),
    ];
    expect(previewScheduleCancellation(rows, period, new Set(), now).assignmentIds).toEqual([
      "gbm",
      "ar",
    ]);
    expect(
      previewScheduleCancellation(rows, { ...period, service: "praia" }, new Set(), now)
        .assignmentIds,
    ).toEqual(["praia"]);
  });
  it.each([
    { validation_status: "pendente" },
    { validation_status: "homologado" },
    { cadet_report_count: 1 },
    {},
  ])("retira o plantão inteiro se uma participação estiver protegida (%j)", (protection) => {
    const rows = [
      row("livre", { shift_id: "compartilhado" }),
      row("protegida", { shift_id: "compartilhado", ...protection }),
      row("outro"),
    ];
    const blocked = Object.keys(protection).length ? new Set<string>() : new Set(["protegida"]);
    expect(previewScheduleCancellation(rows, period, blocked, now).assignmentIds).toEqual([
      "outro",
    ]);
  });
  it("conta cadetes e plantões únicos, preservando todos os participantes e horários para conferência", () => {
    const rows = [
      row("b", { shift_id: "mesmo", student_number: 2 }),
      row("a", { shift_id: "mesmo", student_number: 1 }),
      row("c", {
        student_id: "student-a",
        starts_at: "2026-10-12T18:00:00-03:00",
        ends_at: "2026-10-13T06:00:00-03:00",
      }),
    ];
    const result = previewScheduleCancellation(rows, period, new Set(), now);
    expect(result.assignmentIds).toEqual(["a", "b", "c"]);
    expect(result.shiftIds).toEqual(["mesmo", "shift-c"]);
    expect(result.cadetCount).toBe(2);
    expect(result.expectedShifts).toEqual([
      { id: "mesmo", starts_at: rows[0]!.starts_at, ends_at: rows[0]!.ends_at },
      { id: "shift-c", starts_at: rows[2]!.starts_at, ends_at: rows[2]!.ends_at },
    ]);
    expect(result.rows[2]).toMatchObject({
      plannedMinutes: 720,
      endsAt: "2026-10-13T06:00:00-03:00",
    });
  });
  it("usa a data de início em Belém, inclusive quando o horário chega em UTC", () => {
    const result = previewScheduleCancellation(
      [
        row("fim-dia", { starts_at: "2026-10-12T02:59:00Z", ends_at: "2026-10-12T14:59:00Z" }),
        row("dia-seguinte", { starts_at: "2026-10-12T03:00:00Z" }),
      ],
      { ...period, end: period.start },
      new Set(),
      now,
    );
    expect(result.assignmentIds).toEqual(["fim-dia"]);
  });
});
