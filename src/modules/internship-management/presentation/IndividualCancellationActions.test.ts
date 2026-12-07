import { beforeEach, expect, it, vi } from "vitest";
import { getSession } from "@/modules/identity/presentation/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  requestIndividualInternshipCancellation,
  decideInternshipCancellationAction,
  dispenseInternshipAssignment,
} from "./cancellationActions";
vi.mock("@/modules/identity/presentation/session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const input = {
  assignmentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  expectedStudentId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  expectedStartsAt: "2026-10-18T10:00:00-03:00",
  expectedEndsAt: "2026-10-18T18:00:00-03:00",
  reasonKind: "forca_maior" as const,
  reason: "Determinação da Coordenação",
};
const rpc = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as unknown as ReturnType<
    typeof createSupabaseServerClient
  >);
});
it.each([
  null,
  { role: "aluno", active: true },
  { role: "aluno", active: false, canManageInternship: true },
  { role: "instrutor", active: true },
])("bloqueia solicitação sem delegação ativa: %s", async (session) => {
  vi.mocked(getSession).mockResolvedValue(session as Awaited<ReturnType<typeof getSession>>);
  expect(await requestIndividualInternshipCancellation(input)).toHaveProperty("error");
  expect(rpc).not.toHaveBeenCalled();
});
it("Ian solicita pela RPC de aprovação, sem chamar cancelamento direto", async () => {
  vi.mocked(getSession).mockResolvedValue({
    role: "aluno",
    active: true,
    canManageInternship: true,
  } as Awaited<ReturnType<typeof getSession>>);
  rpc.mockResolvedValue({ data: "request", error: null });
  expect(await requestIndividualInternshipCancellation(input)).toEqual({ requestId: "request" });
  expect(rpc).toHaveBeenCalledOnce();
  expect(rpc).toHaveBeenCalledWith("internship_request_individual_cancellation", {
    p_assignment_id: input.assignmentId,
    p_expected_student_id: input.expectedStudentId,
    p_expected_starts_at: input.expectedStartsAt,
    p_expected_ends_at: input.expectedEndsAt,
    p_reason_kind: input.reasonKind,
    p_reason: input.reason,
  });
});
it("não envia motivo vazio e mostra duplicidade", async () => {
  vi.mocked(getSession).mockResolvedValue({ role: "coordenacao", active: true } as Awaited<
    ReturnType<typeof getSession>
  >);
  expect(await requestIndividualInternshipCancellation({ ...input, reason: " " })).toHaveProperty(
    "error",
  );
  expect(rpc).not.toHaveBeenCalled();
  rpc.mockResolvedValue({ error: { code: "23505", message: "Já existe uma alteração pendente" } });
  expect(await requestIndividualInternshipCancellation(input)).toEqual({
    error: "Já existe uma alteração pendente",
  });
});
it("a delegação não permite homologar", async () => {
  vi.mocked(getSession).mockResolvedValue({
    role: "aluno",
    active: true,
    canManageInternship: true,
  } as Awaited<ReturnType<typeof getSession>>);
  await expect(decideInternshipCancellationAction(new FormData())).rejects.toThrow(
    "Somente a Coordenação",
  );
  expect(rpc).not.toHaveBeenCalled();
});

it.each([
  null,
  { role: "aluno", active: true, canManageInternship: true },
  { role: "coordenacao", active: false },
])("somente Coordenação ativa registra dispensa: %s", async (session) => {
  vi.mocked(getSession).mockResolvedValue(session as Awaited<ReturnType<typeof getSession>>);
  expect(await dispenseInternshipAssignment(input.assignmentId)).toHaveProperty("error");
  expect(rpc).not.toHaveBeenCalled();
});

it("chama RPC exclusiva da Coordenação para dispensar a participação", async () => {
  vi.mocked(getSession).mockResolvedValue({ role: "coordenacao", active: true } as Awaited<
    ReturnType<typeof getSession>
  >);
  rpc.mockResolvedValue({ data: input.assignmentId, error: null });
  expect(await dispenseInternshipAssignment(input.assignmentId)).toEqual({ success: true });
  expect(rpc).toHaveBeenCalledWith("internship_dispense_assignment", {
    p_assignment_id: input.assignmentId,
  });
});
