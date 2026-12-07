// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn(), refresh: vi.fn() }));
vi.mock("@/modules/identity/presentation/session", () => ({ getSession: mocks.session }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => ({ rpc: mocks.rpc }),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.refresh }));
import { linkCfsdAbm, decideCfsdAbm, homologateCfsdAbm } from "./cfsdAbmActions";
const id = "11111111-1111-4111-8111-111111111111";
function linkForm() {
  const data = new FormData();
  Object.entries({
    activityId: id,
    requestId: id,
    sourceId: id,
    sourceFunction: "Apoio ao Dia ao 1º Ano",
    reason: "Mesma atividade do apoio ao CFSD T5, função original preservada.",
    confirmed: "on",
    sourceSnapshot: JSON.stringify({
      assignmentId: id,
      rosterId: id,
      studentId: id,
      classId: id,
      roleId: id,
      date: "2026-10-26",
      roleCode: "apoio_1",
      status: "confirmada",
      rosterStatus: "publicada",
      start: "2026-10-26T09:00:00+00:00",
      end: "2026-10-27T09:00:00+00:00",
    }),
  }).forEach(([key, value]) => data.set(key, value));
  return data;
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ role: "coordenacao", active: true });
  mocks.rpc.mockResolvedValue({ data: id, error: null });
});
it.each([
  null,
  { role: "coordenacao", active: false },
  { role: "aluno", active: true, canManageInternship: true },
  { role: "secretaria", active: true },
  { role: "instrutor", active: true },
])("recusa todas as escritas fora da Coordenação global: %j", async (profile) => {
  mocks.session.mockResolvedValue(profile);
  for (const action of [linkCfsdAbm, decideCfsdAbm, homologateCfsdAbm])
    expect((await action(new FormData())).error).toContain("Coordenação");
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("cadastra somente o vínculo em rascunho e não chama operação de escala ou execução", async () => {
  expect((await linkCfsdAbm(linkForm())).success).toContain("rascunho");
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
  expect(mocks.rpc).toHaveBeenCalledWith(
    "internship_cfsd_abm_link",
    expect.objectContaining({
      p_duty_assignment_id: id,
      p_confirmed: true,
    }),
  );
});
it("bloqueia dados incompletos e repassa alteração de fonte sem revalidar páginas", async () => {
  expect((await linkCfsdAbm(new FormData())).error).toBeTruthy();
  expect(mocks.rpc).not.toHaveBeenCalled();
  mocks.rpc.mockResolvedValue({ error: { code: "40001", message: "A fonte ABM mudou." } });
  expect((await linkCfsdAbm(linkForm())).error).toBe("A fonte ABM mudou.");
  expect(mocks.refresh).not.toHaveBeenCalled();
});
it("a confirmação chama apenas o enquadramento e não publica outro serviço", async () => {
  const form = new FormData();
  Object.entries({
    linkId: id,
    status: "confirmado",
    reason: "Fonte conferida e preservada.",
    confirmed: "on",
  }).forEach(([key, value]) => form.set(key, value));
  expect((await decideCfsdAbm(form)).success).toContain("sem nova escala");
  expect(mocks.rpc).toHaveBeenCalledWith(
    "internship_cfsd_abm_decide",
    expect.objectContaining({ p_status: "confirmado" }),
  );
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
});
