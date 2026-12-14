import { type NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { sendShiftReminders } from "@/modules/internship-management/infrastructure/shiftReminderDelivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Chamado a cada 5 minutos pelo pg_cron (pg_net), com o CRON_SECRET guardado no Vault.
export async function GET(request: NextRequest) {
  if (!env.CRON_SECRET || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Lembretes ainda não configurados." }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  try {
    const result = await sendShiftReminders();
    return NextResponse.json(result, { status: result.failed ? 503 : 200 });
  } catch {
    return NextResponse.json({ error: "Não foi possível concluir os lembretes." }, { status: 503 });
  }
}
