import { createHash } from "node:crypto";
import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  sendPushNotification,
  sendTransactionalEmail,
} from "@/modules/notifications/infrastructure/send";
import type { NotificationSendResult } from "@/modules/notifications/domain/types";
import { shiftReminderContent } from "../domain/shiftReminders";

/** Envia os lembretes de plantão cuja antecedência escolhida pelo cadete já chegou. */
export async function sendShiftReminders(now = new Date()) {
  const push =
    env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT
      ? {
          publicKey: env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
          privateKey: env.VAPID_PRIVATE_KEY,
          subject: env.VAPID_SUBJECT,
        }
      : null;
  const email =
    env.RESEND_API_KEY && env.BIRTHDAY_EMAIL_FROM
      ? { apiKey: env.RESEND_API_KEY, from: env.BIRTHDAY_EMAIL_FROM, appUrl: env.NEXT_PUBLIC_APP_URL }
      : null;
  if (!push && !email) throw new Error("Nenhum canal de lembretes está configurado.");
  const client = createSupabaseAdminClient();
  const due = await client.rpc("internship_due_shift_reminders", { p_now: now.toISOString() });
  if (due.error) throw new Error("Não foi possível consultar os plantões com lembrete.");
  const counts = { due: due.data?.length ?? 0, sent: 0, failed: 0, deduplicated: 0, withoutDestination: 0 };

  async function deliver(reminder: NonNullable<typeof due.data>[number]) {
    const content = shiftReminderContent(reminder);
    // O aviso perde o sentido depois do início do plantão.
    const ttlSeconds = Math.max(0, Math.floor((Date.parse(reminder.starts_at) - now.getTime()) / 1000));
    let destinations = 0;
    async function send(
      channel: "web_push" | "email",
      recipient: string,
      perform: (key: string) => Promise<NotificationSendResult>,
    ) {
      destinations++;
      const key = createHash("sha256").update(recipient).digest("hex");
      const claim = await client.rpc("internship_reserve_shift_reminder", {
        p_assignment_id: reminder.assignment_id,
        p_profile_id: reminder.profile_id,
        p_lead_minutes: reminder.lead_minutes,
        p_channel: channel,
        p_recipient_key: key,
      });
      if (claim.error) throw new Error("Falha ao reservar o lembrete.");
      const lease = claim.data?.[0];
      if (!lease) {
        counts.deduplicated++;
        return;
      }
      const result = await perform(
        `shift-reminder:${reminder.assignment_id}:${reminder.lead_minutes}:${channel}:${key}`,
      );
      const completed = await client
        .from("internship_shift_reminder_deliveries")
        .update({
          status: result.ok ? "sent" : result.permanentFailure ? "cancelled" : "failed",
          last_error: result.ok ? null : (result.error ?? "Falha de envio").slice(0, 500),
          sent_at: result.ok ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", lease.id)
        .eq("lease_token", lease.lease_token)
        .eq("status", "processing");
      if (completed.error) throw new Error("Falha ao registrar a entrega do lembrete.");
      if (result.ok) counts.sent++;
      else counts.failed++;
    }
    if (push) {
      const subscriptions = await client
        .from("push_subscriptions")
        .select("id,endpoint,p256dh,auth")
        .eq("user_id", reminder.profile_id)
        .eq("enabled", true);
      if (subscriptions.error) throw new Error("Falha ao consultar dispositivos.");
      for (const target of subscriptions.data ?? []) {
        await send("web_push", target.endpoint, async () => {
          const result = await sendPushNotification(target, content, push, { ttlSeconds });
          if (result.permanentFailure)
            await client.from("push_subscriptions").update({ enabled: false }).eq("id", target.id);
          return result;
        });
      }
    }
    if (email) {
      const account = await client.auth.admin.getUserById(reminder.profile_id);
      if (account.error) throw new Error("Falha ao consultar destinatário do lembrete.");
      const address = account.data.user?.email;
      if (address)
        await send("email", address.toLowerCase(), (key) =>
          sendTransactionalEmail({ email: address }, content, key, email),
        );
    }
    if (!destinations) counts.withoutDestination++;
  }

  const reminders = due.data ?? [];
  for (let index = 0; index < reminders.length; index += 8) {
    const results = await Promise.allSettled(reminders.slice(index, index + 8).map(deliver));
    counts.failed += results.filter((result) => result.status === "rejected").length;
  }
  return counts;
}
