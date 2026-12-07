import { describe, expect, it } from "vitest";
import { internshipPending } from "./pending";

const now = Date.parse("2026-10-19T15:00:00Z");
const row = {
  assignment_id: "plantao", ends_at: "2026-10-18T22:45:00Z",
  shift_status: "publicado", assignment_status: "prevista",
  validation_status: "homologado", attendance_status: "dispensa", approved_minutes: 0,
};
const evaluation = (status: string) => [{
  assignment_id: "plantao", version: 1, status, expires_at: "2026-10-18T23:00:00Z",
}];

describe("pendências de participações dispensadas", () => {
  it.each(["respondida", "aguardando", "devolvida", "revogada", "liberada"])(
    "encerra a obrigação com avaliação %s e preserva os dados recebidos", (status) => {
      const evaluations = evaluation(status);
      expect(internshipPending(row, evaluations, now)).toEqual([]);
      expect(evaluations[0]?.status).toBe(status);
      expect(row.approved_minutes).toBe(0);
    },
  );
  it("não cobra convite quando a dispensa homologada não possui avaliação", () => {
    expect(internshipPending(row, [], now)).toEqual([]);
  });
  it.each([
    { validation_status: "pendente" },
    { validation_status: "revogado" },
    { approved_minutes: null },
    { approved_minutes: 540 },
    { attendance_status: "integral" },
    { attendance_status: undefined },
  ])("preserva a revisão quando não há dispensa válida sem crédito: %j", (change) => {
    expect(internshipPending({ ...row, ...change }, evaluation("respondida"), now))
      .toEqual([expect.objectContaining({ key: "revisar" })]);
  });
  it("mantém a solicitação de avaliação em uma homologação comum sem avaliação", () => {
    expect(internshipPending({ ...row, attendance_status: "integral", approved_minutes: 540 }, [], now))
      .toEqual([expect.objectContaining({ key: "solicitar" })]);
  });
  it("continua cobrando horas se a dispensa ainda não foi homologada", () => {
    const tasks = internshipPending({ ...row, validation_status: "pendente" }, [], now);
    expect(tasks.map((task) => task.key)).toEqual(["solicitar", "homologar"]);
  });
});
