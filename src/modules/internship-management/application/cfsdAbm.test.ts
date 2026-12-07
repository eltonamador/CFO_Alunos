// @vitest-environment node
import { expect, it } from "vitest";
import { parseCfsdAbmLink, parseCfsdAbmDecision, parseCfsdAbmHomologation } from "./cfsdAbm";
const id = "11111111-1111-4111-8111-111111111111";
const snapshot = {
  assignmentId: id,
  rosterId: id,
  studentId: id,
  classId: id,
  roleId: id,
  date: "2026-10-26",
  roleCode: "aluno_dia",
  status: "confirmada",
  rosterStatus: "publicada",
  start: "2026-10-26T09:00:00+00:00",
  end: "2026-10-27T09:00:00+00:00",
};
const form = (values: Record<string, string>) => {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
};
const link = (changes: Record<string, string> = {}) =>
  form({
    activityId: id,
    requestId: id,
    sourceId: id,
    sourceSnapshot: JSON.stringify(snapshot),
    sourceFunction: "Cadete de Dia ao 1º Ano",
    reason: "Mesmo serviço do apoio CFSD T5, sem alterar a função original.",
    confirmed: "on",
    ...changes,
  });
const approval = (changes: Record<string, string> = {}) =>
  form({
    assignmentId: id,
    expectedRecordId: "",
    attendanceStatus: "integral",
    actualStartsAt: "2026-10-26T06:00",
    actualEndsAt: "2026-10-27T06:00",
    approvedHours: "12",
    approvedExtraMinutes: "0",
    supervisorName: "Cap. Fictício",
    paperReference: "Atesto fictício 123",
    decisionReason: "Crédito fixo de 12h por participação no apoio T5.",
    ...changes,
  });
const now = Date.parse("2026-11-14T12:00:00Z");
it("mantém a fonte ABM integral para controle de concorrência, sem criar turno ou mudar sua função", () => {
  const parsed = parseCfsdAbmLink(link())!;
  expect(parsed.p_expected_source).toEqual(snapshot);
  expect(Object.keys(parsed)).toEqual([
    "p_activity_id",
    "p_request_id",
    "p_duty_assignment_id",
    "p_source_function",
    "p_expected_source",
    "p_conciliation_reason",
    "p_confirmed",
  ]);
});
it.each([
  { confirmed: "" },
  { reason: "curta" },
  { sourceSnapshot: "{}" },
  { sourceSnapshot: "{" },
  { sourceId: "22222222-2222-4222-8222-222222222222" },
  { sourceFunction: "Outro serviço" },
] as Record<string, string>[])(
  "recusa conciliação sem fonte, confirmação ou explicação válida: %j",
  (changes) => {
    expect(parseCfsdAbmLink(link(changes))).toBeNull();
  },
);
it("confirmar o vínculo é uma decisão separada e não é uma publicação de escala", () => {
  const data = form({
    linkId: id,
    status: "confirmado",
    reason: "Conferência concluída",
    confirmed: "on",
  });
  expect(parseCfsdAbmDecision(data)).toEqual({
    p_link_id: id,
    p_expected_status: "rascunho",
    p_status: "confirmado",
    p_reason: "Conferência concluída",
  });
  data.set("status", "publicado");
  expect(parseCfsdAbmDecision(data)).toBeNull();
  data.set("status", "confirmado");
  data.delete("confirmed");
  expect(parseCfsdAbmDecision(data)).toBeNull();
});
it("separa as 24h efetivamente cumpridas do crédito integral de 12h", () => {
  expect(parseCfsdAbmHomologation(approval(), now)).toMatchObject({
    p_link_id: id,
    p_approved_minutes: 720,
    p_actual_starts_at: "2026-10-26T09:00:00.000Z",
    p_actual_ends_at: "2026-10-27T09:00:00.000Z",
  });
  expect(parseCfsdAbmHomologation(approval({ approvedHours: "24" }), now)).toBeNull();
  expect(parseCfsdAbmHomologation(approval({ approvedHours: "11" }), now)).toBeNull();
  expect(parseCfsdAbmHomologation(approval({ decisionReason: "" }), now)).toBeNull();
});
it("permite execução parcial até 12h e ausência com zero, sem duplicar o registro anterior", () => {
  expect(
    parseCfsdAbmHomologation(
      approval({ attendanceStatus: "parcial", approvedHours: "10", expectedRecordId: id }),
      now,
    ),
  ).toMatchObject({ p_approved_minutes: 600, p_expected_record_id: id });
  expect(
    parseCfsdAbmHomologation(
      approval({
        attendanceStatus: "dispensa",
        approvedHours: "0",
        actualStartsAt: "",
        actualEndsAt: "",
      }),
      now,
    ),
  ).toMatchObject({ p_approved_minutes: 0, p_actual_starts_at: null, p_actual_ends_at: null });
});
