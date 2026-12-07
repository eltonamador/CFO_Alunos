// @vitest-environment node
import { expect, it, vi } from "vitest";
import { loadCfsdAbmContext, loadCfsdAbmWorkload } from "./cfsdAbm";
it("falha com consulta incompleta em vez de assumir zero crédito para o planejamento", async () => {
  const db = {
    rpc: vi.fn().mockResolvedValue({ data: [{ student_id: "incompleto" }], error: null }),
  };
  await expect(loadCfsdAbmWorkload(db as never, "program")).rejects.toThrow("incompletos");
  db.rpc.mockResolvedValue({ data: null, error: { message: "indisponível" } });
  await expect(loadCfsdAbmWorkload(db as never, "program")).rejects.toThrow("Não foi possível");
});
it("recusa contexto de conciliação inválido e aceita fonte vazia completa sem fazer escrita", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: {}, error: null });
  await expect(loadCfsdAbmContext({ rpc } as never, "program")).rejects.toThrow("incompletos");
  rpc.mockResolvedValue({ data: { sources: [], links: [] }, error: null });
  await expect(loadCfsdAbmContext({ rpc } as never, "program")).resolves.toEqual({
    sources: [],
    links: [],
  });
  expect(rpc).toHaveBeenLastCalledWith("internship_cfsd_abm_context", { p_program_id: "program" });
});
