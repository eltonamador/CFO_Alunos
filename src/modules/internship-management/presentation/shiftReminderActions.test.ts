import { beforeEach, describe, expect, it, vi } from "vitest";
import { disableShiftReminderAction, saveShiftReminderAction } from "./cadetActions";
import { getSession } from "@/modules/identity/presentation/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

vi.mock("@/modules/identity/presentation/session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// redirect() interrompe a action, como no Next.
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));

const upsert = vi.fn();
const eq = vi.fn();
const del = vi.fn(() => ({ eq }));
const from = vi.fn(() => ({ upsert, delete: del }));

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSession).mockResolvedValue({
    active: true,
    role: "aluno",
    studentId: "student",
    userId: "profile",
  } as Awaited<ReturnType<typeof getSession>>);
  vi.mocked(createSupabaseServerClient).mockReturnValue({ from } as never);
  upsert.mockResolvedValue({ error: null });
  eq.mockResolvedValue({ error: null });
});

describe("preferência de lembrete do plantão", () => {
  it("salva dias, horas e minutos como minutos do próprio cadete", async () => {
    await expect(
      saveShiftReminderAction(form({ days: "1", hours: "2", minutes: "30" })),
    ).rejects.toThrow("redirect:/aluno/estagio?resultado=lembrete_salvo");
    expect(from).toHaveBeenCalledWith("internship_shift_reminder_preferences");
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ profile_id: "profile", lead_minutes: 1590 }),
    );
  });

  it("aceita campos vazios como zero", async () => {
    await expect(saveShiftReminderAction(form({ minutes: "45" }))).rejects.toThrow(
      "lembrete_salvo",
    );
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ lead_minutes: 45 }));
  });

  it.each([
    [{ days: "0", hours: "0", minutes: "0" }],
    [{ minutes: "4" }],
    [{ days: "7", minutes: "1" }],
    [{ hours: "24" }],
    [{ minutes: "-5" }],
    [{ hours: "1.5" }],
  ])("recusa antecedência fora de 5 minutos a 7 dias: %o", async (values) => {
    await expect(saveShiftReminderAction(form(values))).rejects.toThrow("lembrete_invalido");
    expect(upsert).not.toHaveBeenCalled();
  });

  it("informa falha ao gravar", async () => {
    upsert.mockResolvedValue({ error: { message: "rls" } });
    await expect(saveShiftReminderAction(form({ hours: "2" }))).rejects.toThrow("falha_lembrete");
  });

  it("desativa apagando somente a preferência do próprio cadete", async () => {
    await expect(disableShiftReminderAction()).rejects.toThrow("lembrete_desativado");
    expect(eq).toHaveBeenCalledWith("profile_id", "profile");
  });

  it("restringe ao cadete ativo", async () => {
    vi.mocked(getSession).mockResolvedValue({
      active: true,
      role: "coordenacao",
      userId: "profile",
    } as Awaited<ReturnType<typeof getSession>>);
    await expect(saveShiftReminderAction(form({ hours: "2" }))).rejects.toThrow(
      "Acesso restrito ao cadete.",
    );
    expect(upsert).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
