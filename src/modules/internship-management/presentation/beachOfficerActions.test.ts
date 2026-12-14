import { beforeEach, describe, expect, it, vi } from "vitest";
import { removeBeachOfficerAction, saveBeachOfficerAction } from "./officerRosterActions";
import { getSession } from "@/modules/identity/presentation/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

vi.mock("@/modules/identity/presentation/session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));

const upsert = vi.fn();
const eq = vi.fn();
const from = vi.fn(() => ({ upsert, delete: () => ({ eq }) }));

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSession).mockResolvedValue({
    active: true,
    role: "coordenacao",
    isFirstAccess: false,
  } as Awaited<ReturnType<typeof getSession>>);
  vi.mocked(createSupabaseServerClient).mockReturnValue({ from } as never);
  upsert.mockResolvedValue({ error: null });
  eq.mockResolvedValue({ error: null });
});

describe("escala do oficial de praia", () => {
  it("salva um oficial por dia com telefone normalizado, substituindo o da data", async () => {
    await expect(
      saveBeachOfficerAction(
        form({ dutyDate: "2026-12-19", officerName: "  CAP PRAIA ", phone: "(96) 99123-4567" }),
      ),
    ).rejects.toThrow("redirect:/coordenacao/estagio/oficiais?praia=salvo#oficial-praia");
    expect(from).toHaveBeenCalledWith("internship_beach_officer_duties");
    expect(upsert).toHaveBeenCalledWith(
      { duty_date: "2026-12-19", officer_name: "CAP PRAIA", phone: "5596991234567" },
      { onConflict: "duty_date" },
    );
  });

  it.each([
    [{ dutyDate: "19/12/2026", officerName: "CAP PRAIA", phone: "96991234567" }],
    [{ dutyDate: "2026-12-19", officerName: "CP", phone: "96991234567" }],
    [{ dutyDate: "2026-12-19", officerName: "CAP PRAIA", phone: "1234" }],
  ])("recusa dados inválidos: %o", async (values) => {
    await expect(saveBeachOfficerAction(form(values))).rejects.toThrow("praia=invalido");
    expect(upsert).not.toHaveBeenCalled();
  });

  it("remove somente a data indicada", async () => {
    await expect(removeBeachOfficerAction(form({ dutyDate: "2026-12-19" }))).rejects.toThrow(
      "praia=removido",
    );
    expect(eq).toHaveBeenCalledWith("duty_date", "2026-12-19");
  });

  it("restringe à Coordenação", async () => {
    vi.mocked(getSession).mockResolvedValue({
      active: true,
      role: "aluno",
      isFirstAccess: false,
    } as Awaited<ReturnType<typeof getSession>>);
    await expect(
      saveBeachOfficerAction(form({ dutyDate: "2026-12-19", officerName: "CAP PRAIA", phone: "96991234567" })),
    ).rejects.toThrow("Somente a Coordenação");
    expect(upsert).not.toHaveBeenCalled();
  });
});
