import { beforeEach, expect, it, vi } from "vitest";
import { previewChangeImpactAction } from "./changeImpactActions";
import { getSession } from "@/modules/identity/presentation/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { reviewChangeFromDatabase } from "../infrastructure/changeImpact";
import { incompleteChangeImpact } from "../domain/changeImpact";
vi.mock("@/modules/identity/presentation/session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("../infrastructure/changeImpact", () => ({ reviewChangeFromDatabase: vi.fn() }));
const proposal = {
  assignmentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  newStudentId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
};
beforeEach(() => vi.clearAllMocks());
it.each(["aluno", "coordenacao"] as const)(
  "oferece prévia sem mutação ao perfil autorizado %s",
  async (role) => {
    vi.mocked(getSession).mockResolvedValue({
      active: true,
      role,
      canManageInternship: true,
    } as Awaited<ReturnType<typeof getSession>>);
    const rpc = vi.fn();
    vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as unknown as ReturnType<
      typeof createSupabaseServerClient
    >);
    vi.mocked(reviewChangeFromDatabase).mockResolvedValue(incompleteChangeImpact());
    await previewChangeImpactAction(proposal);
    expect(reviewChangeFromDatabase).toHaveBeenCalledWith({ rpc }, proposal);
    expect(rpc).not.toHaveBeenCalled();
  },
);
it("nega acesso a aluno sem delegação antes de consultar fontes", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "aluno" } as Awaited<
    ReturnType<typeof getSession>
  >);
  await expect(previewChangeImpactAction(proposal)).rejects.toThrow("Acesso restrito");
  expect(createSupabaseServerClient).not.toHaveBeenCalled();
});
it("falha parcial retorna conferência incompleta, nunca apta", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<
    ReturnType<typeof getSession>
  >);
  vi.mocked(reviewChangeFromDatabase).mockRejectedValue(new Error("source failed"));
  expect(await previewChangeImpactAction(proposal)).toMatchObject({
    complete: false,
    issues: [{ severity: "block", code: "incomplete", message: expect.any(String) }],
  });
});
