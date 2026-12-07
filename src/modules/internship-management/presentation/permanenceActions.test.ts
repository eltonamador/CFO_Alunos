import { beforeEach, describe, expect, it, vi } from "vitest";
import { publishPermanence, publishPermanenceBatch } from "./permanenceActions";
const mocks = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn() }));
vi.mock("@/modules/identity/presentation/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => ({ rpc: mocks.rpc }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const ids = [1, 2, 3].map((n) => `${n}0000000-0000-4000-8000-000000000000`);
const base = {
  programId: "00000000-0000-4000-8000-000000000001",
  startsAt: "2026-10-19T06:00:00-03:00",
  endsAt: "2026-10-20T06:00:00-03:00",
  location: "ABM",
  uniformCode: "3A" as const,
  students: ids.slice(0, 2),
  reason: "",
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ active: true, role: "coordenacao" });
  mocks.rpc.mockResolvedValue({ data: 1, error: null });
});
describe("equipe de um Dia e um Apoio", () => {
  it("recusa mais de um apoio em novos serviços, sem chamar a publicação", async () => {
    expect((await publishPermanence({ ...base, students: ids })).error).toMatch(/Apoio único/);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(
      (
        await publishPermanenceBatch({
          programId: base.programId,
          location: "ABM",
          uniformCode: "3A",
          services: [{ startsAt: base.startsAt, endsAt: base.endsAt, students: ids }],
        })
      ).error,
    ).toMatch(/Apoio único/);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("preserva a ação deliberada de publicação e sua justificativa", async () => {
    expect(
      await publishPermanence({ ...base, reason: "Novo ciclo após todos passarem pela função." }),
    ).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith(
      "permanence_publish",
      expect.objectContaining({
        p_students: ids.slice(0, 2),
        p_reason: "Novo ciclo após todos passarem pela função.",
      }),
    );
  });
  it("mantém a autorização da Coordenação ou administração delegada", async () => {
    mocks.session.mockResolvedValue({ active: true, role: "aluno", canManageInternship: false });
    expect((await publishPermanence(base)).error).toMatch(/Acesso restrito/);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("não muda a composição de um serviço legado ao revisá-lo explicitamente", async () => {
    expect(
      await publishPermanence({
        ...base,
        students: ids,
        rosterId: "00000000-0000-4000-8000-000000000002",
        reason: "Revisão deliberada do serviço legado.",
      }),
    ).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith(
      "permanence_publish",
      expect.objectContaining({ p_students: ids }),
    );
  });
});
