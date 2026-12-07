import { beforeEach, expect, it, vi } from "vitest";
import { getSession } from "@/modules/identity/presentation/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type * as ChangeReviewGuard from "../infrastructure/changeReviewGuard";
import { validateChangeBeforeWrite } from "../infrastructure/changeReviewGuard";
import {
  replaceInternshipCadetFromAgendaAction,
  substituteInternshipAssignmentAction,
} from "./actions";

vi.mock("@/modules/identity/presentation/session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("../infrastructure/changeReviewGuard", async (importOriginal) => ({
  ...(await importOriginal<typeof ChangeReviewGuard>()),
  validateChangeBeforeWrite: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));

const rpc = vi.fn();
const assignmentId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const studentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const newStudentId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const note = "Necessidade operacional conferida pela Coordenação.";
function form() {
  const result = new FormData();
  for (const [key, value] of Object.entries({
    assignmentId,
    studentId,
    newStudentId,
    reason: "Ajuste operacional",
    reasonDetails: "Compromisso eleitoral",
    reasonKind: "outro",
    shiftDate: "2026-10-25",
    impedimentUntil: "2026-10-25",
    modality: "guarda_vida",
    analysisNote: note,
    impactFingerprint: "conferido",
  }))
    result.set(key, value);
  return result;
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSession).mockResolvedValue({
    active: true,
    role: "aluno",
    canManageInternship: true,
  } as Awaited<ReturnType<typeof getSession>>);
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as unknown as ReturnType<
    typeof createSupabaseServerClient
  >);
  vi.mocked(validateChangeBeforeWrite).mockResolvedValue(null);
  rpc.mockResolvedValue({ data: "request", error: null });
});

it.each([substituteInternshipAssignmentAction, replaceInternshipCadetFromAgendaAction])(
  "impede gravação com análise desatualizada",
  async (action) => {
    vi.mocked(validateChangeBeforeWrite).mockResolvedValue("analise_desatualizada");
    await expect(action(form())).rejects.toThrow("analise_desatualizada");
    expect(rpc).not.toHaveBeenCalled();
  },
);

it.each([
  [substituteInternshipAssignmentAction, "reason", "movimentacao_invalida"],
  [replaceInternshipCadetFromAgendaAction, "reasonDetails", "troca_invalida"],
] as const)(
  "a justificativa não substitui o motivo obrigatório",
  async (action, field, failure) => {
    const input = form();
    input.set(field, "");
    await expect(action(input)).rejects.toThrow(failure);
    expect(rpc).not.toHaveBeenCalled();
  },
);

it("Ian envia apenas solicitação e preserva a justificativa operacional", async () => {
  await expect(replaceInternshipCadetFromAgendaAction(form())).rejects.toThrow("troca_solicitada");
  expect(rpc).toHaveBeenCalledOnce();
  expect(rpc).toHaveBeenCalledWith("internship_request_change", {
    p_assignment_id: assignmentId,
    p_new_student_id: newStudentId,
    p_change_type: "troca",
    p_reason_kind: "outro",
    p_reason_details: `Compromisso eleitoral | Justificativa dos alertas: ${note}`,
    p_impediment_until: "2026-10-25",
  });
});

it("substituição direta também exige revalidação e preserva justificativa", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<
    ReturnType<typeof getSession>
  >);
  await expect(substituteInternshipAssignmentAction(form())).rejects.toThrow("cadete_substituido");
  expect(validateChangeBeforeWrite).toHaveBeenCalledWith(
    expect.anything(),
    { assignmentId, newStudentId },
    expect.any(FormData),
  );
  expect(rpc).toHaveBeenCalledOnce();
  expect(rpc).toHaveBeenCalledWith("internship_substitute_assignment", {
    p_assignment_id: assignmentId,
    p_new_student_id: newStudentId,
    p_reason: `Ajuste operacional | Justificativa dos alertas: ${note}`,
  });
});

it("saúde admite motivo operacional vazio mas mantém a justificativa sem diagnóstico", async () => {
  const input = form();
  input.set("reasonKind", "saude");
  input.set("reasonDetails", "");
  await expect(replaceInternshipCadetFromAgendaAction(input)).rejects.toThrow("troca_solicitada");
  expect(rpc).toHaveBeenCalledWith(
    "internship_request_change",
    expect.objectContaining({
      p_reason_details: `Justificativa dos alertas: ${note}`,
    }),
  );
});

it("recusa motivo combinado acima do limite sem truncar a justificativa", async () => {
  const input = form();
  input.set("reasonDetails", "x".repeat(400));
  await expect(replaceInternshipCadetFromAgendaAction(input)).rejects.toThrow("troca_invalida");
  expect(rpc).not.toHaveBeenCalled();
});
