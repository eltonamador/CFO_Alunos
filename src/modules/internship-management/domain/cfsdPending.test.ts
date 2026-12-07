import { expect, it } from "vitest";
import { internshipPending } from "./pending";
const row = {
  assignment_id: "ficticia",
  activity_code: "apoio_ao_cfsd",
  ends_at: "2026-10-27T09:00:00Z",
  shift_status: "publicado",
  assignment_status: "prevista",
  validation_status: null,
};
it("apoio CFSD tem pendência de atesto, sem avaliação técnica", () => {
  expect(internshipPending(row, [], Date.parse("2026-11-14T00:00:00Z"))).toEqual([
    { key: "homologar_lideranca", label: "Conferir atesto e homologar Liderança", action: "horas" },
  ]);
});
it("rascunho, serviço futuro e homologação não geram pendências técnicas", () => {
  expect(internshipPending({ ...row, shift_status: "rascunho" }, [], Date.now())).toEqual([]);
  expect(internshipPending(row, [], Date.parse("2026-10-26T00:00:00Z"))).toEqual([]);
  expect(internshipPending({ ...row, validation_status: "homologado" }, [], Date.now())).toEqual(
    [],
  );
});
