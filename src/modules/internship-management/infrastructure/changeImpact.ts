import { createHash } from "node:crypto";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  analyzeChange,
  type ChangeContext,
  type ChangeProposal,
  type ChangeImpact,
} from "../domain/changeImpact";
import { coordinationApprovedMinutes } from "../domain/coordinationApprovals";
import { loadModalityCoverage } from "./modalityCoverage";
import { loadPermanenceContext } from "./permanenceContext";
import { readAll } from "./readAll";
import { readAllByIds } from "./readAllByIds";

type DB = ReturnType<typeof createSupabaseServerClient>;

/** All reads use the authenticated client. No scores, diagnoses or private notes enter the result. */
export async function loadChangeContext(db: DB, programId: string): Promise<ChangeContext> {
  const { data: program, error } = await db
    .from("internship_programs")
    .select("id,status,timezone,ends_on,abm_buffer_days")
    .eq("id", programId)
    .single();
  if (error || !program || program.status !== "publicado" || program.timezone !== "America/Belem")
    throw new Error("Programa indisponível para análise.");
  const [
    cadets,
    birthdays,
    history,
    constraints,
    duties,
    blackouts,
    instructions,
    coverageNeeds,
    pending,
  ] = await Promise.all([
    readAll((from, to) =>
      db.rpc("internship_planning_cadets", { p_program_id: programId }).order("id").range(from, to),
    ),
    readAll((from, to) =>
      db
        .rpc("internship_planning_birthdays", { p_program_id: programId })
        .order("student_id")
        .range(from, to),
    ),
    readAll((from, to) =>
      db
        .rpc("internship_coordination_schedule", { p_program_id: programId })
        .order("shift_id")
        .order("assignment_id")
        .range(from, to),
    ),
    readAll((from, to) =>
      db
        .rpc("internship_planning_constraints", { p_program_id: programId })
        .order("kind")
        .order("id")
        .range(from, to),
    ),
    loadPermanenceContext(db, programId),
    readAll((from, to) =>
      db
        .from("internship_student_blackouts")
        .select(
          "id,student_id,starts_on,ends_on,blocked_weekdays,window_start_dow,window_start,window_minutes",
        )
        .eq("program_id", programId)
        .order("id")
        .range(from, to),
    ),
    readAll((from, to) =>
      db
        .from("internship_instruction_blocks")
        .select("id,starts_at,ends_at")
        .eq("program_id", programId)
        .eq("active", true)
        .order("id")
        .range(from, to),
    ),
    loadModalityCoverage(db, programId),
    readAll((from, to) =>
      db
        .rpc("internship_planning_pending_changes", { p_program_id: programId })
        .order("request_id")
        .order("assignment_id")
        .range(from, to),
    ),
  ]);
  if (!cadets.length) throw new Error("Turma indisponível para análise.");
  const ids = history.flatMap((s) => (s.assignment_id ? [s.assignment_id] : []));
  const [execution, commitments] = await Promise.all([
    readAllByIds(ids, (ids, from, to) =>
      db
        .from("internship_execution_records")
        .select("id,assignment_id")
        .in("assignment_id", ids)
        .order("id")
        .range(from, to),
    ),
    readAll((from, to) =>
      db
        .from("internship_assignments")
        .select("id,student_id,internship_shifts!inner(starts_at,ends_at,status)")
        .in(
          "student_id",
          cadets.map((c) => c.id),
        )
        .eq("status", "prevista")
        .eq("internship_shifts.status", "publicado")
        .order("id")
        .range(from, to),
    ),
  ]);
  const executed = new Set(execution.map((e) => e.assignment_id));
  const slots: ChangeContext["slots"] = [
    ...new Map(
      history
        .filter((s) => s.assignment_id && s.student_id)
        .map((s) => {
          const confirmed =
            s.validation_status !== "homologado"
              ? coordinationApprovedMinutes(s.assignment_id!)
              : null;
          return [
            s.assignment_id!,
            {
              id: s.assignment_id!,
              shiftId: s.shift_id,
              studentId: s.student_id!,
              studentName: s.war_name ?? "Cadete",
              startsAt: s.starts_at,
              endsAt: s.ends_at,
              site: s.site_name,
              activity: s.activity_name,
              activityCode: s.activity_code,
              plannedMinutes: s.planned_minutes,
              approvedMinutes:
                s.validation_status === "homologado" ? s.approved_minutes : confirmed,
              confirmation: confirmed !== null,
              status: s.assignment_status ?? "",
              shiftStatus: s.shift_status,
              hasExecution: executed.has(s.assignment_id!),
            },
          ] as const;
        }),
    ).values(),
  ];
  const timedDutyIds = new Set(duties.filter((d) => d.startsAt && d.endsAt).map((d) => d.id));
  const slotById = new Map(slots.map((s) => [s.id, s]));
  const services = new Map<string, ChangeContext["services"][number]>();
  for (const c of commitments) {
    // A homologation with zero hours closes the reservation; it is not an occupied service.
    if (slotById.get(c.id)?.approvedMinutes === 0) continue;
    services.set(c.id, {
      id: c.id,
      studentId: c.student_id,
      startsAt: c.internship_shifts.starts_at,
      endsAt: c.internship_shifts.ends_at,
      label: slotById.get(c.id)?.site ?? "Estágio publicado",
    });
  }
  for (const s of slots.filter((s) => (s.approvedMinutes ?? 0) > 0))
    services.set(s.id, { ...s, label: `${s.activity} · ${s.site}` });
  for (const d of duties.filter((d) => d.startsAt && d.endsAt))
    services.set(d.id, {
      id: d.id,
      studentId: d.studentId,
      startsAt: d.startsAt!,
      endsAt: d.endsAt!,
      label: `Dia ao 1º Ano · ${d.role}`,
    });
  return {
    asOf: new Date().toISOString(),
    programEnd: program.ends_on,
    abmBufferDays: program.abm_buffer_days,
    cadets: cadets.map((c) => ({
      id: c.id,
      name: c.war_name ?? "Cadete",
      birthMonthDay: birthdays.find((b) => b.student_id === c.id)?.birth_month_day ?? null,
    })),
    slots,
    services: [...services.values()],
    coverageNeeds,
    dateDuties: constraints
      .filter((c) => c.kind === "abm" && !timedDutyIds.has(c.id))
      .map((c) => ({ studentId: c.student_id, startsOn: c.starts_on, endsOn: c.ends_on })),
    impediments: constraints
      .filter((c) => c.kind === "impedimento")
      .map((c) => ({ studentId: c.student_id, startsOn: c.starts_on, endsOn: c.ends_on })),
    blackouts: blackouts.map((b) => ({ ...b, studentId: b.student_id })),
    instructions: instructions.map((i) => ({ startsAt: i.starts_at, endsAt: i.ends_at })),
    pending: pending.map((p) => ({ requestId: p.request_id, assignmentId: p.assignment_id })),
  };
}

