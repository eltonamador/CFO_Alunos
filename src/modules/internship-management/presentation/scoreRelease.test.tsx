import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn(), refresh: vi.fn() }));
vi.mock("@/modules/identity/presentation/session", () => ({
  getSession: mocks.session,
  homePathForRole: (role: string) => `/${role}`,
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => ({ rpc: mocks.rpc }),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.refresh }));
import { publishScoreRelease, withdrawScoreRelease } from "./scoringActions";
import { InternshipScoreSummary } from "./InternshipScoreSummary";
import type { ScoreReleasePayload } from "../domain/scoring";

const ids = Array.from({ length: 7 }, (_, i) => `00000000-0000-4000-8000-00000000000${i}`);
function form(values: { confirm?: boolean; reason?: string; students?: string[] } = {}) {
  const f = new FormData();
  (values.students ?? ids).forEach((id) => f.append("studentId", id));
  f.set("reason", values.reason ?? "Ata da reunião da Coordenação de 20/12");
  if (values.confirm ?? true) f.set("confirm", "sim");
  return f;
}

describe("publicação da nota ao aluno", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.session.mockResolvedValue({ role: "coordenacao", active: true });
    mocks.rpc.mockResolvedValue({ data: { published: 1, unchanged: 0 }, error: null });
  });
  for (const profile of [
    null,
    { role: "aluno", active: true },
    { role: "aluno", active: true, canManageInternship: true },
    { role: "instrutor", active: true },
    { role: "secretaria", active: true },
    { role: "coordenacao", active: false },
  ])
    it(`bloqueia ${JSON.stringify(profile)} antes do banco`, async () => {
      mocks.session.mockResolvedValue(profile);
      await expect(publishScoreRelease(form())).rejects.toThrow("redirect:");
      await expect(withdrawScoreRelease(form())).rejects.toThrow("redirect:");
      expect(mocks.rpc).not.toHaveBeenCalled();
    });
  it("exige confirmação expressa e fundamento", async () => {
    expect(await publishScoreRelease(form({ confirm: false }))).toHaveProperty("error");
    expect(await publishScoreRelease(form({ reason: "curto" }))).toHaveProperty("error");
    expect(await publishScoreRelease(form({ students: [] }))).toHaveProperty("error");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("publica em lotes de até 5 cadetes", async () => {
    expect(await publishScoreRelease(form())).toEqual({ success: true, count: 2 });
    expect(mocks.rpc.mock.calls.map((c) => c[1].p_student_ids.length)).toEqual([5, 2]);
    expect(mocks.refresh).toHaveBeenCalledWith("/aluno/estagio");
  });
  it("interrompe no primeiro lote recusado e informa o que já foi feito", async () => {
    mocks.rpc
      .mockResolvedValueOnce({ data: { published: 5, unchanged: 0 }, error: null })
      .mockResolvedValueOnce({ data: null, error: { code: "23514", message: "Nada foi publicado. X: bloqueio" } });
    const r = await publishScoreRelease(form());
    expect(r).toEqual({ error: "Nada foi publicado. X: bloqueio Concluídos antes da falha: 5." });
  });
  it("retira sem exigir a confirmação de publicação", async () => {
    mocks.rpc.mockResolvedValue({ data: 3, error: null });
    expect(await withdrawScoreRelease(form({ confirm: false, students: ids.slice(0, 3) }))).toEqual({
      success: true,
      count: 3,
    });
    expect(mocks.rpc).toHaveBeenCalledWith("internship_score_release_withdraw", expect.anything());
  });
});

describe("tela da nota do estágio", () => {
  const score: ScoreReleasePayload = {
    version: "nota-estagio-anexo-iv-v1",
    studentNumber: "07",
    warName: "TESTE",
    finalScore: 8.96,
    band: { label: "Desempenho esperado", range: "7,00 a 8,99" },
    modalities: [
      {
        code: "usb",
        label: "USB / APH",
        score: 8.67,
        count: 1,
        services: [
          { evaluationId: "e1", startsAt: "2026-11-01T21:00:00Z", commonScore: 8, technicalScore: 9, score: 8.6 },
        ],
      },
    ],
    notComputed: [{ evaluationId: "e2", startsAt: "2026-10-02T21:00:00Z", modality: "ar", reason: "observacao_minima" }],
    calculatedAt: "2026-12-20T12:00:00Z",
    publishedAt: "2026-12-20T12:00:00Z",
    releaseVersion: 1,
  };
  it("mostra nota, blocos, regra e plantões fora da média sem detalhes internos", () => {
    const { container } = render(<InternshipScoreSummary score={score} />);
    expect(screen.getByText("8,96")).toBeTruthy();
    expect(screen.getByText("8,60")).toBeTruthy();
    expect(container.textContent).toContain("Anexo IV, aprovada em 12/10/2026");
    expect(container.textContent).toContain("Anexo IV, itens 5.1 e 5.2");
    expect(container.querySelector('a[href="#avaliacao-e1"]')).toBeTruthy();
    expect(container.textContent).not.toMatch(/exceç|revog|homolog|interna/i);
  });
});
