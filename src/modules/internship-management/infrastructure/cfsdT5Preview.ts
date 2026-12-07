import { z } from "zod";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { canManageActivityCatalog } from "../domain/activityCatalog";
import { buildCfsdT5Preview } from "../application/cfsdT5Preview";
import { readAll } from "./readAll";
import { loadCfsdAbmContext } from "./cfsdAbm";

const instant = z.string().datetime({ offset: true });
const cadetSchema = z.object({
  id: z.string().uuid(),
  war_name: z.string(),
  student_number: z.number().int().nullable(),
  course_status: z.string(),
});
const dutySchema = z.object({
  id: z.string().uuid(),
  roster_id: z.string().uuid(),
  student_id: z.string().uuid(),
  duty_date: z.string(),
  status: z.string(),
  duty_rosters: z.object({ status: z.string() }),
  duty_roles: z.object({ code: z.string() }),
});
const serviceSchema = z.object({
  id: z.string().uuid(),
  duty_permanence_services: z.object({ starts_at: instant, ends_at: instant }).nullable(),
});
const internshipSchema = z.object({
  id: z.string().uuid(),
  student_id: z.string().uuid(),
  status: z.string(),
  internship_shifts: z.object({
    starts_at: instant,
    ends_at: instant,
    status: z.string(),
    internship_activity_types: z.object({ code: z.string(), training_axis: z.string() }),
  }),
});
const executionSchema = z.object({
  id: z.string().uuid(),
  assignment_id: z.string().uuid(),
  revision_of_id: z.string().uuid().nullable(),
  validation_status: z.string(),
  approved_minutes: z.number().int().nonnegative().nullable(),
});
const pdfSchema = z.object({
  id: z.string().uuid(),
  student_id: z.string().uuid(),
  duty_date: z.string().nullable(),
  duty_function: z.string().nullable(),
  status: z.string(),
  schedule_documents: z.object({ publication_status: z.string() }),
});

/** Apenas SELECT, com cliente da sessão e RLS. Não chama operações de cadastro ou homologação. */
export async function loadCfsdT5Preview(
  db: ReturnType<typeof createSupabaseServerClient>,
  programId: string,
  profile: { role: string; active: boolean },
) {
  if (!canManageActivityCatalog(profile)) throw new Error("Consulta restrita à Coordenação.");
  const { data: program, error } = await db
    .from("internship_programs")
    .select("id,class_id,starts_on,ends_on,timezone")
    .eq("id", programId)
    .single();
  if (
    error ||
    !program ||
    program.timezone !== "America/Belem" ||
    program.starts_on > "2026-10-26" ||
    program.ends_on < "2026-10-31"
  )
    throw new Error("Selecione o programa que abrange o apoio ao CFSD T5 de outubro de 2026.");

  const [rawCadets, rawDuties, rawInternships, rawPdf, abm] = await Promise.all([
    readAll((from, to) =>
      db
        .from("students")
        .select("id,war_name,student_number,course_status")
        .eq("class_id", program.class_id)
        .is("deleted_at", null)
        .order("id")
        .range(from, to),
    ),
    readAll((from, to) =>
      db
        .from("duty_assignments")
        .select(
          "id,roster_id,student_id,duty_date,status,duty_rosters!inner(status),duty_roles!inner(code)",
        )
        .eq("class_id", program.class_id)
        .gte("duty_date", "2026-10-23")
        .lte("duty_date", "2026-11-03")
        .order("id")
        .range(from, to),
    ),
    readAll((from, to) =>
      db
        .from("internship_assignments")
        .select(
          "id,student_id,status,internship_shifts!inner(starts_at,ends_at,status,internship_activity_types!inner(code,training_axis))",
        )
        .eq("internship_shifts.program_id", programId)
        .lt("internship_shifts.starts_at", "2026-11-04T03:00:00Z")
        .gt("internship_shifts.ends_at", "2026-10-23T03:00:00Z")
        .order("id")
        .range(from, to),
    ),
    readAll((from, to) =>
      db
        .from("schedule_assignments")
        .select(
          "id,student_id,duty_date,duty_function,status,schedule_documents!inner(publication_status)",
        )
        .eq("schedule_documents.class_id", program.class_id)
        .order("id")
        .range(from, to),
    ),
    loadCfsdAbmContext(db, programId),
  ]);
  const cadets = cadetSchema.array().parse(rawCadets);
  const duties = dutySchema.array().parse(rawDuties);
  const internships = internshipSchema.array().parse(rawInternships);
  const pdf = pdfSchema.array().parse(rawPdf);
  const [rawServices, rawExecutions] = await Promise.all([
    duties.length
      ? readAll((from, to) =>
          db
            .from("duty_rosters")
            .select("id,duty_permanence_services(starts_at,ends_at)")
            .in("id", [...new Set(duties.map((row) => row.roster_id))])
            .order("id")
            .range(from, to),
        )
      : [],
    internships.length
      ? readAll((from, to) =>
          db
            .from("internship_execution_records")
            .select("id,assignment_id,revision_of_id,validation_status,approved_minutes")
            .in(
              "assignment_id",
              internships.map((row) => row.id),
            )
            .order("id")
            .range(from, to),
        )
      : [],
  ]);
  const services = serviceSchema.array().parse(rawServices);
  const executions = executionSchema.array().parse(rawExecutions);
  const superseded = new Set(
    executions.flatMap((row) => (row.revision_of_id ? [row.revision_of_id] : [])),
  );
  const current = executions.filter((row) => !superseded.has(row.id));
  if (new Set(current.map((row) => row.assignment_id)).size !== current.length)
    throw new Error(
      "Há mais de uma versão vigente de execução. Confira o histórico antes de preparar a prévia.",
    );
  const serviceByRoster = new Map(services.map((row) => [row.id, row.duty_permanence_services]));
  const executionByAssignment = new Map(current.map((row) => [row.assignment_id, row]));
  return buildCfsdT5Preview({
    abmLinks: abm.links,
    cadets: cadets.map((row) => ({
      id: row.id,
      name: row.war_name,
      number: row.student_number,
      status: row.course_status,
    })),
    duties: duties.map((row) => {
      const service = serviceByRoster.get(row.roster_id);
      return {
        id: row.id,
        studentId: row.student_id,
        date: row.duty_date,
        status: row.status,
        rosterStatus: row.duty_rosters.status,
        roleCode: row.duty_roles.code,
        start: service?.starts_at ?? null,
        end: service?.ends_at ?? null,
      };
    }),
    internships: internships.map((row) => {
      const execution = executionByAssignment.get(row.id);
      return {
        id: row.id,
        studentId: row.student_id,
        status: row.status,
        shiftStatus: row.internship_shifts.status,
        start: row.internship_shifts.starts_at,
        end: row.internship_shifts.ends_at,
        activityCode: row.internship_shifts.internship_activity_types.code,
        axis: row.internship_shifts.internship_activity_types.training_axis,
        execution: execution
          ? {
              id: execution.id,
              validationStatus: execution.validation_status,
              approvedMinutes: execution.approved_minutes,
            }
          : null,
      };
    }),
    pdfAssignments: pdf.map((row) => ({
      id: row.id,
      studentId: row.student_id,
      date: row.duty_date,
      function: row.duty_function,
      status: row.status,
      documentStatus: row.schedule_documents.publication_status,
    })),
  });
}
