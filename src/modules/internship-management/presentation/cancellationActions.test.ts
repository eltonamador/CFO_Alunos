import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/identity/presentation/session";
import { loadScheduleCancellation } from "../infrastructure/scheduleCancellation";
import {
  previewInternshipCancellation,
  requestInternshipCancellation,
} from "./cancellationActions";
import type { CancellationBatch, CancellationPeriod } from "../domain/scheduleCancellation";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/modules/identity/presentation/session", () => ({ getSession: vi.fn() }));
vi.mock("../infrastructure/scheduleCancellation", () => ({ loadScheduleCancellation: vi.fn() }));

const period: CancellationPeriod = {
  programId: "10000000-0000-4000-8000-000000000001",
  start: "2026-10-11",
  end: "2026-10-12",
  service: "praia",
};
const batch: CancellationBatch = {
  programId: period.programId,
  shiftIds: ["20000000-0000-4000-8000-000000000001"],
  assignmentIds: ["30000000-0000-4000-8000-000000000001"],
  expectedShifts: [
    {
      id: "20000000-0000-4000-8000-000000000001",
      starts_at: "2026-10-11T10:00:00-03:00",
      ends_at: "2026-10-11T18:00:00-03:00",
    },
  ],
  reasonKind: "forca_maior",
  reason: "Cancelamento determinado pela administração",
};
const ian = {
  userId: "ian",
  fullName: "Ian Lima",
  active: true,
  role: "aluno",
  studentId: "cadet-ian",
  canManageInternship: true,
} as Awaited<ReturnType<typeof getSession>>;
const rpc = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-10-10T15:00:00-03:00"));
  vi.mocked(getSession).mockResolvedValue(ian);
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as unknown as ReturnType<
    typeof createSupabaseServerClient
  >);
  vi.mocked(loadScheduleCancellation).mockResolvedValue({ rows: [], blocked: new Set() });
  rpc.mockResolvedValue({ data: 1, error: null });
});
afterEach(() => vi.restoreAllMocks());

describe("ações de cancelamento por administração do estágio", () => {
  it.each([ian, { active: true, role: "coordenacao" }])(
    "permite conferir e cancelar com administração ativa (%j)",
    async (session) => {
      vi.mocked(getSession).mockResolvedValue(session as Awaited<ReturnType<typeof getSession>>);
      expect(await previewInternshipCancellation(period)).toMatchObject({ preview: { rows: [] } });
      expect(await requestInternshipCancellation(batch)).toEqual({ requestId: 1 });
      expect(loadScheduleCancellation).toHaveBeenCalledOnce();
      expect(rpc).toHaveBeenCalledOnce();
    },
  );
  it.each([
    null,
    { active: true, role: "aluno", fullName: "Ian Lima" },
    { active: true, role: "aluno", canManageInternship: false },
    { active: false, role: "aluno", canManageInternship: true },
    { active: false, role: "coordenacao" },
    { active: true, role: "secretaria", canManageInternship: true },
    { active: true, role: "instrutor", canManageInternship: true },
  ])("nega prévia e cancelamento sem delegação ativa (%j)", async (session) => {
    vi.mocked(getSession).mockResolvedValue(session as Awaited<ReturnType<typeof getSession>>);
    expect(await previewInternshipCancellation(period)).toHaveProperty(
      "error",
      "Acesso restrito à administração do estágio.",
    );
    expect(await requestInternshipCancellation(batch)).toHaveProperty(
      "error",
      "Acesso restrito à administração do estágio.",
    );
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(loadScheduleCancellation).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
  it.each([
    { start: "inválida", end: "inválida" },
    { start: "2026-10-20", end: "2026-10-10" },
    { start: "2026-10-01", end: "2026-11-01" },
  ])("recusa datas inválidas antes de consultar (%j)", async (dates) => {
    expect(await previewInternshipCancellation({ ...period, ...dates })).toHaveProperty("error");
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });
  it("retorna falha de leitura sem cancelar ou revalidar", async () => {
    vi.mocked(loadScheduleCancellation).mockRejectedValue(
      new Error("Falha em registros protegidos"),
    );
    expect(await previewInternshipCancellation(period)).toHaveProperty("error");
    expect(rpc).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
  it("envia o estado conferido ao banco para rejeitar uma prévia obsoleta", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "40001", message: "A escala mudou. Atualize a prévia." },
    });
    expect(await requestInternshipCancellation({ ...batch, reason: ` ${batch.reason} ` })).toEqual({
      error: "A escala mudou. Atualize a prévia.",
    });
    expect(rpc).toHaveBeenCalledWith("internship_request_cancellation_batch", {
      p_program_id: batch.programId,
      p_shift_ids: batch.shiftIds,
      p_assignment_ids: batch.assignmentIds,
      p_expected_shifts: batch.expectedShifts,
      p_reason_kind: "forca_maior",
      p_reason: batch.reason,
    });
    expect(loadScheduleCancellation).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
  it.each([
    { shiftIds: [] },
    { assignmentIds: [] },
    { expectedShifts: [] },
    { reason: "   " },
    { assignmentIds: [batch.assignmentIds[0]!, batch.assignmentIds[0]!] },
  ])("não chama o banco com lote inválido (%j)", async (change) => {
    expect(await requestInternshipCancellation({ ...batch, ...change })).toHaveProperty("error");
    expect(rpc).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
  it.each(["23514", "42501"])(
    "preserva bloqueio de domínio/permissão do banco (%s)",
    async (code) => {
      rpc.mockResolvedValue({
        data: null,
        error: { code, message: "Cancelamento bloqueado pelo banco." },
      });
      expect(await requestInternshipCancellation(batch)).toEqual({
        error: "Cancelamento bloqueado pelo banco.",
      });
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );
  it("não expõe detalhes internos de uma falha do banco", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "XX000", message: "Detalhes internos da consulta" },
    });
    expect(await requestInternshipCancellation(batch)).toEqual({
      error: "Não foi possível solicitar o cancelamento. Confira novamente a escala.",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
  it("revalida as agendas e painéis somente após confirmação de cancelamento", async () => {
    rpc.mockResolvedValue({ data: 3, error: null });
    expect(await requestInternshipCancellation(batch)).toEqual({ requestId: 3 });
    const paths = vi.mocked(revalidatePath).mock.calls.map(([path]) => path);
    expect(paths).toEqual(
      expect.arrayContaining([
        "/coordenacao/estagio/agenda",
        "/coordenacao/estagio/semana",
        "/coordenacao/estagio/pendencias",
        "/aluno/estagio",
        "/aluno",
        "/coordenacao",
        "/instrutor",
        "/secretaria",
      ]),
    );
    expect(new Set(paths).size).toBe(paths.length);
  });
});
