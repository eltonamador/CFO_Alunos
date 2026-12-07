import { beforeEach, expect, it, vi } from "vitest";
import { decideInternshipChangeAction, requestInternshipPairSwapAction } from "./changeApprovalActions";
import { getSession } from "@/modules/identity/presentation/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type * as ChangeReviewGuard from "../infrastructure/changeReviewGuard";
import { validateChangeBeforeWrite } from "../infrastructure/changeReviewGuard";
import { revalidatePath } from "next/cache";

vi.mock("@/modules/identity/presentation/session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("../infrastructure/changeReviewGuard", async importOriginal => ({
  ...await importOriginal<typeof ChangeReviewGuard>(), validateChangeBeforeWrite: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn((path: string) => { throw new Error(`redirect:${path}`); }) }));

const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
function decision(value: string, note = "") {
  const form = new FormData();
  form.set("requestId", requestId);
  form.set("decision", value);
  form.set("note", note);
  return form;
}
beforeEach(() => { vi.clearAllMocks(); vi.mocked(validateChangeBeforeWrite).mockResolvedValue(null); });

it("impede que a administração delegada homologue uma troca", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "aluno", canManageInternship: true } as Awaited<ReturnType<typeof getSession>>);
  await expect(decideInternshipChangeAction(decision("homologar"))).rejects.toThrow("Somente a Coordenação");
  expect(createSupabaseServerClient).not.toHaveBeenCalled();
});

it("exige motivo ao recusar e envia homologação somente com perfil de Coordenação", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<ReturnType<typeof getSession>>);
  const rpc = vi.fn().mockResolvedValue({ error: null });
  const maybeSingle = vi.fn().mockResolvedValue({ data: { id: requestId, change_type: "substituicao", status: "pendente", assignment_id: "assignment", new_student_id: "new" } });
  const from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }));
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc, from } as unknown as ReturnType<typeof createSupabaseServerClient>);
  await expect(decideInternshipChangeAction(decision("recusar", "não"))).rejects.toThrow("decisao_invalida");
  expect(rpc).not.toHaveBeenCalled();
  await expect(decideInternshipChangeAction(decision("homologar"))).rejects.toThrow("troca_homologada");
  expect(rpc).toHaveBeenCalledWith("internship_decide_change", {
    p_request_id: requestId,
    p_approve: true,
    p_note: null,
  });
});

it("leva a permuta homologada para a etapa dos PDFs afetados", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<ReturnType<typeof getSession>>);
  const maybeSingle = vi.fn().mockResolvedValue({ data: { id: requestId, change_type: "permuta", status: "pendente", assignment_id: "assignment", other_assignment_id: "other" } });
  const from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }));
  const rpc = vi.fn().mockResolvedValue({ error: null });
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc, from } as unknown as ReturnType<typeof createSupabaseServerClient>);
  await expect(decideInternshipChangeAction(decision("homologar"))).rejects.toThrow(
    `/coordenacao/estagio/permuta/${requestId}`,
  );
  expect(revalidatePath).toHaveBeenCalledWith(`/coordenacao/estagio/permuta/${requestId}`);
});

function pairSwap() {
  const form = new FormData();
  form.set("firstAssignmentId", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  form.set("secondAssignmentId", "cccccccc-cccc-4ccc-8ccc-cccccccccccc");
  form.set("shiftDate", "2026-10-11");
  form.set("reason", "Permuta consensual entre GBM e guarda-vida.");
  return form;
}

it("encaminha permuta GBM/GV à validação atômica sem exigir cargas iguais", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "aluno", canManageInternship: true } as Awaited<ReturnType<typeof getSession>>);
  const rpc = vi.fn().mockResolvedValue({ data: requestId, error: null });
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as unknown as ReturnType<typeof createSupabaseServerClient>);
  await expect(requestInternshipPairSwapAction(pairSwap())).rejects.toThrow(`/coordenacao/estagio/permuta/${requestId}`);
  expect(rpc).toHaveBeenCalledWith("internship_request_pair_swap", {
    p_first_assignment_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    p_second_assignment_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    p_reason: "Permuta consensual entre GBM e guarda-vida.",
  });
});

it("não permite que aluno sem delegação proponha permuta", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "aluno" } as Awaited<ReturnType<typeof getSession>>);
  await expect(requestInternshipPairSwapAction(pairSwap())).rejects.toThrow("Acesso restrito");
  expect(createSupabaseServerClient).not.toHaveBeenCalled();
});

it("preserva o dia e informa quando o banco recusa proposta", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<ReturnType<typeof getSession>>);
  const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: "23514" } });
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as unknown as ReturnType<typeof createSupabaseServerClient>);
  await expect(requestInternshipPairSwapAction(pairSwap())).rejects.toThrow("inicio=2026-10-11&fim=2026-10-11&resultado=permuta_falhou");
});


it.each(["analise_bloqueada", "analise_desatualizada", "analise_incompleta", "analise_justificativa"] as const)("não grava permuta quando a revalidação retorna %s", async failure => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "aluno", canManageInternship: true } as Awaited<ReturnType<typeof getSession>>);
  vi.mocked(validateChangeBeforeWrite).mockResolvedValue(failure);
  const rpc = vi.fn();
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as unknown as ReturnType<typeof createSupabaseServerClient>);
  await expect(requestInternshipPairSwapAction(pairSwap())).rejects.toThrow(failure);
  expect(rpc).not.toHaveBeenCalled();
});

it("não homologa quando a análise muda depois de apresentada", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<ReturnType<typeof getSession>>);
  const rpc = vi.fn();
  const maybeSingle = vi.fn().mockResolvedValue({ data: { id: requestId, change_type: "troca", status: "pendente", assignment_id: "source", new_student_id: "target", impediment_until: "2026-10-25" } });
  const from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }));
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc, from } as unknown as ReturnType<typeof createSupabaseServerClient>);
  vi.mocked(validateChangeBeforeWrite).mockResolvedValue("analise_desatualizada");
  await expect(decideInternshipChangeAction(decision("homologar", "Necessidade operacional conferida."))).rejects.toThrow("analise_desatualizada");
  expect(rpc).not.toHaveBeenCalled();
});
