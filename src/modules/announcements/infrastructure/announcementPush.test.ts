import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ admin: vi.fn(), push: vi.fn() }));
vi.mock("@/lib/env", () => ({
  env: { NEXT_PUBLIC_VAPID_PUBLIC_KEY: "public", VAPID_PRIVATE_KEY: "private", VAPID_SUBJECT: "mailto:abm@example.test" },
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdminClient: mocks.admin }));
vi.mock("@/modules/notifications/infrastructure/send", () => ({ sendPushNotification: mocks.push }));
import { pushAnnouncement } from "./announcementPush";

function client(rows: Record<string, unknown[]>) {
  const calls: { table: string; method: string; args: unknown[] }[] = [];
  const updates: unknown[] = [];
  const from = vi.fn((table: string) => {
    const query: Record<string, unknown> = {
      then: (resolve: (value: unknown) => void) => resolve({ data: rows[table] ?? [], error: null }),
      update: (values: unknown) => {
        updates.push(values);
        return query;
      },
    };
    for (const method of ["select", "eq", "in", "is"])
      query[method] = (...args: unknown[]) => {
        calls.push({ table, method, args });
        return query;
      };
    return query;
  });
  mocks.admin.mockReturnValue({ from });
  return { calls, updates };
}

const announcement = { id: "a1", title: "Nota do estágio publicada", body: "Consulte em Meu Estágio." };

describe("pushAnnouncement", () => {
  beforeEach(() => mocks.push.mockReset());

  it("envia só aos alunos selecionados e desativa aparelho expirado", async () => {
    const db = client({
      profiles: [{ id: "p1" }, { id: "p2" }],
      push_subscriptions: [
        { id: "s1", endpoint: "https://push/1", p256dh: "k", auth: "a" },
        { id: "s2", endpoint: "https://push/2", p256dh: "k", auth: "a" },
      ],
    });
    mocks.push.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, permanentFailure: true });

    const counts = await pushAnnouncement(announcement, {
      audienceType: "individual",
      classId: "c1",
      targetStudentIds: ["st1", "st2"],
    });

    expect(counts).toEqual({ recipients: 2, sent: 1, failed: 1 });
    expect(db.calls).toContainEqual({ table: "profiles", method: "in", args: ["student_id", ["st1", "st2"]] });
    expect(db.calls).toContainEqual({ table: "profiles", method: "eq", args: ["role", "aluno"] });
    expect(db.calls).toContainEqual({ table: "push_subscriptions", method: "in", args: ["user_id", ["p1", "p2"]] });
    expect(mocks.push.mock.calls[0]?.[1]).toEqual({
      title: "Nota do estágio publicada",
      body: "Consulte em Meu Estágio.",
      url: "/aluno/comunicados",
      tag: "announcement-a1",
    });
    expect(db.updates).toEqual([{ enabled: false }]);
  });

  it("não envia nada sem alunos selecionados", async () => {
    client({});
    const counts = await pushAnnouncement(announcement, { audienceType: "individual", classId: null, targetStudentIds: [] });
    expect(counts).toEqual({ recipients: 0, sent: 0, failed: 0 });
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("turma resolve os alunos da turma", async () => {
    const db = client({ students: [{ id: "st9" }], profiles: [{ id: "p9" }], push_subscriptions: [] });
    await pushAnnouncement(announcement, { audienceType: "turma", classId: "c1", targetStudentIds: [] });
    expect(db.calls).toContainEqual({ table: "students", method: "eq", args: ["class_id", "c1"] });
    expect(db.calls).toContainEqual({ table: "profiles", method: "in", args: ["student_id", ["st9"]] });
  });
});
