// @vitest-environment node
import { expect, it, vi } from "vitest";
import { loadCfsdContext } from "./cfsdContext";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
it("falha quando a consulta ou a estrutura retornada estiver incompleta", async () => {
  const rpc = vi.fn().mockResolvedValue({ error: { message: "indisponível" } });
  const db = { rpc } as unknown as ReturnType<typeof createSupabaseServerClient>;
  await expect(loadCfsdContext(db, "programa")).rejects.toThrow("Não foi possível");
  rpc.mockResolvedValue({ data: { activities: [] } });
  await expect(loadCfsdContext(db, "programa")).rejects.toThrow("incompletos");
});
it("aceita um programa vazio sem inventar turnos", async () => {
  const rpc = vi
    .fn()
    .mockResolvedValue({ data: { activities: [], turns: [], sources: [] }, error: null });
  expect(
    await loadCfsdContext(
      { rpc } as unknown as ReturnType<typeof createSupabaseServerClient>,
      "programa",
    ),
  ).toEqual({ activities: [], turns: [], sources: [] });
});
