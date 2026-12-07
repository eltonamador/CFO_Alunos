import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { readAll } from "./readAll";
import { isDispensedWithoutCredit } from "../domain/pending";

export type ReviewShortcut = { href: string; label: string };

export async function loadReviewShortcuts(
  db: SupabaseClient<Database>,
  programId: string,
  now = Date.now(),
  excludeAssignmentId?: string,
) {
  const [evaluations, assignments] = await Promise.all([
    readAll((from, to) =>
      db
        .from("internship_evaluations")
        .select(
          "assignment_id,student_id,status,version,assignment:internship_assignments!inner(status,shift:internship_shifts!inner(program_id,status,ends_at))",
        )
        .eq("assignment.status", "prevista")
        .eq("assignment.shift.program_id", programId)
        .eq("assignment.shift.status", "publicado")
        .order("id")
        .range(from, to),
    ),
    readAll((from, to) =>
      db
        .from("internship_assignments")
        .select(
          "id,student_id,shift:internship_shifts!inner(program_id,status,ends_at),records:internship_execution_records(id,revision_of_id,validation_status,validated_at,attendance_status,approved_minutes),reports:internship_cadet_reports(report_type,reported_at)",
        )
        .eq("status", "prevista")
        .eq("shift.program_id", programId)
        .eq("shift.status", "publicado")
        .order("id")
        .range(from, to),
    ),
  ]);
  const latest = new Map<string, (typeof evaluations)[number]>();
  for (const evaluation of evaluations) {
    if (evaluation.version > (latest.get(evaluation.assignment_id)?.version ?? 0))
      latest.set(evaluation.assignment_id, evaluation);
  }
  const shortcuts: Record<string, ReviewShortcut> = {};
  const sorted = [...assignments].sort((a, b) =>
    Number(latest.get(b.id)?.status === "respondida") -
      Number(latest.get(a.id)?.status === "respondida") ||
    a.shift.ends_at.localeCompare(b.shift.ends_at),
  );
  for (const assignment of sorted) {
    if (assignment.id === excludeAssignmentId) continue;
    if (shortcuts[assignment.student_id]) continue;
    const records = assignment.records ?? [];
    const revised = new Set(records.map((record) => record.revision_of_id));
    const current = records.find((record) => !revised.has(record.id));
    const approved = current?.validation_status === "homologado";
    const openReport = (assignment.reports ?? []).some(
      (report) => report.report_type !== "presenca" &&
        (!current?.validated_at || Date.parse(report.reported_at) > Date.parse(current.validated_at)),
    );
    const evaluation = latest.get(assignment.id);
    const received = !isDispensedWithoutCredit(current) && evaluation?.status === "respondida";
    const hoursPending = !approved && Date.parse(assignment.shift.ends_at) <= now;
    if (!received && !hoursPending && !openReport) continue;
    const fragment = received ? "avaliacao-recebida" : hoursPending ? "homologacao" : "relatos";
    shortcuts[assignment.student_id] = {
      href: `/coordenacao/estagio/avaliacao/${assignment.id}#${fragment}`,
      label: received ? "Conferir avaliação" : hoursPending ? "Conferir ficha e horas" : "Conferir relato",
    };
  }
  return shortcuts;
}
