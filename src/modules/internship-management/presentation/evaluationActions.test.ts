import { beforeEach, describe, expect, it, vi } from "vitest";
import { reviewEvaluation } from "./evaluationActions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireInternshipManager } from "./access";
import { revalidatePath } from "next/cache";
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("./access", () => ({ requireInternshipManager: vi.fn() }));
vi.mock("../infrastructure/evaluationClient", () => ({ evaluationPublicClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const rpc = vi.fn();
const assignmentId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
function form(overrides: Record<string, string> = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    id,
    assignmentId,
    decision: "liberada",
    note: "",
    identityConfirmed: "on",
    whatsappSenderPhone: "999999999",
    homologate: "on",
    attendanceStatus: "integral",
    actualStartsAt: "2026-09-20T08:00",
    actualEndsAt: "2026-09-20T20:00",
    approvedHours: "12",
    approvedExtraMinutes: "0",
    supervisorName: "Cap. Silva",
    paperReference: "Avaliação digital de teste",
    ...overrides,
  }))
    data.set(key, value);
  return data;
}
beforeEach(() => {
  vi.resetAllMocks();
  rpc.mockResolvedValue({ data: "record", error: null });
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as unknown as ReturnType<
    typeof createSupabaseServerClient
  >);
});
describe("liberação e homologação na mesma confirmação", () => {
  it("usa uma única operação transacional autenticada com minutos e fuso corretos", async () => {
    expect(await reviewEvaluation(form())).toEqual({ success: true });
    expect(requireInternshipManager).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledWith(
      "internship_review_and_homologate",
      expect.objectContaining({
        p_id: id,
        p_assignment_id: assignmentId,
        p_identity_confirmed: true,
        p_whatsapp_sender_phone: "5596999999999",
        p_approved_minutes: 720,
        p_actual_starts_at: "2026-09-20T11:00:00.000Z",
        p_actual_ends_at: "2026-09-20T23:00:00.000Z",
      }),
    );
    expect(revalidatePath).toHaveBeenCalledWith("/coordenacao/estagio/pendencias");
  });
  it.each<Record<string, string>>([
    { identityConfirmed: "" },
    { decision: "devolvida" },
    { approvedHours: "10" },
    { actualEndsAt: "2099-09-20T20:00" },
    { whatsappSenderPhone: "1234" },
    { assignmentId: "invalido" },
  ])("recusa dados inválidos antes de gravar: %j", async (changes) => {
    expect(await reviewEvaluation(form(changes))).toHaveProperty("error");
    expect(rpc).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
  it("preserva o erro da operação combinada sem chamar revisão separada", async () => {
    rpc.mockResolvedValue({ error: { message: "Saída antecipada exige justificativa" } });
    expect(await reviewEvaluation(form())).toHaveProperty("error");
    expect(rpc).toHaveBeenCalledOnce();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
  it("mantém liberação simples e devolução sem lançar horas", async () => {
    const release = form();
    release.delete("homologate");
    expect(await reviewEvaluation(release)).toEqual({ success: true });
    expect(rpc).toHaveBeenLastCalledWith(
      "internship_review_evaluation_with_whatsapp",
      expect.objectContaining({ p_decision: "liberada" }),
    );
    const giveBack = form({ decision: "devolvida", note: "Corrigir a identificação do plantão" });
    giveBack.delete("homologate");
    giveBack.delete("identityConfirmed");
    giveBack.delete("whatsappSenderPhone");
    expect(await reviewEvaluation(giveBack)).toEqual({ success: true });
    expect(rpc).toHaveBeenLastCalledWith(
      "internship_review_evaluation_with_whatsapp",
      expect.objectContaining({ p_decision: "devolvida", p_identity_confirmed: false }),
    );
  });
});
