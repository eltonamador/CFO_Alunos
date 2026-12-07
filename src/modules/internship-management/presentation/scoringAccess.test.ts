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
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: () => ({ rpc }) }));
import { requireScoreCoordination } from "./scoringAccess";
import {
  simulateScoreAutomation,
  enableScoreAutomation,
  reviewInternalScore,
  simulateHistoricalScores,
  processHistoricalScores,
  simulateScores,
  processScores,
  reviewScore,
  recalculateScore,
} from "./scoringActions";

describe("pontuação exclusiva da Coordenação", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it("aceita somente coordenação ativa", async () => {
    session.mockResolvedValue({ role: "coordenacao", active: true });
    expect((await requireScoreCoordination()).role).toBe("coordenacao");
  });
  for (const profile of [
    null,
    { role: "coordenacao", active: false },
    { role: "aluno", active: true },
    { role: "aluno", active: true, canManageInternship: true },
    { role: "instrutor", active: true },
    { role: "secretaria", active: true },
  ]) {
    it(`barra página e todas as ações: ${JSON.stringify(profile)}`, async () => {
      session.mockResolvedValue(profile);
      for (const fn of [
        requireScoreCoordination,
        simulateScores,
        simulateHistoricalScores,
        simulateScoreAutomation,
        () => enableScoreAutomation(new FormData()),
        () => reviewInternalScore(new FormData()),
        () => processHistoricalScores(new FormData()),
        () => processScores(new FormData()),
        () => reviewScore(new FormData()),
        () => recalculateScore(new FormData()),
      ])
        await expect(fn()).rejects.toThrow("redirect:");
      expect(rpc).not.toHaveBeenCalled();
    });
  }
  it("não processa sem hash da simulação", async () => {
    session.mockResolvedValue({ role: "coordenacao", active: true });
    expect(await processScores(new FormData())).toHaveProperty("error");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("não inclui vigência ou nota acadêmica por suposição", async () => {
    session.mockResolvedValue({ role: "coordenacao", active: true });
    rpc.mockResolvedValue({ data: { inserted: 1 }, error: null });
    const f = new FormData();
    f.set("hash", "a".repeat(64));
    f.set("applicability", "historica");
    f.set("reason", "Autorização da Coordenação");
    await processScores(f);
    expect(rpc).toHaveBeenCalledWith("internship_score_process", {
      p_hash: "a".repeat(64),
      p_applicability: "historica",
      p_reason: "Autorização da Coordenação",
    });
  });
});
