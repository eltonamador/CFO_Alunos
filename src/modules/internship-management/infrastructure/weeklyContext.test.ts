import { describe, expect, it } from "vitest";
import { loadWeeklyContext } from "./weeklyContext";
const planningState = { fingerprint: "a".repeat(64), asOf: "2026-11-15T15:00:00Z", beachRule: { effectiveOn: "2026-11-15", mobilizationMinutes: 30, demobilizationMinutes: 30 }, modalityLimits: [] };

it.each([null, "homologado"].flatMap(validationStatus => ["2026-10-05", "2026-11-16"].map(weekStart => ({validationStatus, weekStart}))))(
  "carrega modalidades sem duplicar homologações e projeta praia: $validationStatus / $weekStart",
  async ({validationStatus, weekStart}) => {
    const student = "11111111-1111-4111-8111-111111111111";
    const duty = {
      id: "22222222-2222-4222-8222-222222222222",
      rosterId: "33333333-3333-4333-8333-333333333333",
      studentId: student,
      date: "2026-10-09",
      startsAt: "2026-10-09T09:00:00Z",
      endsAt: "2026-10-10T09:00:00Z",
      location: "ABM",
      uniformCode: "3A",
      role: "apoio",
      status: "prevista",
      editable: true,
      studentNumber: 20,
      warName: "T. SANTOS",
    };
    const history = [
      "bb5c148e-3b5c-4d4a-828d-00c9ffb6afec",
      "a4e72702-defc-4169-9d6a-809f5aacaa6f",
    ].map((id) => ({
      assignment_id: id,
      student_id: student,
      shift_id: id,
      shift_date: "2026-10-06",
      starts_at: "2026-10-06T21:00:00Z",
      ends_at: "2026-10-07T09:00:00Z",
      assignment_status: "prevista",
      shift_status: "publicado",
      activity_code: "usb",
      activity_name: "USB",
      site_name: "1º GBM",
      planned_minutes: 720,
      approved_minutes: validationStatus ? 720 : null,
      validation_status: validationStatus,
    }));
    const chain = (data: unknown) => {
      const query: Record<string, unknown> = {};
      for (const method of ["select", "eq", "neq", "order", "in", "gte", "lte"])
        query[method] = () => query;
      query.range = query.single = async () => ({ data, error: null });
      return query;
    };
    const db = {
      from: (table: string) =>
        chain(
          table === "internship_programs"
            ? {
                id: "program",
                status: "publicado",
                timezone: "America/Belem",
                starts_on: "2026-10-01",
                ends_on: "2026-11-30",
                abm_buffer_days: 1,
              }
            : table === "internship_shift_templates"
              ? [
                  {
                    code: "DU-USB-12",
                    start_weekdays: [1],
                    counting_start_time: "18:00:00",
                    journey_minutes: 720,
                  },
                ]
              : table === "internship_sites"
                ? [
                    { id: "gbm", code: "gbm_1", name: "1º GBM", site_type: "gbm" },
                    ...Array.from({ length: 5 }, (_, i) => ({
                      id: `b${i}`,
                      code: `praia_${i + 1}`,
                      name: `Praia ${i}`,
                      site_type: "praia",
                    })),
                  ]
                : [],
        ),
      rpc: (name: string) =>
        name === "internship_planning_state" ? Promise.resolve({ data: planningState, error: null }) : name === "internship_cfsd_abm_workload" ? Promise.resolve({ data: [], error: null }) : name === "permanence_planning_context"
          ? Promise.resolve({ data: [duty], error: null })
          : chain(
              name === "internship_planning_cadets"
                ? [{ id: student, student_number: 20, war_name: "T. SANTOS" }]
                : name === "internship_coordination_schedule"
                  ? history
                  : [],
            ),
    };
    const context = await loadWeeklyContext(db as never, {
      programId: "program",
      weekStart,
      siteIds: ["gbm"],
      templateCodes: ["DU-USB-12"],
      lifeguard: true,
    });
    expect(context.slots).toHaveLength(11);
    expect(context.slots.filter((slot) => slot.templateCode === "GUARDA-VIDA")).toHaveLength(10);
    expect(context.slots.filter(slot => slot.templateCode === "GUARDA-VIDA").map(slot => slot.projectedCreditMinutes)).toEqual(Array(10).fill(weekStart === "2026-11-16" ? 540 : 480));
    expect(context.planningFingerprint).toBe(planningState.fingerprint);
    expect(context.duties).toEqual([duty]);
    expect(context.registeredServices?.map((service) => service.kind)).toEqual(weekStart === "2026-11-16" ? [] : ["gbm", "gbm", "permanencia"]);
    expect(context.assignments.map((assignment) => assignment.approvedMinutes)).toEqual([720, 720]);
    expect(context.coordinationConfirmedApprovals).toHaveLength(validationStatus ? 0 : 2);
  },
);

