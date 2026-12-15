import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { sendPushNotification } from "@/modules/notifications/infrastructure/send";

export type AnnouncementPushAudience = {
  audienceType: "turma" | "perfil" | "individual";
  targetRole?: string;
  classId: string | null;
  targetStudentIds: string[];
};

/**
 * Envia o comunicado já gravado como notificação push aos aparelhos ativos do público.
 * shortcut: envio único, sem tabela de entregas; para reenviar, publicar novo comunicado.
 */
export async function pushAnnouncement(
  announcement: { id: string; title: string; body: string },
  audience: AnnouncementPushAudience,
) {
  if (!env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT)
    throw new Error("Notificações push não configuradas.");
  const push = {
    publicKey: env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT,
  };
  const client = createSupabaseAdminClient();

  let studentIds = audience.targetStudentIds;
  if (audience.audienceType === "turma") {
    if (!audience.classId) return { recipients: 0, sent: 0, failed: 0 };
    const students = await client
      .from("students")
      .select("id")
      .eq("class_id", audience.classId)
      .is("deleted_at", null);
    if (students.error) throw new Error("Falha ao consultar a turma.");
    studentIds = (students.data ?? []).map((student) => student.id);
  }
  const role = audience.audienceType === "perfil" ? audience.targetRole : "aluno";
  if (!role) return { recipients: 0, sent: 0, failed: 0 };
  let profiles = client.from("profiles").select("id").eq("role", role).eq("active", true);
  if (audience.audienceType !== "perfil") {
    if (studentIds.length === 0) return { recipients: 0, sent: 0, failed: 0 };
    profiles = profiles.in("student_id", studentIds);
  }
  const recipients = await profiles;
  if (recipients.error) throw new Error("Falha ao consultar os destinatários.");
  const profileIds = (recipients.data ?? []).map((profile) => profile.id);
  if (profileIds.length === 0) return { recipients: 0, sent: 0, failed: 0 };

  const subscriptions = await client
    .from("push_subscriptions")
    .select("id,endpoint,p256dh,auth")
    .in("user_id", profileIds)
    .eq("enabled", true);
  if (subscriptions.error) throw new Error("Falha ao consultar os aparelhos.");

  const body = announcement.body.length > 180 ? `${announcement.body.slice(0, 177)}...` : announcement.body;
  const content = {
    title: announcement.title,
    body,
    url: role === "aluno" ? "/aluno/comunicados" : "/",
    tag: `announcement-${announcement.id}`,
  };
  const counts = { recipients: profileIds.length, sent: 0, failed: 0 };
  for (const target of subscriptions.data ?? []) {
    const result = await sendPushNotification(target, content, push);
    if (result.ok) counts.sent++;
    else counts.failed++;
    if (result.permanentFailure)
      await client.from("push_subscriptions").update({ enabled: false }).eq("id", target.id);
  }
  return counts;
}
