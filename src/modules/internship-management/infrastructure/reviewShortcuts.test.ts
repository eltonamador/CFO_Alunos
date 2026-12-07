import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { loadReviewShortcuts } from "./reviewShortcuts";

function evaluation(
  assignmentId: string,
  status: string,
  version = 1,
  endsAt = "2026-09-20T23:00:00Z",
) {
  return {
    assignment_id: assignmentId,
    student_id: "cadete",
    status,
    version,
    assignment: {
      status: "prevista",
      shift: { program_id: "programa", status: "publicado", ends_at: endsAt },
      records: [] as { id: string; revision_of_id: string | null; validation_status: string; validated_at: string | null; attendance_status?: string; approved_minutes?: number | null }[],
    },
  };
}
function client(
  rows: ReturnType<typeof evaluation>[],
  assignmentRows = [...new Map(rows.map((row) => [row.assignment_id, {
    id: row.assignment_id,
    student_id: row.student_id,
    shift: row.assignment.shift,
    records: row.assignment.records,
    reports: [] as { report_type: string; reported_at: string }[],
  }])).values()],
) {
  function queryFor(data: unknown[]) {
    const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn() };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.order.mockReturnValue(query);
    query.range.mockResolvedValue({ data, error: null });
    return query;
  }
  const query = queryFor(rows);
  const assignmentsQuery = queryFor(assignmentRows);
  return {
    db: {
      from: vi.fn((table: string) =>
        table === "internship_assignments" ? assignmentsQuery : query,
      ),
    } as unknown as SupabaseClient<Database>,
    query,
    assignmentsQuery,
  };
}
const now = Date.parse("2026-10-05T12:00:00Z");
describe("atalhos de conferência por cadete", () => {
  it("prioriza resposta recebida mais antiga e filtra somente participações vigentes do programa", async () => {
    const { db, query } = client([
      evaluation("horas", "liberada"),
      evaluation("recente", "respondida"),
      evaluation("antiga", "respondida", 1, "2026-09-10T23:00:00Z"),
    ]);
    expect((await loadReviewShortcuts(db, "programa", now)).cadete?.href).toBe(
      "/coordenacao/estagio/avaliacao/antiga#avaliacao-recebida",
    );
    expect(query.eq).toHaveBeenCalledWith("assignment.status", "prevista");
    expect(query.eq).toHaveBeenCalledWith("assignment.shift.status", "publicado");
    expect(query.eq).toHaveBeenCalledWith("assignment.shift.program_id", "programa");
  });
  it("não sugere a resposta substituída e abre somente as horas", async () => {
    const { db } = client([
      evaluation("plantao", "respondida"),
      evaluation("plantao", "aguardando", 2),
    ]);
    expect((await loadReviewShortcuts(db, "programa", now)).cadete).toEqual({
      href: "/coordenacao/estagio/avaliacao/plantao#homologacao",
      label: "Conferir ficha e horas",
    });
  });
  it("leva avaliação liberada diretamente às horas quando o serviço encerrou", async () => {
    const { db } = client([evaluation("plantao", "liberada")]);
    expect((await loadReviewShortcuts(db, "programa", now)).cadete).toEqual({
      href: "/coordenacao/estagio/avaliacao/plantao#homologacao",
      label: "Conferir ficha e horas",
    });
  });
  it("abre as horas diretamente quando o convite ainda aguarda o oficial", async () => {
    const { db } = client([evaluation("plantao", "aguardando")]);
    expect((await loadReviewShortcuts(db, "programa", now)).cadete).toEqual({
      href: "/coordenacao/estagio/avaliacao/plantao#homologacao",
      label: "Conferir ficha e horas",
    });
  });
  it("abre as horas mesmo quando ainda não existe avaliação digital", async () => {
    const { db } = client([], [{
      id: "plantao",
      student_id: "cadete",
      shift: { program_id: "programa", status: "publicado", ends_at: "2026-09-20T23:00:00Z" },
      records: [],
      reports: [],
    }]);
    expect((await loadReviewShortcuts(db, "programa", now)).cadete?.href).toBe(
      "/coordenacao/estagio/avaliacao/plantao#homologacao",
    );
  });
  it("ignora horas já homologadas pela versão vigente e serviços futuros", async () => {
    const approved = evaluation("concluido", "liberada");
    approved.assignment.records = [
      { id: "pendente", revision_of_id: null, validation_status: "pendente", validated_at: null },
      { id: "aprovada", revision_of_id: "pendente", validation_status: "homologado", validated_at: "2026-09-21T12:00:00Z" },
    ];
    const { db } = client([approved, evaluation("futuro", "liberada", 1, "2026-10-06T23:00:00Z")]);
    expect(await loadReviewShortcuts(db, "programa", now)).toEqual({});
  });
  it("encontra a próxima pendência sem retornar a avaliação atual", async () => {
    const { db } = client([evaluation("atual", "respondida"), evaluation("proxima", "respondida")]);
    expect((await loadReviewShortcuts(db, "programa", now, "atual")).cadete?.href).toContain(
      "/proxima#avaliacao-recebida",
    );
  });
  it("abre diretamente um relato posterior à homologação", async () => {
    const row = evaluation("plantao", "liberada");
    row.assignment.records = [{
      id: "aprovada", revision_of_id: null, validation_status: "homologado",
      validated_at: "2026-09-21T12:00:00Z",
    }];
    const { db } = client([row], [{
      id: "plantao",
      student_id: "cadete",
      shift: row.assignment.shift,
      records: row.assignment.records,
      reports: [{ report_type: "ocorrencia", reported_at: "2026-09-22T12:00:00Z" }],
    }]);
    expect((await loadReviewShortcuts(db, "programa", now)).cadete).toEqual({
      href: "/coordenacao/estagio/avaliacao/plantao#relatos",
      label: "Conferir relato",
    });
  });

  it("encerra a revisão quando a ficha vigente homologa dispensa com zero horas", async () => {
    const row = evaluation("plantao", "respondida");
    row.assignment.records = [
      { id: "anterior", revision_of_id: null, validation_status: "pendente", validated_at: null },
      { id: "dispensada", revision_of_id: "anterior", validation_status: "homologado", validated_at: "2026-09-21T12:00:00Z", attendance_status: "dispensa", approved_minutes: 0 },
    ];
    const { db, assignmentsQuery } = client([row]);
    expect(await loadReviewShortcuts(db, "programa", now)).toEqual({});
    expect(assignmentsQuery.select).toHaveBeenCalledWith(expect.stringContaining("attendance_status,approved_minutes"));
    expect(row.status).toBe("respondida");
  });
  it("restabelece a revisão se a dispensa foi substituída por nova ficha", async () => {
    const row = evaluation("plantao", "respondida");
    row.assignment.records = [
      { id: "dispensada", revision_of_id: null, validation_status: "homologado", validated_at: "2026-09-21T12:00:00Z", attendance_status: "dispensa", approved_minutes: 0 },
      { id: "revisao", revision_of_id: "dispensada", validation_status: "pendente", validated_at: null, attendance_status: "integral", approved_minutes: null },
    ];
    expect((await loadReviewShortcuts(client([row]).db, "programa", now)).cadete?.label)
      .toBe("Conferir avaliação");
  });
  it("preserva a conferência de relato novo após a dispensa", async () => {
    const row = evaluation("plantao", "respondida");
    row.assignment.records = [{
      id: "dispensada", revision_of_id: null, validation_status: "homologado",
      validated_at: "2026-09-21T12:00:00Z", attendance_status: "dispensa", approved_minutes: 0,
    }];
    const { db } = client([row], [{
      id: "plantao", student_id: "cadete", shift: row.assignment.shift,
      records: row.assignment.records,
      reports: [{ report_type: "ocorrencia", reported_at: "2026-09-22T12:00:00Z" }],
    }]);
    expect((await loadReviewShortcuts(db, "programa", now)).cadete).toEqual({
      href: "/coordenacao/estagio/avaliacao/plantao#relatos", label: "Conferir relato",
    });
  });
});
