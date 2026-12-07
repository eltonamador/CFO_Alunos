import { expect, it } from "vitest";
import { loadModalityCoverage } from "./modalityCoverage";

it("retorna somente cadete e modalidade, sem repassar campos numéricos", async () => {
  const query = {
    order: () => query,
    range: async () => ({
      data: [{ student_id: "s", activity_code: "ar", score: 9 }],
      error: null,
    }),
  };
  const db = { rpc: () => query };
  expect(await loadModalityCoverage(db as never, "program")).toEqual([
    { studentId: "s", activityCode: "ar" },
  ]);
});
it("interrompe a geração se a consulta de cobertura falhar", async () => {
  const query = {
    order: () => query,
    range: async () => ({ data: null, error: { message: "Acesso negado" } }),
  };
  await expect(loadModalityCoverage({ rpc: () => query } as never, "program")).rejects.toThrow();
});
