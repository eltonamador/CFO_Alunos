import { beforeEach, expect, it, vi } from "vitest";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/modules/identity/presentation/session";
import { getDiaryPhotoAccess } from "./diaryPhotoAccess";

vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/modules/identity/presentation/session", () => ({ getSession: vi.fn() }));
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const session = {
  active: true,
  role: "aluno",
  studentId: "cadet-1",
  warName: "SILVA",
  studentNumber: 1,
};
const single = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSession).mockResolvedValue(session as Awaited<ReturnType<typeof getSession>>);
  single.mockResolvedValue({ data: { id, student_id: "cadet-1" } });
  const query = { select: () => query, eq: () => query, maybeSingle: single };
  vi.mocked(createSupabaseServerClient).mockReturnValue({
    from: () => query,
  } as unknown as ReturnType<typeof createSupabaseServerClient>);
});
it("usa o autor vindo do relato e o nome da sessão autorizada", async () => {
  expect(await getDiaryPhotoAccess(id)).toEqual({
    owner: true,
    entry: { id, studentId: "cadet-1" },
    cadet: { id: "cadet-1", warName: "SILVA", studentNumber: 1 },
  });
});
it.each(["aluno", "coordenacao"])(
  "%s visualizador não troca a pasta do autor pela sua",
  async (role) => {
    vi.mocked(getSession).mockResolvedValue({ ...session, role, studentId: "viewer" } as Awaited<
      ReturnType<typeof getSession>
    >);
    expect(await getDiaryPhotoAccess(id)).toEqual({
      owner: false,
      entry: { id, studentId: "cadet-1" },
      cadet: null,
    });
  },
);
it("respeita a ausência do relato sob RLS, inclusive quando removido do mural", async () => {
  single.mockResolvedValue({ data: null });
  expect(await getDiaryPhotoAccess(id)).toBeNull();
});
it.each([
  null,
  { ...session, active: false },
  { ...session, role: "instrutor" },
  { ...session, role: "secretaria" },
])("recusa sessão sem acesso ao diário", async (value) => {
  vi.mocked(getSession).mockResolvedValue(value as Awaited<ReturnType<typeof getSession>>);
  expect(await getDiaryPhotoAccess(id)).toBeNull();
  expect(createSupabaseServerClient).not.toHaveBeenCalled();
});