export function reviewChange(
  context: ChangeContext,
  proposal: ChangeProposal,
  options: Parameters<typeof analyzeChange>[2] = {},
): ChangeImpact {
  const impact = analyzeChange(context, proposal, options);
  // The timestamp is informational; the confirmation refers to the meaningful visible result.
  const { asOf: _asOf, ...snapshot } = impact;
  impact.fingerprint = createHash("sha256")
    .update(JSON.stringify({ proposal, snapshot }))
    .digest("hex");
  return impact;
}

export async function reviewChangeFromDatabase(
  db: DB,
  proposal: ChangeProposal,
  options: Parameters<typeof analyzeChange>[2] = {},
) {
  const { data, error } = await db
    .from("internship_assignments")
    .select("shift_id,internship_shifts!inner(program_id)")
    .eq("id", proposal.assignmentId)
    .maybeSingle();
  if (error || !data) throw new Error("Participação indisponível.");
  return reviewChange(
    await loadChangeContext(db, data.internship_shifts.program_id),
    proposal,
    options,
  );
}

export function changeReviewFailure(
  impact: ChangeImpact,
  fingerprint: FormDataEntryValue | null,
  justification: string,
) {
  if (!impact.complete) return "analise_incompleta";
  if (impact.issues.some((i) => i.severity === "block")) return "analise_bloqueada";
  if (!impact.fingerprint || fingerprint !== impact.fingerprint) return "analise_desatualizada";
  if (impact.requiresJustification && justification.trim().length < 20)
    return "analise_justificativa";
  return null;
}
