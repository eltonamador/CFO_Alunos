// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn(), refresh: vi.fn() }));
vi.mock("@/modules/identity/presentation/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => ({ rpc: mocks.rpc }),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.refresh }));
import { createCfsdActivity, createCfsdTurn, decideCfsdTurn, homologateCfsd } from "./cfsdActions";
const id = "11111111-1111-4111-8111-111111111111";
const form = (values: Record<string, string>) => {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
};
const activity = () =>
  form({
    programId: id,
    requestId: id,
    title: "Semana Zero T5",
    location: "Academia",
    startsOn: "2026-10-26",
    endsOn: "2026-10-31",
    documentReference: "Ordem 123",
    supervisor: "Cap. Exemplo",
  });
const turn = () =>
  form({
    activityId: id,
    requestId: id,
    startsAt: "2026-10-26T18:00",
    endsAt: "2026-10-27T06:00",
    mission: "Apoio ao CFSD",
    studentIds: id,
  });
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ active: true, role: "coordenacao" });
  mocks.rpc.mockResolvedValue({ data: id, error: null });
});
it.each([
  null,
  { active: false, role: "coordenacao" },
  { active: true, role: "aluno", canManageInternship: true },
  { active: true, role: "secretaria" },
  { active: true, role: "instrutor" },
])("limita todas as operações à Coordenação: %j", async (session) => {
  mocks.session.mockResolvedValue(session);
  for (const action of [createCfsdActivity, createCfsdTurn, decideCfsdTurn, homologateCfsd])
    expect((await action(new FormData())).error).toContain("Coordenação");
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("cadastro da atividade chama somente sua operação, sem publicar turnos", async () => {
  expect((await createCfsdActivity(activity())).success).toBeTruthy();
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
  expect(mocks.rpc).toHaveBeenCalledWith(
    "internship_cfsd_create_activity",
    expect.objectContaining({ p_program_id: id }),
  );
});
it("a autorização T5 de 12h é explícita e recusa outro período antes de chamar o banco", async () => {
  const data = activity(); data.set("creditPolicy", "cfsd_t5_semana_zero_2026_10_12h");
  expect((await createCfsdActivity(data)).success).toBeTruthy();
  expect(mocks.rpc).toHaveBeenCalledWith("internship_cfsd_t5_create_activity", expect.any(Object));
  mocks.rpc.mockClear(); data.set("startsOn", "2026-10-25");
  expect((await createCfsdActivity(data)).error).toContain("26 a 31");
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("cadastro do turno salva rascunho, sem confirmação automática", async () => {
  expect((await createCfsdTurn(turn())).success).toContain("Rascunho");
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
  expect(mocks.rpc).toHaveBeenCalledWith(
    "internship_cfsd_create_turn",
    expect.objectContaining({ p_student_ids: [id] }),
  );
});
it("bloqueia dados incompletos e publicação sem confirmação", async () => {
  expect((await createCfsdTurn(new FormData())).error).toBeTruthy();
  expect(
    (await decideCfsdTurn(form({ turnId: id, status: "publicado", reason: "Conferido" }))).error,
  ).toBeTruthy();
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("só confirma o novo rascunho depois da conferência expressa", async () => {
  expect(
    (
      await decideCfsdTurn(
        form({ turnId: id, status: "publicado", reason: "Conferido", confirmed: "on" }),
      )
    ).success,
  ).toContain("reservadas");
  expect(mocks.rpc).toHaveBeenCalledWith(
    "internship_cfsd_set_turn_status",
    expect.objectContaining({ p_expected_status: "rascunho" }),
  );
});
it("homologação inclui o registro esperado e atualiza as consultas de estágio", async () => {
  const data = form({
    assignmentId: id,
    expectedRecordId: "",
    attendanceStatus: "integral",
    actualStartsAt: "2026-10-26T18:00",
    actualEndsAt: "2026-10-27T06:00",
    approvedHours: "12",
    approvedExtraMinutes: "0",
    supervisorName: "Cap. Exemplo",
    paperReference: "Atesto 123",
  });
  expect((await homologateCfsd(data)).success).toContain("uma única vez");
  expect(mocks.rpc).toHaveBeenCalledWith(
    "internship_cfsd_homologate",
    expect.objectContaining({ p_expected_record_id: null, p_approved_minutes: 720 }),
  );
  expect(mocks.refresh).toHaveBeenCalledWith("/aluno/estagio");
});
it.each(["23514", "40001", "23505"])(
  "preserva a mensagem de bloqueio do banco: %s",
  async (code) => {
    mocks.rpc.mockResolvedValue({ error: { code, message: "Bloqueio específico" } });
    expect((await createCfsdTurn(turn())).error).toBe("Bloqueio específico");
    expect(mocks.refresh).not.toHaveBeenCalled();
  },
);
