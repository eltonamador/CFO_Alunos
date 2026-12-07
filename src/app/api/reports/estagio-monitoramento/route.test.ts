import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getSession } from "@/modules/identity/presentation/session";
import { loadInternshipMonitoring } from "@/modules/internship-management/infrastructure/monitoring";
import { GET } from "./route";

vi.mock("@/modules/identity/presentation/session", () => ({ getSession: vi.fn() }));
vi.mock("@/modules/internship-management/infrastructure/monitoring", () => ({
  loadInternshipMonitoring: vi.fn(),
}));

describe("acesso à exportação gerencial do estágio", () => {
  beforeEach(() => vi.clearAllMocks());

  it("recusa usuário sem sessão antes de consultar os dados", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    const response = await GET(new NextRequest("http://localhost/api/reports/estagio-monitoramento"));
    expect(response.status).toBe(401);
    expect(loadInternshipMonitoring).not.toHaveBeenCalled();
  });

  it.each(["aluno", "instrutor", "secretaria"])("recusa perfil %s", async (role) => {
    vi.mocked(getSession).mockResolvedValue({ active: true, role } as Awaited<ReturnType<typeof getSession>>);
    const response = await GET(new NextRequest("http://localhost/api/reports/estagio-monitoramento?format=pdf"));
    expect(response.status).toBe(403);
    expect(loadInternshipMonitoring).not.toHaveBeenCalled();
  });

  it("recusa coordenação inativa", async () => {
    vi.mocked(getSession).mockResolvedValue({ active: false, role: "coordenacao" } as Awaited<ReturnType<typeof getSession>>);
    const response = await GET(new NextRequest("http://localhost/api/reports/estagio-monitoramento"));
    expect(response.status).toBe(403);
    expect(loadInternshipMonitoring).not.toHaveBeenCalled();
  });
});
