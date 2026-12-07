import { beforeEach, describe, expect, it, vi } from "vitest";
const session = vi.hoisted(() => vi.fn());
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/modules/identity/presentation/session", () => ({
  getSession: session,
  homePathForRole: (role: string) => `/${role}`,
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: () => ({ rpc }) }));
vi.mock("@/modules/internship-management/presentation/ScoreWorkspace", () => ({
  ScoreWorkspace: () => null,
}));
import InternshipScores from "./page";

describe("médias internas protegidas no servidor", () => {
  beforeEach(() => vi.clearAllMocks());
  for (const profile of [
    null,
    { role: "aluno", active: true },
    { role: "aluno", active: true, canManageInternship: true },
    { role: "instrutor", active: true },
    { role: "secretaria", active: true },
    { role: "coordenacao", active: false },
  ]) {
    it(`não consulta nem renderiza médias para ${JSON.stringify(profile)}`, async () => {
      session.mockResolvedValue(profile);
      await expect(InternshipScores()).rejects.toThrow("redirect:");
      expect(rpc).not.toHaveBeenCalled();
    });
  }
  it("carrega médias e registros pelo mesmo snapshot autorizado", async () => {
    session.mockResolvedValue({ role: "coordenacao", active: true });
    rpc.mockResolvedValue({ data: {}, error: null });
    await InternshipScores();
    expect(rpc).toHaveBeenCalledWith("internship_score_workspace");
    expect(rpc).not.toHaveBeenCalledWith("internship_score_list");
  });
});
