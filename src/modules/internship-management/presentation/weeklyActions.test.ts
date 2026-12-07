import { beforeEach, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import { getSession } from "@/modules/identity/presentation/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { previewInternshipWeek, publishInternshipWeek } from "./weeklyActions";
import { loadWeeklyContext } from "../infrastructure/weeklyContext";
import { hamiltonPreviewAuthorization } from "../domain/previewRestException";
vi.mock("../infrastructure/weeklyContext", () => ({ loadWeeklyContext: vi.fn() }));
const fingerprint = "a".repeat(64);
beforeEach(() => vi.clearAllMocks());
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/modules/identity/presentation/session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
it.each([
  { active: true, role: "aluno", canManageInternship: false },
  { active: false, role: "coordenacao" },
  { active: true, role: "instrutor" },
])("não permite publicação sem autorização: %o", async (session) => {
  vi.mocked(getSession).mockResolvedValue(session as Awaited<ReturnType<typeof getSession>>);
  expect(await publishInternshipWeek({} as never)).toHaveProperty(
    "error",
    "Acesso restrito à administração do estágio.",
  );
  expect(createSupabaseServerClient).not.toHaveBeenCalled();
});
it("publicação nova usa validação atômica geral, sem recriar a exceção histórica de 28h", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<
    ReturnType<typeof getSession>
  >);
  const rpc = vi.fn().mockResolvedValue({ data: ["shift"], error: null });
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as never);
  const { programId, studentId, siteId, date, templateCode } = hamiltonPreviewAuthorization;
  const input = {
    programId,
    weekStart: "2026-10-12",
    planningFingerprint: fingerprint, requestId: "11111111-1111-4111-8111-111111111111",
    lines: [{ studentId, siteId, date, templateCode, supervisorName: "" }],
  };
  expect(await publishInternshipWeek(input)).toEqual({ count: 1 });
  expect(rpc).toHaveBeenCalledWith("internship_publish_week_checked", {
    p_program_id: programId,
    p_week_start: input.weekStart,
    p_request_id: input.requestId,
    p_expected_fingerprint: fingerprint,
    p_lines: input.lines,
  });
  expect(loadWeeklyContext).not.toHaveBeenCalled();
});
it("preserva recusa de descanso/conflito retornada pelo banco", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<
    ReturnType<typeof getSession>
  >);
  const rpc = vi.fn().mockResolvedValue({
    data: null,
    error: { code: "23514", message: "Descanso inferior a 24 horas" },
  });
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as never);
  const { programId, studentId, siteId, date, templateCode } = hamiltonPreviewAuthorization;
  expect(
    await publishInternshipWeek({
      programId,
      weekStart: "2026-10-12",
      planningFingerprint: fingerprint, requestId: "11111111-1111-4111-8111-111111111111",
      lines: [{ studentId, siteId, date, templateCode, supervisorName: "" }],
    }),
  ).toEqual({ error: "Descanso inferior a 24 horas" });
  expect(revalidatePath).not.toHaveBeenCalled();
});
it.each([
  { active: true, role: "coordenacao" },
  { active: true, role: "aluno", canManageInternship: true },
])(
  "permite prévia conjunta à Coordenação e ao escalante autorizado sem publicar: %o",
  async (session) => {
    vi.mocked(getSession).mockResolvedValue(session as Awaited<ReturnType<typeof getSession>>);
    const rpc = vi.fn();
    vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as never);
    const context = {
      timezone: "America/Belem",
      cadets: [],
      slots: [],
      assignments: [],
      commitments: [],
    };
    vi.mocked(loadWeeklyContext).mockResolvedValue(context);
    const uuid = "11111111-1111-4111-8111-111111111111";
    expect(
      await previewInternshipWeek({
        programId: uuid,
        weekStart: "2026-10-12",
        siteIds: [uuid],
        templateCodes: ["DU-USB-12"],
        lifeguard: true,
      }),
    ).toEqual({ context });
    expect(loadWeeklyContext).toHaveBeenCalledOnce();
    expect(rpc).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  },
);
it.each([
  { active: true, role: "aluno", canManageInternship: false },
  { active: false, role: "coordenacao" },
  { active: true, role: "instrutor" },
])("recusa a prévia geral sem autorização: %o", async (session) => {
  vi.mocked(getSession).mockResolvedValue(session as Awaited<ReturnType<typeof getSession>>);
  const uuid = "11111111-1111-4111-8111-111111111111";
  expect(
    await previewInternshipWeek({
      programId: uuid,
      weekStart: "2026-10-12",
      siteIds: [uuid],
      templateCodes: ["DU-USB-12"],
      lifeguard: true,
    }),
  ).toEqual({ error: "Acesso restrito à administração do estágio." });
  expect(loadWeeklyContext).not.toHaveBeenCalled();
  expect(createSupabaseServerClient).not.toHaveBeenCalled();
});
it("atualiza também as telas iniciais após publicar uma escala", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<
    ReturnType<typeof getSession>
  >);
  const rpc = vi.fn().mockResolvedValue({ data: ["shift"], error: null });
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as unknown as ReturnType<
    typeof createSupabaseServerClient
  >);
  const uuid = "11111111-1111-4111-8111-111111111111";
  expect(
    await publishInternshipWeek({
      programId: uuid,
      planningFingerprint: fingerprint, requestId: uuid,
      weekStart: "2026-09-21",
      lines: [
        {
          date: "2026-09-26",
          templateCode: "SAB-USB-M12",
          siteId: uuid,
          studentId: uuid,
          supervisorName: "",
        },
      ],
    }),
  ).toEqual({ count: 1 });
  for (const path of ["/aluno", "/coordenacao", "/instrutor", "/secretaria"])
    expect(revalidatePath).toHaveBeenCalledWith(path);
});

