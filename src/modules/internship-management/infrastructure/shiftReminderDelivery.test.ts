import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ admin: vi.fn(), push: vi.fn(), email: vi.fn() }));
vi.mock("@/lib/env", () => ({
  env: {
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: "public",
    VAPID_PRIVATE_KEY: "private",
    VAPID_SUBJECT: "mailto:abm@example.test",
  },
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdminClient: mocks.admin }));
vi.mock("@/modules/notifications/infrastructure/send", () => ({
  sendPushNotification: mocks.push,
  sendTransactionalEmail: mocks.email,
}));
import { sendShiftReminders } from "./shiftReminderDelivery";

const now = new Date("2026-12-15T08:30:00Z");
const due = {
  profile_id: "profile",
  assignment_id: "assignment",
  lead_minutes: 90,
  starts_at: "2026-12-15T10:00:00Z",
  ends_at: "2026-12-15T22:00:00Z",
  activity_name: "USB",
  site_name: "1º GBM",
};

function client(reserve: { id: string; lease_token: string }[]) {
  const updates: unknown[] = [];
  const rpc = vi.fn(async (name: string) =>
    name === "internship_due_shift_reminders"
      ? { data: [due], error: null }
      : { data: reserve, error: null },
  );
  const from = vi.fn((table: string) => {
    if (table === "push_subscriptions") {
      const query = {
        select: () => query,
        eq: vi.fn(() => query),
        then: (resolve: (value: unknown) => void) =>
          resolve({
            data: [{ id: "sub", endpoint: "https://push.example/1", p256dh: "k", auth: "a" }],
            error: null,
          }),
      };
      return query;
    }
    const chain = { eq: vi.fn(() => chain), then: (r: (v: unknown) => void) => r({ error: null }) };
    return {
      update: (values: unknown) => {
        updates.push(values);
        return chain;
      },
    };
  });
  mocks.admin.mockReturnValue({ rpc, from });
  return { rpc, updates };
}

describe("lembretes de plantão com antecedência escolhida", () => {
  beforeEach(() => vi.clearAllMocks());

  it("consulta os devidos, reserva e envia uma vez com validade até o início", async () => {
    mocks.push.mockResolvedValue({ ok: true });
    const { rpc, updates } = client([{ id: "delivery", lease_token: "lease" }]);
    const result = await sendShiftReminders(now);
    expect(rpc).toHaveBeenCalledWith("internship_due_shift_reminders", {
      p_now: now.toISOString(),
    });
    expect(rpc).toHaveBeenCalledWith(
      "internship_reserve_shift_reminder",
      expect.objectContaining({
        p_assignment_id: "assignment",
        p_profile_id: "profile",
        p_lead_minutes: 90,
        p_channel: "web_push",
      }),
    );
    expect(mocks.push).toHaveBeenCalledWith(
      expect.objectContaining({ id: "sub" }),
      expect.objectContaining({ title: "Plantão em 1 hora e 30 minutos" }),
      expect.anything(),
      { ttlSeconds: 90 * 60 },
    );
    expect(updates).toEqual([expect.objectContaining({ status: "sent", last_error: null })]);
    expect(result).toMatchObject({ due: 1, sent: 1, failed: 0, deduplicated: 0 });
  });

  it("não repete um lembrete já reservado ou enviado", async () => {
    client([]);
    const result = await sendShiftReminders(now);
    expect(mocks.push).not.toHaveBeenCalled();
    expect(result).toMatchObject({ due: 1, sent: 0, deduplicated: 1 });
  });

  it("registra a falha para nova tentativa", async () => {
    mocks.push.mockResolvedValue({ ok: false, error: "timeout" });
    const { updates } = client([{ id: "delivery", lease_token: "lease" }]);
    const result = await sendShiftReminders(now);
    expect(updates).toEqual([expect.objectContaining({ status: "failed", last_error: "timeout" })]);
    expect(result).toMatchObject({ sent: 0, failed: 1 });
  });
});
