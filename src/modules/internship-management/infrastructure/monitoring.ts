import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { loadInternshipReportData } from "@/lib/reports/internship-report-data";
import { buildMonitoringSnapshot } from "../domain/monitoring";
import { loadPermanenceContext } from "./permanenceContext";

const attestationSchema = z.object({
  student_id: z.string().uuid(), prior_assignment_id: z.string().uuid(),
  starts_at: z.string(), ends_at: z.string(), paper_reference: z.string(),
});
type AttestationRow = z.infer<typeof attestationSchema>;
// Read contract of migration 20261115011231; the same authenticated client and RLS apply.
type HistoryDatabase = { public: {
  Tables: { internship_cfsd_t5_historical_attestations: {
    Row: AttestationRow; Insert: never; Update: never; Relationships: [];
  } }; Views: Record<string, never>; Functions: Record<string, never>;
  Enums: Record<string, never>; CompositeTypes: Record<string, never>;
} };

/** All reads use the caller's authenticated Supabase session and its RLS/RPC guards. */
export async function loadInternshipMonitoring(
  db: ReturnType<typeof createSupabaseServerClient>,
  asOf = new Date(),
) {
  const report = await loadInternshipReportData(db);
  const historyDb = db as unknown as SupabaseClient<HistoryDatabase>;
  const [duties, timezoneResult, historyResult] = await Promise.all([
    loadPermanenceContext(db, report.program.id),
    db.from("internship_programs").select("timezone").eq("id", report.program.id).single(),
    historyDb.from("internship_cfsd_t5_historical_attestations")
      .select("student_id, prior_assignment_id, starts_at, ends_at, paper_reference")
      .in("student_id", report.workload.map((row) => row.student_id)),
  ]);
  if (timezoneResult.error || !timezoneResult.data)
    throw new Error("Não foi possível consultar o fuso do programa.");
  if (historyResult.error) throw new Error("Não foi possível conferir os atestos históricos do apoio ao CFSD.");
  const attestations = attestationSchema.array().parse(historyResult.data ?? []);
  const rosterIds = [...new Set(duties.map((row) => row.rosterId))];
  const { data: rosters, error: rosterError } = rosterIds.length
    ? await db.from("duty_rosters").select("id, status").in("id", rosterIds)
    : { data: [], error: null };
  if (rosterError) throw new Error("Não foi possível conferir a publicação das permanências.");
  const publishedRosterIds = new Set(
    (rosters ?? []).filter((row) => row.status === "publicada").map((row) => row.id),
  );
  return buildMonitoringSnapshot({
    asOf: asOf.toISOString(),
    programId: report.program.id,
    programName: report.program.name,
    startsOn: report.program.starts_on,
    endsOn: report.program.ends_on,
    timezone: timezoneResult.data.timezone,
    cadets: report.workload.map((row) => ({
      studentId: row.student_id,
      studentNumber: row.student_number,
      warName: row.war_name,
      officialMinutes: Number(row.validated_minutes),
      requiredMinutes: Number(row.required_minutes),
      targetMinutes: Number(row.target_minutes),
    })),
    assignments: report.schedule.filter((row) => row.assignment_id && row.student_id).map((row) => ({
      id: row.assignment_id!,
      label: `${row.activity_name} · ${row.site_name}`,
      studentId: row.student_id!,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      plannedMinutes: Number(row.planned_minutes),
      approvedMinutes: row.approved_minutes === null ? null : Number(row.approved_minutes),
      validationStatus: row.validation_status,
    })),
    duties: duties.filter((row) => publishedRosterIds.has(row.rosterId)).map((row) => ({
      label: row.role,
      studentId: row.studentId,
      date: row.date,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      status: row.status,
    })),
    historicalAttestations: attestations.map((row) => ({
      studentId: row.student_id, priorAssignmentId: row.prior_assignment_id,
      startsAt: row.starts_at, endsAt: row.ends_at, reference: row.paper_reference,
    })),
  });
}
