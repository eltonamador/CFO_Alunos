import { describe, expect, it, vi } from "vitest";
import { getActiveImpedimentViews, getDutyAssignmentsForDate } from "./queries";

describe("dados operacionais sem acesso ao cadastro civil", () => {
  it("identifica cadetes da escala e impedimentos pela visão básica", async () => {
    const data: Record<string, unknown[]> = {
      duty_assignments: [{ id: "a", duty_date: "2026-11-21", role_id: "r", student_id: "s", status: "prevista", assignment_source: "manual", manual_reason: null }],
      duty_roles: [{ id: "r", code: "dia", name: "Dia", sort_order: 1 }],
      v_student_class_basic: [{ id: "s", war_name: "ARIADNE", student_number: 14 }],
      duty_impediments: [{ id: "i", student_id: "s", impediment_type: "outro", starts_on: "2026-11-21", ends_on: "2026-11-21", operational_note: "Restrição operacional", active: true }],
    };
    const from = vi.fn((table: string) => {
      const result = { data: data[table] ?? [], error: null };
      const chain: Record<string, unknown> = {};
      for (const method of ["select", "eq", "in", "lte", "gte", "order"]) chain[method] = () => chain;
      chain.then = (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve);
      return chain;
    });
    const db = { from } as never;
    const assignments = await getDutyAssignmentsForDate(db, "2026-11-21");
    const impediments = await getActiveImpedimentViews(db, "2026-11-21");
    expect(assignments[0]?.studentLabel).toBe("ARIADNE - 14");
    expect(impediments[0]?.studentLabel).toBe("ARIADNE - 14");
    expect(from).not.toHaveBeenCalledWith("students");
    expect(from).toHaveBeenCalledWith("v_student_class_basic");
  });
});
