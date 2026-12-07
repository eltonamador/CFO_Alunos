import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import type { CancellationPeriod, CancellationScheduleRow } from "../domain/scheduleCancellation";
import { loadScheduleCancellation } from "./scheduleCancellation";

const period: CancellationPeriod = {
  programId: "10000000-0000-4000-8000-000000000001",
  start: "2026-10-11",
  end: "2026-10-12",
  service: "gbm",
};
type QueryResult = { data: unknown[] | null; error: { message: string } | null };
type Read = {
  table: string;
  field: string;
  filters: [string, unknown[]][];
  equals: [string, unknown][];
};
const rows = (count: number, offset = 0): CancellationScheduleRow[] =>
  Array.from({ length: count }, (_, i) => ({
    assignment_id: `assignment-${i + offset}`,
    shift_id: `shift-${i + offset}`,
    student_id: `student-${i + offset}`,
    student_number: i + 1,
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
  }));

function client(
  pages: QueryResult[],
  respond: (read: Read) => QueryResult = () => ({ data: [], error: null }),
) {
  const reads: Read[] = [];
  const scheduleQuery = {
    gte: vi.fn(),
    lte: vi.fn(),
    eq: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
  };
  for (const method of [
    scheduleQuery.gte,
    scheduleQuery.lte,
    scheduleQuery.eq,
    scheduleQuery.in,
    scheduleQuery.order,
  ]) {
    method.mockReturnValue(scheduleQuery);
  }
  scheduleQuery.range.mockImplementation(() =>
    Promise.resolve(pages.shift() ?? { data: [], error: null }),
  );
  const from = vi.fn((table: string) => {
    const read: Read = { table, field: "", filters: [], equals: [] };
    reads.push(read);
    const query = {
      select: vi.fn((field: string) => {
        read.field = field;
        return query;
      }),
      in: vi.fn((field: string, values: unknown[]) => {
        read.filters.push([field, values]);
        return query;
      }),
      eq: vi.fn((field: string, value: unknown) => {
        read.equals.push([field, value]);
        return query;
      }),
      then: (resolve: (value: QueryResult) => unknown, reject: (error: unknown) => unknown) =>
        Promise.resolve(respond(read)).then(resolve, reject),
    };
    return query;
  });
  const rpc = vi.fn().mockReturnValue(scheduleQuery);
  return {
    db: { rpc, from } as unknown as SupabaseClient<Database>,
    rpc,
    from,
    reads,
    scheduleQuery,
  };
}

