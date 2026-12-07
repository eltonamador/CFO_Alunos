import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import type { CancellationPeriod, CancellationScheduleRow } from "../domain/scheduleCancellation";

export async function loadScheduleCancellation(
  client: SupabaseClient<Database>,
  period: CancellationPeriod,
) {
  const rows: CancellationScheduleRow[] = [];
  // Paginate explicitly: a truncated preview must never cancel an unseen participant.
  for (let offset = 0; ; offset += 500) {
    const result = await client
      .rpc("internship_coordination_schedule", { p_program_id: period.programId })
      .gte("starts_at", `${period.start}T00:00:00-03:00`)
      .lte("starts_at", `${period.end}T23:59:59.999-03:00`)
      .eq("shift_status", "publicado")
      .eq("assignment_status", "prevista")
      .in("activity_code", period.service === "praia" ? ["guarda_vida"] : ["ar", "usb"])
      .order("shift_id")
      .order("assignment_id")
      .range(offset, offset + 499);
    if (result.error) throw new Error("Não foi possível consultar as escalas.");
    rows.push(...(result.data ?? []));
    if (rows.length > 1000)
      throw new Error("Selecione um período menor para conferir o cancelamento.");
    if ((result.data?.length ?? 0) < 500) break;
  }
  const ids = rows.flatMap((r) => (r.assignment_id ? [r.assignment_id] : []));
  const blocked = new Set<string>();
  for (let offset = 0; offset < ids.length; offset += 100) {
    const batch = ids.slice(offset, offset + 100);
    const results = await Promise.all([
      client
        .from("internship_execution_records")
        .select("assignment_id")
        .in("assignment_id", batch),
      client
        .from("internship_attendance_points")
        .select("assignment_id")
        .in("assignment_id", batch),
      client.from("internship_cadet_reports").select("assignment_id").in("assignment_id", batch),
      client
        .from("internship_evaluations")
        .select("assignment_id")
        .in("assignment_id", batch)
        .in("status", ["respondida", "liberada", "devolvida"]),
      client
        .from("internship_handovers")
        .select("outgoing_assignment_id")
        .in("outgoing_assignment_id", batch),
      client
        .from("internship_handovers")
        .select("incoming_assignment_id")
        .in("incoming_assignment_id", batch),
      client
        .from("internship_change_requests")
        .select("assignment_id")
        .in("assignment_id", batch)
        .eq("status", "pendente"),
      client
        .from("internship_change_requests")
        .select("other_assignment_id")
        .in("other_assignment_id", batch)
        .eq("status", "pendente"),
    ]);
    if (results.some((r) => r.error))
      throw new Error("Não foi possível conferir os registros dos plantões.");
    for (const result of results) {
      for (const row of result.data ?? []) {
        for (const id of Object.values(row)) if (typeof id === "string") blocked.add(id);
      }
    }
  }
  return { rows, blocked };
}
