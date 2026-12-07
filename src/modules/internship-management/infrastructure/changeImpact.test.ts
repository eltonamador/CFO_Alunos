import { describe, expect, it, vi } from "vitest";
import { changeReviewFailure, loadChangeContext, reviewChange } from "./changeImpact";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { incompleteChangeImpact, type ChangeContext } from "../domain/changeImpact";

type DB = ReturnType<typeof createSupabaseServerClient>;
const confirmedId = "bb5c148e-3b5c-4d4a-828d-00c9ffb6afec";
function database(digital: boolean, fail = "") {
  const history = [
    {
      assignment_id: confirmedId,
      student_id: "a",
      shift_id: "one",
      war_name: "ALFA",
      planned_minutes: 720,
      approved_minutes: digital ? 720 : null,
      validation_status: digital ? "homologado" : null,
      assignment_status: "prevista",
      shift_status: "publicado",
      starts_at: "2026-10-06T18:00:00-03:00",
      ends_at: "2026-10-07T06:00:00-03:00",
      activity_code: "ar",
      activity_name: "AR",
      site_name: "1º GBM",
    },
    {
      assignment_id: "zero",
      student_id: "a",
      shift_id: "two",
      war_name: "ALFA",
      planned_minutes: 480,
      approved_minutes: 0,
      validation_status: "homologado",
      assignment_status: "prevista",
      shift_status: "publicado",
      starts_at: "2026-10-18T10:00:00-03:00",
      ends_at: "2026-10-18T18:00:00-03:00",
      activity_code: "guarda_vida",
      activity_name: "Praia",
      site_name: "Fazendinha",
    },
  ];
  const records: Record<string, unknown> = {
    internship_programs: {
      id: "program",
      status: "publicado",
      timezone: "America/Belem",
      ends_on: "2026-12-31",
      abm_buffer_days: 1,
    },
    internship_planning_cadets: [{ id: "a", war_name: "ALFA" }],
    internship_planning_birthdays: [{ student_id: "a", birth_month_day: "01-01" }],
    internship_coordination_schedule: history,
    internship_planning_constraints: [],
    permanence_planning_context: [],
    internship_student_blackouts: [],
    internship_instruction_blocks: [],
    internship_planning_coverage: [{ student_id: "a", activity_code: "ar" }],
    internship_planning_pending_changes: [{ request_id: "request", assignment_id: confirmedId }],
    internship_execution_records: [],
    internship_assignments: history.map((h) => ({
      id: h.assignment_id,
      student_id: h.student_id,
      internship_shifts: { starts_at: h.starts_at, ends_at: h.ends_at, status: h.shift_status },
    })),
  };
  const query = (name: string) => {
    const result = {
      data: records[name],
      error: name === fail ? { message: "source failed" } : null,
    };
    const chain: Record<string, unknown> = {
      then: Promise.resolve(result).then.bind(Promise.resolve(result)),
    };
    for (const method of ["select", "eq", "in", "order", "range", "single"])
      chain[method] = vi.fn(() => chain);
    return chain;
  };
  return { rpc: vi.fn(query), from: vi.fn(query) } as unknown as DB;
}

describe("fontes autenticadas da análise", () => {
  it.each([false, true])(
    "concilia confirmação da Coordenação sem duplicação, digital=%s",
    async (digital) => {
      const db = database(digital);
      const result = await loadChangeContext(db, "program");
      expect(result.slots[0]).toMatchObject({ approvedMinutes: 720, confirmation: !digital });
      expect(result.slots[1]?.approvedMinutes).toBe(0);
      expect(result.services.map((s) => s.id)).toEqual([confirmedId]);
      expect(result.pending).toEqual([{ requestId: "request", assignmentId: confirmedId }]);
      expect(result.coverageNeeds).toEqual([{ studentId: "a", activityCode: "ar" }]);
      expect(vi.mocked(db.rpc).mock.calls.map((c) => c[0])).not.toContain(
        "internship_coordination_workload",
      );
    },
  );
  it("não transforma falha de uma fonte em lista vazia e liberação", async () => {
    await expect(
      loadChangeContext(database(false, "internship_planning_coverage"), "program"),
    ).rejects.toThrow();
  });
});

it("requer conferência atual, impede bloqueios e exige justificativa para alerta", () => {
  const impact = {
    ...incompleteChangeImpact(),
    complete: true,
    issues: [],
    fingerprint: "current",
  };
  expect(changeReviewFailure(impact, "old", "")).toBe("analise_desatualizada");
  expect(changeReviewFailure(impact, "current", "")).toBeNull();
  expect(changeReviewFailure({ ...impact, requiresJustification: true }, "current", "curta")).toBe(
    "analise_justificativa",
  );
  expect(
    changeReviewFailure(
      { ...impact, requiresJustification: true },
      "current",
      "Necessidade operacional conferida.",
    ),
  ).toBeNull();
  expect(
    changeReviewFailure(
      { ...impact, complete: false },
      "current",
      "Motivo operacional suficientemente longo",
    ),
  ).toBe("analise_incompleta");
  expect(
    changeReviewFailure(
      { ...impact, issues: [{ severity: "block", code: "rest", message: "24h" }] },
      "current",
      "Motivo operacional suficientemente longo",
    ),
  ).toBe("analise_bloqueada");
});

it("fingerprint depende do impacto, não do relógio da consulta", () => {
  const ctx: ChangeContext = {
    asOf: "2026-10-20T12:00:00Z",
    programEnd: "2026-12-31",
    abmBufferDays: 1,
    cadets: [],
    slots: [],
    services: [],
    dateDuties: [],
    impediments: [],
    blackouts: [],
    instructions: [],
    coverageNeeds: [],
    pending: [],
  };
  const p = { assignmentId: "missing", newStudentId: "other" };
  expect(reviewChange(ctx, p).fingerprint).toBe(
    reviewChange({ ...ctx, asOf: "2026-10-20T12:10:00Z" }, p).fingerprint,
  );
});
