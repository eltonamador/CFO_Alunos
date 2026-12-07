// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseCfsdActivity, parseCfsdTurn, parseCfsdDecision, parseCfsdHomologation } from "./cfsd";
import { cfsdEndInput, cfsdInstant } from "../domain/cfsd";
const program = "11111111-1111-4111-8111-111111111111";
const request = "22222222-2222-4222-8222-222222222222";
const student = "33333333-3333-4333-8333-333333333333";
const source = "44444444-4444-4444-8444-444444444444";
const form = (values: Record<string, string>) => {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
};
const activity = (changes: Record<string, string> = {}) =>
  form({
    programId: program,
    requestId: request,
    title: "Semana Zero T5",
    location: "Academia",
    startsOn: "2026-10-26",
    endsOn: "2026-10-31",
    documentReference: "Ordem 123/2026",
    supervisor: "Cap. Exemplo",
    ...changes,
  });
const turn = (changes: Record<string, string> = {}) =>
  form({
    activityId: program,
    requestId: request,
    startsAt: "2026-10-26T18:00",
    endsAt: "2026-10-27T06:00",
    mission: "Acompanhamento dos alunos CFSD",
    studentIds: student,
    ...changes,
  });
const approval = (changes: Record<string, string> = {}) =>
  form({
    assignmentId: program,
    expectedRecordId: "",
    attendanceStatus: "integral",
    actualStartsAt: "2026-10-26T18:00",
    actualEndsAt: "2026-10-27T06:00",
    approvedHours: "12",
    approvedExtraMinutes: "0",
    supervisorName: "Cap. Exemplo",
    paperReference: "Atesto de execução 123",
    ...changes,
  });
const now = Date.parse("2026-11-14T12:00:00-03:00");

describe("atividade e turno CFSD", () => {
  it("cadastra a atividade com documento e sem criar escala ou horas", () => {
    expect(parseCfsdActivity(activity())).toMatchObject({
      p_program_id: program,
      p_title: "Semana Zero T5",
      p_ends_on: "2026-10-31",
    });
    expect(parseCfsdActivity(activity({ endsOn: "2026-10-25" }))).toBeNull();
    expect(parseCfsdActivity(activity({ documentReference: "" }))).toBeNull();
  });
  it("preserva a virada de dia em Belém", () => {
    expect(parseCfsdTurn(turn())).toMatchObject({
      p_starts_at: "2026-10-26T21:00:00.000Z",
      p_ends_at: "2026-10-27T09:00:00.000Z",
      p_student_ids: [student],
    });
    expect(cfsdEndInput("2026-10-30T18:00", 720)).toBe("2026-10-31T06:00");
    expect(cfsdEndInput("2026-10-31T06:00", 1440)).toBe("2026-11-01T06:00");
  });
  it.each(["2026-02-30T18:00", "2026-10-26T24:00", "2026-10-26T18:60", "2026-10-26", "invalido"])(
    "rejeita horário inválido %s",
    (value) => {
      expect(cfsdInstant(value)).toBeNull();
      expect(parseCfsdTurn(turn({ startsAt: value }))).toBeNull();
    },
  );
  it.each(["2026-10-26T17:00", "2026-10-26T18:00", "2026-10-30T18:01"])(
    "rejeita duração negativa, zero ou acima de 72h: %s",
    (end) => expect(parseCfsdTurn(turn({ endsAt: end }))).toBeNull(),
  );
  it("rejeita seleção vazia ou cadete duplicado", () => {
    const data = turn();
    data.append("studentIds", student);
    expect(parseCfsdTurn(data)).toBeNull();
    data.delete("studentIds");
    expect(parseCfsdTurn(data)).toBeNull();
  });
  it("exige conferência manual expressa para conciliar PDF", () => {
    const data = turn();
    data.set(`source:${student}`, source);
    expect(parseCfsdTurn(data)).toBeNull();
    data.set(`sourceConfirmed:${student}`, "on");
    expect(parseCfsdTurn(data)?.p_source_links).toEqual([
      { studentId: student, assignmentId: source, confirmed: true },
    ]);
  });
  it("não permite confirmação implícita de um turno", () => {
    const data = form({ turnId: request, status: "publicado", reason: "Turno conferido" });
    expect(parseCfsdDecision(data)).toBeNull();
    data.set("confirmed", "on");
    expect(parseCfsdDecision(data)).toMatchObject({
      p_expected_status: "rascunho",
      p_status: "publicado",
    });
  });
});
describe("homologação de Liderança", () => {
  it("registra 12h e sua referência sem criar uma nota", () => {
    expect(parseCfsdHomologation(approval(), now)).toMatchObject({
      p_approved_minutes: 720,
      p_expected_record_id: null,
      p_paper_reference: "Atesto de execução 123",
    });
  });
  it("exige atesto e recusa horas futuras, excessivas ou datas normalizadas", () => {
    for (const changes of [
      { paperReference: "" },
      { actualStartsAt: "2026-02-30T18:00" },
      { actualEndsAt: "2026-12-01T06:00" },
      { approvedHours: "13" },
    ] as Record<string, string>[])
      expect(parseCfsdHomologation(approval(changes), now)).toBeNull();
  });
  it("considera a execução parcial e exige justificativa de diferenças", () => {
    expect(
      parseCfsdHomologation(
        approval({
          attendanceStatus: "parcial",
          actualStartsAt: "2026-10-26T20:00",
          approvedHours: "10",
        }),
        now,
      )?.p_approved_minutes,
    ).toBe(600);
    expect(parseCfsdHomologation(approval({ approvedHours: "10" }), now)).toBeNull();
    expect(
      parseCfsdHomologation(
        approval({ approvedHours: "10", decisionReason: "Intervalo sem atividade curricular" }),
        now,
      )?.p_approved_minutes,
    ).toBe(600);
  });
  it("falta e dispensa só admitem zero e não mantêm os horários de presença", () => {
    for (const attendanceStatus of ["falta", "dispensa"]) {
      const data = approval({
        attendanceStatus,
        actualStartsAt: "",
        actualEndsAt: "",
        approvedHours: "0",
      });
      expect(parseCfsdHomologation(data, now)?.p_approved_minutes).toBe(0);
      data.set("approvedHours", "1");
      data.set("decisionReason", "Não pode conceder horas");
      expect(parseCfsdHomologation(data, now)).toBeNull();
    }
  });
  it("uma correção referencia o registro anterior e exige justificativa", () => {
    expect(parseCfsdHomologation(approval({ expectedRecordId: request }), now)).toBeNull();
    expect(
      parseCfsdHomologation(
        approval({ expectedRecordId: request, decisionReason: "Correção do atesto" }),
        now,
      )?.p_expected_record_id,
    ).toBe(request);
  });
});