describe("contagem da semana de estágio", () => {
  it.each([false, true])("mantém horários e omite vaga já publicada: %s", async (occupied) => {
    const program = {
      id: "program",
      status: "publicado",
      timezone: "America/Belem",
      starts_on: "2026-10-01",
      ends_on: "2026-11-30",
      abm_buffer_days: 1,
    };
    const templates = [
      {
        code: "DU-USB-12",
        start_weekdays: [1],
        counting_start_time: "18:00:00",
        abm_departure_time: "18:00:00",
        journey_minutes: 720,
      },
      {
        code: "SAB-USB-D12",
        start_weekdays: [6],
        counting_start_time: "07:45:00",
        abm_departure_time: null,
        journey_minutes: 720,
      },
      {
        code: "DOM-USB-N12",
        start_weekdays: [7],
        counting_start_time: "19:45:00",
        abm_departure_time: null,
        journey_minutes: 720,
      },
      {
        code: "SAB-AR-24",
        start_weekdays: [6],
        counting_start_time: "07:45:00",
        abm_departure_time: null,
        journey_minutes: 1440,
      },
    ];
    const chain = (data: unknown) => {
      const query: Record<string, unknown> = {};
      for (const method of ["select", "eq", "neq", "order", "in", "gte", "lte"])
        query[method] = () => query;
      query.range = query.single = async () => ({ data, error: null });
      return query;
    };
    const db = {
      from: (table: string) =>
        chain(
          table === "internship_programs"
            ? program
            : table === "internship_shift_templates"
              ? templates
              : table === "internship_sites"
                ? [{ id: "gbm", code: "gbm_1", name: "1º GBM", site_type: "gbm" }]
                : table === "internship_shifts" && occupied
                  ? [
                      {
                        site_id: "gbm",
                        starts_at: "2026-10-10T10:45:00.000Z",
                        ends_at: "2026-10-10T22:45:00.000Z",
                        internship_activity_types: { code: "usb" },
                      },
                    ]
                  : [],
        ),
      rpc: (name: string) =>
        name === "internship_planning_state" ? Promise.resolve({ data: planningState, error: null }) : name === "internship_cfsd_abm_workload" ? Promise.resolve({ data: [], error: null }) : name === "permanence_planning_context"
          ? Promise.resolve({ data: [], error: null })
          : chain(
              name === "internship_planning_cadets"
                ? [{ id: "student", student_number: 1, war_name: "TESTE" }]
                : [],
            ),
    };
    const context = await loadWeeklyContext(db as never, {
      programId: "program",
      weekStart: "2026-10-05",
      siteIds: ["gbm"],
      templateCodes: templates.map((t) => t.code),
      lifeguard: false,
    });
    expect(context.slots.map((s) => [s.templateCode, s.startsAt, s.endsAt])).toEqual([
      ["DU-USB-12", "2026-10-05T21:00:00.000Z", "2026-10-06T09:00:00.000Z"],
      ...(occupied
        ? []
        : [["SAB-USB-D12", "2026-10-10T10:45:00.000Z", "2026-10-10T22:45:00.000Z"]]),
      ["SAB-AR-24", "2026-10-10T10:45:00.000Z", "2026-10-11T10:45:00.000Z"],
      ["DOM-USB-N12", "2026-10-11T22:45:00.000Z", "2026-10-12T10:45:00.000Z"],
    ]);
  });

  it.each([false, true])("libera complementar diurna junto do regular já publicado só com par preparado: %s", async (paired) => {
    const templates = [
      { code: "DU-USB-12", start_weekdays: [1], counting_start_time: "18:00:00", journey_minutes: 720 },
      { code: "COMP-USB-D12", start_weekdays: [1], counting_start_time: "06:00:00", journey_minutes: 720 },
    ];
    const chain = (data: unknown) => {
      const query: Record<string, unknown> = {};
      for (const method of ["select", "eq", "neq", "order", "in", "gte", "lte"])
        query[method] = () => query;
      query.range = query.single = async () => ({ data, error: null });
      return query;
    };
    const prepared = [
      { shift_date: "2026-10-05", site_id: "gbm", template_code: "DU-USB-12", complementary: false },
      { shift_date: "2026-10-05", site_id: "gbm", template_code: "COMP-USB-D12", complementary: true },
    ];
    const db = {
      from: (table: string) =>
        chain(
          table === "internship_programs"
            ? { id: "program", status: "publicado", timezone: "America/Belem", starts_on: "2026-10-01", ends_on: "2026-11-30", abm_buffer_days: 1 }
            : table === "internship_shift_templates"
              ? templates
              : table === "internship_sites"
                ? [{ id: "gbm", code: "gbm_1", name: "1º GBM", site_type: "gbm" }]
                : table === "internship_shifts"
                  ? [{ site_id: "gbm", starts_at: "2026-10-05T21:00:00.000Z", ends_at: "2026-10-06T09:00:00.000Z", internship_activity_types: { code: "usb" } }]
                  : [],
        ),
      rpc: (name: string) =>
        name === "internship_planning_state" ? Promise.resolve({ data: planningState, error: null }) : name === "internship_cfsd_abm_workload" ? Promise.resolve({ data: [], error: null }) : name === "permanence_planning_context"
          ? Promise.resolve({ data: [], error: null })
          : chain(
              name === "internship_planning_cadets"
                ? [{ id: "student", student_number: 1, war_name: "TESTE" }]
                : name === "internship_prepared_gbm_weeks" && paired
                  ? prepared
                  : [],
            ),
    };
    const context = await loadWeeklyContext(db as never, {
      programId: "program",
      weekStart: "2026-10-05",
      siteIds: ["gbm"],
      templateCodes: templates.map((t) => t.code),
      lifeguard: false,
    });
    expect(context.slots.map((s) => s.templateCode)).toEqual(paired ? ["COMP-USB-D12"] : []);
  });
});