it("prévia por intervalo aceita Ian e mantém compromissos anteriores ao dia 20", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "aluno", canManageInternship: true } as Awaited<ReturnType<typeof getSession>>);
  const rpc = vi.fn();
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as never);
  const assignments = [{ studentId: "cadete", startsAt: "2026-10-19T21:00:00Z", endsAt: "2026-10-20T09:00:00Z", plannedMinutes: 720, approvedMinutes: null, active: true }];
  vi.mocked(loadWeeklyContext).mockResolvedValue({
    timezone: "America/Belem", cadets: [], assignments, commitments: assignments,
    slots: ["2026-10-19", "2026-10-20", "2026-10-25"].map((date) => ({
      id: date, date, siteId: "gbm", siteName: "1º GBM", templateCode: "DU-USB-12",
      startsAt: `${date}T21:00:00Z`, endsAt: `${date}T23:00:00Z`, blocked: {},
    })),
  });
  const uuid = "11111111-1111-4111-8111-111111111111";
  const result = await previewInternshipWeek({ programId: uuid, weekStart: "2026-10-19", siteIds: [uuid], templateCodes: ["DU-USB-12"], lifeguard: false, dateRange: { startsOn: "2026-10-20", endsOn: "2026-10-25" } });
  expect(result.context?.slots.map((slot) => slot.date)).toEqual(["2026-10-20", "2026-10-25"]);
  expect(result.context?.assignments).toEqual(assignments);
  expect(result.context?.commitments).toEqual(assignments);
  expect(rpc).not.toHaveBeenCalled();
});
it.each(["2026-10-19", "2026-10-26"])("recusa publicação de plantão fora do intervalo: %s", async (date) => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "aluno", canManageInternship: true } as Awaited<ReturnType<typeof getSession>>);
  const uuid = "11111111-1111-4111-8111-111111111111";
  const result = await publishInternshipWeek({ programId: uuid, weekStart: "2026-10-19", planningFingerprint: fingerprint, requestId: uuid, dateRange: { startsOn: "2026-10-20", endsOn: "2026-10-25" }, lines: [{ date, templateCode: "DU-USB-12", studentId: uuid, siteId: uuid, supervisorName: "" }] });
  expect(result).toEqual({ error: "Há plantões fora do intervalo escolhido. Gere a prévia novamente." });
  expect(createSupabaseServerClient).not.toHaveBeenCalled();
});
it("recusa intervalo que atravessa semanas antes de consultar o banco", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<ReturnType<typeof getSession>>);
  const uuid = "11111111-1111-4111-8111-111111111111";
  const result = await previewInternshipWeek({ programId: uuid, weekStart: "2026-10-19", siteIds: [], templateCodes: [], lifeguard: true, dateRange: { startsOn: "2026-10-20", endsOn: "2026-10-26" } });
  expect(result.error).toContain("mesma semana");
  expect(createSupabaseServerClient).not.toHaveBeenCalled();
});
it("publica o intervalo válido por uma chamada atômica, mantendo datas e validações existentes", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "aluno", canManageInternship: true } as Awaited<ReturnType<typeof getSession>>);
  const rpc = vi.fn().mockResolvedValue({ data: ["novo"], error: null });
  vi.mocked(createSupabaseServerClient).mockReturnValue({ rpc } as never);
  const uuid = "11111111-1111-4111-8111-111111111111";
  const lines = [{ date: "2026-10-20", templateCode: "DU-USB-12", studentId: uuid, siteId: uuid, supervisorName: "" }];
  expect(await publishInternshipWeek({ programId: uuid, weekStart: "2026-10-19", planningFingerprint: fingerprint, requestId: uuid, dateRange: { startsOn: "2026-10-20", endsOn: "2026-10-25" }, lines })).toEqual({ count: 1 });
  expect(rpc).toHaveBeenCalledOnce();
  expect(rpc).toHaveBeenCalledWith("internship_publish_week_checked", { p_program_id: uuid, p_week_start: "2026-10-19", p_request_id: uuid, p_expected_fingerprint: fingerprint, p_lines: lines });
});

it("uma assinatura antiga é recusada pelo banco e exige uma nova prévia", async () => {
  vi.mocked(getSession).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<ReturnType<typeof getSession>>);
  const rpc=vi.fn().mockResolvedValue({data:null,error:{code:"P0002",message:"desatualizada"}});
  vi.mocked(createSupabaseServerClient).mockReturnValue({rpc} as never);
  const uuid="11111111-1111-4111-8111-111111111111";
  const result=await publishInternshipWeek({programId:uuid,weekStart:"2026-11-16",requestId:uuid,planningFingerprint:fingerprint,lines:[{date:"2026-11-16",studentId:uuid,siteId:uuid,templateCode:"DU-USB-12",supervisorName:""}]});
  expect(result).toMatchObject({stale:true,error:expect.stringContaining("Gere novamente")});
  expect(revalidatePath).not.toHaveBeenCalled();
});
it("não permite enviar uma prévia antiga sem assinatura de atualização",async()=>{
  vi.mocked(getSession).mockResolvedValue({active:true,role:"coordenacao"} as Awaited<ReturnType<typeof getSession>>);
  const result=await publishInternshipWeek({programId:"11111111-1111-4111-8111-111111111111",lines:[]} as never);
  expect(result).toMatchObject({stale:true});
  expect(createSupabaseServerClient).not.toHaveBeenCalled();
});
