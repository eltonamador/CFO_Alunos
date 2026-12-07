import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { readAll } from "./readAll";
import type { ModalityCoverage } from "../domain/rotation";

/** Only operational priorities cross the server boundary, never numerical records. */
export async function loadModalityCoverage(
  db: ReturnType<typeof createSupabaseServerClient>,
  programId: string,
): Promise<ModalityCoverage[]> {
  const rows = await readAll((from, to) =>
    db
      .rpc("internship_planning_coverage", { p_program_id: programId })
      .order("student_id")
      .order("activity_code")
      .range(from, to),
  );
  return rows.map((row) => ({ studentId: row.student_id, activityCode: row.activity_code }));
}