it.each([false, true])(
  "identifica GV já registrado sem tentar recriar o plano: semana completa %s",
  async (bothDays) => {
    const program = {
      id: "p",
      status: "publicado",
      timezone: "America/Belem",
      starts_on: "2026-09-26",
      ends_on: "2026-12-13",
      abm_buffer_days: 1,
    };
    const beaches = Array.from({ length: 5 }, (_, i) => ({
      id: `b${i}`,
      name: `Praia ${i}`,
      code: `praia_${i + 1}`,
      site_type: "praia",
    }));
    const days = bothDays ? ["2026-09-26", "2026-09-27"] : ["2026-09-26"];
    const plans = days.map((day) => ({ code: `guarda_vida_${day.replaceAll("-", "")}` }));
    const history = days.flatMap((day) =>
      beaches.map((b) => ({
        shift_id: `${day}-${b.id}`,
        shift_date: day,
        activity_code: "guarda_vida",
        shift_status: "publicado",
      })),
    );
    const chain = (data: unknown) => {
      const q: Record<string, unknown> = {};
      for (const method of ["select", "eq", "neq", "order", "in", "gte", "lte"])
        q[method] = () => q;
      q.range = q.single = async () => ({ data, error: null });
      return q;
    };
    const db = {
      from: (name: string) =>
        chain(
          name === "internship_programs"
            ? program
            : name === "internship_sites"
              ? beaches
              : name === "internship_operation_plans"
                ? plans
                : [],
        ),
      rpc: (name: string) =>
        name === "internship_planning_state" ? Promise.resolve({ data: planningState, error: null }) : name === "internship_cfsd_abm_workload" ? Promise.resolve({ data: [], error: null }) : name === "permanence_planning_context"
          ? Promise.resolve({ data: [], error: null })
          : chain(
              name === "internship_planning_cadets"
                ? [{ id: "s", student_number: 1, war_name: "Cadete" }]
                : name === "internship_coordination_schedule"
                  ? history
                  : [],
            ),
    };
    const result = await loadWeeklyContext(db as never, {
      programId: "p",
      weekStart: "2026-09-21",
      siteIds: [],
      templateCodes: [],
      lifeguard: true,
    });
    expect(result.recordedLifeguardDays).toEqual(
      days.map((date) => ({ date, publishedCount: 5, draftCount: 0 })),
    );
    expect(result.slots).toHaveLength(bothDays ? 0 : 5);
    expect(result.slots.every((s) => s.date === "2026-09-27")).toBe(true);
  },
);
