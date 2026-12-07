// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn(), refresh: vi.fn() }));
vi.mock("@/modules/identity/presentation/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => ({ rpc: mocks.rpc }),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.refresh }));
import { endModalityLimit, saveInternshipActivity } from "./activityCatalogActions";

function form() {
  const input = new FormData();
  Object.entries({
    programId: "11111111-1111-4111-8111-111111111111",
    name: "Apoio ao CFSD",
    trainingAxis: "lideranca",
    hours: "12",
    minutes: "0",
    active: "on",
  }).forEach(([key, value]) => input.set(key, value));
  return input;
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ role: "coordenacao", active: true });
  mocks.rpc.mockResolvedValue({ data: "new-id", error: null });
});
it.each([
  null,
  { role: "coordenacao", active: false },
  { role: "aluno", active: true },
  { role: "aluno", active: true, canManageInternship: true },
  { role: "secretaria", active: true },
  { role: "instrutor", active: true },
])("bloqueia um perfil sem autoridade curricular: %j", async (session) => {
  mocks.session.mockResolvedValue(session);
  expect((await saveInternshipActivity(form())).error).toContain("Coordenação");
  expect((await endModalityLimit(form())).error).toContain("Coordenação");
  expect(mocks.rpc).not.toHaveBeenCalled();
});

const limitId = "cccccccc-dddd-4aaa-8bbb-111111111111";
function endForm(id = limitId, reason = "  Determinação administrativa da Coordenação.  ") {
  const data = new FormData();
  data.set("limitId", id);
  data.set("reason", reason);
  return data;
}

it.each([
  ["inválido", "Determinação da Coordenação."],
  [limitId, "  curto  "],
  [limitId, "a".repeat(501)],
])("exige uma restrição válida e justificativa adequada", async (id, reason) => {
  expect((await endModalityLimit(endForm(id, reason))).error).toBeTruthy();
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("encerra pela função auditada e atualiza o catálogo e o planejamento", async () => {
  mocks.rpc.mockResolvedValue({ data: limitId, error: null });
  expect((await endModalityLimit(endForm())).success).toBeTruthy();
  expect(mocks.rpc).toHaveBeenCalledWith("internship_end_modality_limit", {
    p_limit_id: limitId,
    p_reason: "Determinação administrativa da Coordenação.",
  });
  expect(mocks.refresh.mock.calls).toEqual([
    ["/coordenacao/estagio/modalidades"],
    ["/coordenacao/estagio"],
  ]);
});

it.each([
  { data: null, error: { code: "42501" } },
  { data: "outro", error: null },
])("exibe falha quando o encerramento não foi confirmado", async (result) => {
  mocks.rpc.mockResolvedValue(result);
  expect((await endModalityLimit(endForm())).error).toBeTruthy();
  expect(mocks.refresh).not.toHaveBeenCalled();
});
it("recusa o formulário inválido antes de acessar o banco", async () => {
  const input = form();
  input.set("trainingAxis", "outra");
  expect((await saveInternshipActivity(input)).error).toBeTruthy();
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("grava apenas a modalidade e atualiza somente a página do catálogo", async () => {
  expect(await saveInternshipActivity(form())).toEqual({ success: "Modalidade cadastrada." });
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
  expect(mocks.rpc).toHaveBeenCalledWith(
    "internship_save_activity_type",
    expect.objectContaining({
      p_training_axis: "lideranca",
      p_default_minutes: 720,
      p_id: null,
    }),
  );
  expect(mocks.refresh).toHaveBeenCalledTimes(1);
  expect(mocks.refresh).toHaveBeenCalledWith("/coordenacao/estagio/modalidades");
});
it.each([
  ["23505", "Já existe"],
  ["40001", "mudou"],
  ["42501", "Sem acesso"],
  ["23514", "Modalidade usada"],
  ["500", "Não foi possível"],
])("não informa sucesso se a transação falhar: %s", async (code, message) => {
  mocks.rpc.mockResolvedValue({ error: { code, message } });
  expect((await saveInternshipActivity(form())).error).toContain(message);
  expect(mocks.refresh).not.toHaveBeenCalled();
});
