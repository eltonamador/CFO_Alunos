// @vitest-environment node
import { expect, it } from "vitest";
import { cfsdT5SourceRows } from "../application/cfsdT5Preview";
import { loadCfsdT5Preview } from "./cfsdT5Preview";

const uuid = (n: number) => "10000000-0000-4000-8000-" + String(n).padStart(12, "0");
const coordinator = { role: "coordenacao", active: true };
function fixture() {
  const cadets = [...new Set(cfsdT5SourceRows.map((row) => row.name))].map((name, index) => ({
    id: uuid(index + 1),
    war_name: name,
    student_number: index + 1,
    course_status: "matriculado",
  }));
  return {
    internship_programs: {
      id: uuid(100),
      class_id: uuid(101),
      starts_on: "2026-09-26",
      ends_on: "2026-12-13",
      timezone: "America/Belem",
    },
    students: cadets,
    duty_assignments: [] as unknown[],
    internship_assignments: [] as unknown[],
    schedule_assignments: [] as unknown[],
    duty_rosters: [] as unknown[],
    internship_execution_records: [] as unknown[],
  };
}
function fakeDb(tables: Record<string, unknown>, failure?: string) {
  const calls: string[] = [];
  const db = {
    rpc(name: string) {
      calls.push(name);
      return Promise.resolve({ data: { sources: [], links: [] }, error: null });
    },
    from(table: string) {
      calls.push(table);
      const rows = tables[table];
      let from = 0,
        to = Number.MAX_SAFE_INTEGER;
      const query = {
        select: () => query,
        eq: () => query,
        is: () => query,
        gte: () => query,
        lte: () => query,
        lt: () => query,
        gt: () => query,
        in: () => query,
        order: () => query,
        range(first: number, last: number) {
          from = first;
          to = last;
          return query;
        },
        single: () => Promise.resolve({ data: rows, error: table === failure ? {} : null }),
        then(resolve: (value: unknown) => unknown) {
          return Promise.resolve({
            data: Array.isArray(rows) ? rows.slice(from, to + 1) : rows,
            error: table === failure ? {} : null,
          }).then(resolve);
        },
      };
      return query;
    },
  } as unknown as Parameters<typeof loadCfsdT5Preview>[0];
  return { db, calls };
}
it("recusa aluno, delegação operacional e perfil inativo antes de consultar o banco", async () => {
  const { db, calls } = fakeDb(fixture());
  for (const profile of [
    { role: "aluno", active: true },
    { role: "coordenacao", active: false },
  ])
    await expect(loadCfsdT5Preview(db, uuid(100), profile)).rejects.toThrow("Coordenação");
  expect(calls).toEqual([]);
});
it("consulta somente tabelas e considera apenas a última versão da homologação", async () => {
  const tables = fixture();
  const source = cfsdT5SourceRows[2]!;
  const cadet = tables.students.find((row) => row.war_name === source.name)!;
  tables.internship_assignments = [
    {
      id: uuid(200),
      student_id: cadet.id,
      status: "prevista",
      internship_shifts: {
        starts_at: source.startsAt,
        ends_at: source.endsAt,
        status: "publicado",
        internship_activity_types: { code: "apoio_ao_cfsd", training_axis: "lideranca" },
      },
    },
  ];
  tables.internship_execution_records = [
    {
      id: uuid(201),
      assignment_id: uuid(200),
      revision_of_id: null,
      validation_status: "homologado",
      approved_minutes: 720,
    },
    {
      id: uuid(202),
      assignment_id: uuid(200),
      revision_of_id: uuid(201),
      validation_status: "homologado",
      approved_minutes: 0,
    },
  ];
  const { db, calls } = fakeDb(tables);
  const preview = await loadCfsdT5Preview(db, uuid(100), coordinator);
  expect(preview.summary).toMatchObject({
    participations: 20,
    creditMinutes: 14400,
    existingApprovedMinutes: 0,
  });
  expect(preview.rows[2]?.issues).toContainEqual(
    expect.objectContaining({ kind: "existing_leadership" }),
  );
  expect(calls).toEqual([
    "internship_programs",
    "students",
    "duty_assignments",
    "internship_assignments",
    "schedule_assignments",
    "internship_cfsd_abm_context",
    "internship_execution_records",
  ]);
});
it("concilia horários do serviço ligado à escala ABM sem tratar a ocupação como crédito", async () => {
  const tables = fixture();
  const source = cfsdT5SourceRows[0]!;
  const cadet = tables.students.find((row) => row.war_name === source.name)!;
  tables.duty_assignments = [
    {
      id: uuid(300),
      roster_id: uuid(301),
      student_id: cadet.id,
      duty_date: "2026-10-26",
      status: "confirmada",
      duty_rosters: { status: "publicada" },
      duty_roles: { code: "aluno_dia" },
    },
  ];
  tables.duty_rosters = [
    {
      id: uuid(301),
      duty_permanence_services: {
        starts_at: source.startsAt,
        ends_at: source.endsAt,
      },
    },
  ];
  const { db } = fakeDb(tables);
  const preview = await loadCfsdT5Preview(db, uuid(100), coordinator);
  expect(preview.summary).toMatchObject({
    alreadyScheduledParticipations: 1,
    existingApprovedMinutes: 0,
  });
  expect(preview.rows[0]).toMatchObject({
    creditMinutes: 720,
    operationalMinutes: 1440,
    existingDutyIds: [uuid(300)],
  });
});
it("interrompe a prévia se a consulta falhar ou o período não abranger os serviços", async () => {
  const { db } = fakeDb(fixture(), "schedule_assignments");
  await expect(loadCfsdT5Preview(db, uuid(100), coordinator)).rejects.toThrow("histórico completo");
  const tables = fixture();
  tables.internship_programs.ends_on = "2026-10-30";
  await expect(loadCfsdT5Preview(fakeDb(tables).db, uuid(100), coordinator)).rejects.toThrow(
    "Selecione o programa",
  );
});
it("recusa duas versões vigentes em vez de apresentar uma soma aparentemente válida", async () => {
  const tables = fixture();
  const source = cfsdT5SourceRows[2]!;
  const cadet = tables.students.find((row) => row.war_name === source.name)!;
  tables.internship_assignments = [
    {
      id: uuid(200),
      student_id: cadet.id,
      status: "prevista",
      internship_shifts: {
        starts_at: source.startsAt,
        ends_at: source.endsAt,
        status: "publicado",
        internship_activity_types: { code: "apoio_ao_cfsd", training_axis: "lideranca" },
      },
    },
  ];
  tables.internship_execution_records = [201, 202].map((id) => ({
    id: uuid(id),
    assignment_id: uuid(200),
    revision_of_id: null,
    validation_status: "homologado",
    approved_minutes: 720,
  }));
  await expect(loadCfsdT5Preview(fakeDb(tables).db, uuid(100), coordinator)).rejects.toThrow(
    "mais de uma versão vigente",
  );
});