describe("leitura completa para cancelamento de escala", () => {
  it.each([
    ["gbm", ["ar", "usb"]],
    ["praia", ["guarda_vida"]],
  ] as const)(
    "consulta serviço %s no período local e não chama RPC de cancelamento",
    async (service, activities) => {
      const { db, rpc, from, scheduleQuery } = client([{ data: [], error: null }]);
      expect(await loadScheduleCancellation(db, { ...period, service })).toEqual({
        rows: [],
        blocked: new Set(),
      });
      expect(rpc).toHaveBeenCalledWith("internship_coordination_schedule", {
        p_program_id: period.programId,
      });
      expect(scheduleQuery.gte).toHaveBeenCalledWith("starts_at", "2026-10-11T00:00:00-03:00");
      expect(scheduleQuery.lte).toHaveBeenCalledWith("starts_at", "2026-10-12T23:59:59.999-03:00");
      expect(scheduleQuery.eq.mock.calls).toEqual(
        expect.arrayContaining([
          ["shift_status", "publicado"],
          ["assignment_status", "prevista"],
        ]),
      );
      expect(scheduleQuery.in).toHaveBeenCalledWith("activity_code", activities);
      expect(from).not.toHaveBeenCalled();
      expect(rpc.mock.calls.every(([name]) => name === "internship_coordination_schedule")).toBe(
        true,
      );
    },
  );
  it("busca a segunda página e confere todas as participações em lotes de até 100", async () => {
    const data = rows(501);
    const { db, reads, scheduleQuery } = client([
      { data: data.slice(0, 500), error: null },
      { data: data.slice(500), error: null },
    ]);
    const result = await loadScheduleCancellation(db, period);
    expect(result.rows).toEqual(data);
    expect(scheduleQuery.range.mock.calls).toEqual([
      [0, 499],
      [500, 999],
    ]);
    expect(scheduleQuery.order.mock.calls).toEqual([
      ["shift_id"],
      ["assignment_id"],
      ["shift_id"],
      ["assignment_id"],
    ]);
    const executionReads = reads.filter((read) => read.table === "internship_execution_records");
    expect(executionReads).toHaveLength(6);
    expect(executionReads.flatMap((read) => read.filters[0]![1])).toEqual(
      data.map((row) => row.assignment_id),
    );
    expect(executionReads.every((read) => read.filters[0]![1].length <= 100)).toBe(true);
  });
  it("inclui execução, ponto, relato, avaliação respondida, passagem e os dois lados de permuta pendente", async () => {
    const { db, reads } = client([{ data: rows(8), error: null }], (read) => {
      const fields: Record<string, string> = {
        internship_execution_records: "execução",
        internship_attendance_points: "ponto",
        internship_cadet_reports: "relato",
        internship_evaluations: "avaliação",
      };
      if (
        read.table === "internship_change_requests" &&
        !["assignment_id", "other_assignment_id"].includes(read.field)
      ) {
        return {
          data: null,
          error: { message: "Coluna inexistente em internship_change_requests" },
        };
      }
      return {
        data: [{ [read.field]: fields[read.table] ?? `${read.table}-${read.field}` }],
        error: null,
      };
    });
    expect((await loadScheduleCancellation(db, period)).blocked).toEqual(
      new Set([
        "execução",
        "ponto",
        "relato",
        "avaliação",
        "internship_handovers-outgoing_assignment_id",
        "internship_handovers-incoming_assignment_id",
        "internship_change_requests-assignment_id",
        "internship_change_requests-other_assignment_id",
      ]),
    );
    expect(reads.find((read) => read.table === "internship_evaluations")?.filters).toContainEqual([
      "status",
      ["respondida", "liberada", "devolvida"],
    ]);
    expect(
      reads
        .filter((read) => read.table === "internship_change_requests")
        .map((read) => read.equals),
    ).toEqual([[["status", "pendente"]], [["status", "pendente"]]]);
  });
  it.each([0, 1])("interrompe sem prévia parcial quando a página %s falha", async (page) => {
    const pages: QueryResult[] = page === 1 ? [{ data: rows(500), error: null }] : [];
    pages.push({ data: null, error: { message: "Falha de leitura" } });
    const { db, from } = client(pages);
    await expect(loadScheduleCancellation(db, period)).rejects.toThrow(
      "Não foi possível consultar as escalas.",
    );
    expect(from).not.toHaveBeenCalled();
  });
  it.each([
    "internship_execution_records",
    "internship_attendance_points",
    "internship_cadet_reports",
    "internship_evaluations",
    "internship_handovers",
    "internship_change_requests",
  ])("não trata erro na leitura de %s como ausência de impedimento", async (table) => {
    const { db } = client([{ data: rows(1), error: null }], (read) =>
      read.table === table
        ? { data: null, error: { message: "Sem acesso ou conexão" } }
        : { data: [], error: null },
    );
    await expect(loadScheduleCancellation(db, period)).rejects.toThrow(
      "Não foi possível conferir os registros dos plantões.",
    );
  });
  it("recusa mais de mil participações em vez de apresentar lote truncado", async () => {
    const { db, from } = client([
      { data: rows(500), error: null },
      { data: rows(500, 500), error: null },
      { data: rows(1, 1000), error: null },
    ]);
    await expect(loadScheduleCancellation(db, period)).rejects.toThrow(
      "Selecione um período menor",
    );
    expect(from).not.toHaveBeenCalled();
  });
});
