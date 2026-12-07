import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { readAll } from "./readAll";

export type PreparedGbmRow = {
  day: string;
  cadet: string;
  number: number;
  site: string;
  activity: string;
  startsAt: string;
  endsAt: string;
  minutes: number;
  complementary: boolean;
};

export async function loadPreparedGbmReport(
  db: ReturnType<typeof createSupabaseServerClient>,
  programId: string,
  start: string,
  end: string,
  siteId?: string,
): Promise<PreparedGbmRow[]> {
  const rows = await readAll((from, to) =>
    db
      .rpc("internship_prepared_gbm_weeks", { p_program_id: programId })
      .gte("shift_date", start)
      .lte("shift_date", end)
      .order("shift_date")
      .order("template_code")
      .order("site_id")
      .range(from, to),
  );
  const filtered = rows.filter((row) => !siteId || row.site_id === siteId);
  if (!filtered.length) return [];
  const [cadets, sites, templates] = await Promise.all([
    readAll((from, to) =>
      db.rpc("internship_planning_cadets", { p_program_id: programId }).order("id").range(from, to),
    ),
    readAll((from, to) =>
      db
        .from("internship_sites")
        .select("id,name")
        .eq("program_id", programId)
        .eq("site_type", "gbm")
        .order("id")
        .range(from, to),
    ),
    readAll((from, to) =>
      db
        .from("internship_shift_templates")
        .select("code,counting_start_time,journey_minutes")
        .eq("program_id", programId)
        .eq("active", true)
        .order("code")
        .range(from, to),
    ),
  ]);
  const names = new Map(cadets.map((c) => [c.id, c]));
  const units = new Map(sites.map((s) => [s.id, s.name]));
  const shifts = new Map(templates.map((t) => [t.code, t]));
  return filtered
    .map((row) => {
      const cadet = names.get(row.student_id);
      const site = units.get(row.site_id);
      const template = shifts.get(row.template_code);
      if (
        !cadet?.war_name ||
        cadet.student_number == null ||
        !site ||
        !template?.counting_start_time
      )
        throw new Error("Os dados de um posto da prévia mudaram. Confira o planejamento.");
      const startsAt = new Date(`${row.shift_date}T${template.counting_start_time}-03:00`);
      return {
        day: row.shift_date,
        cadet: cadet.war_name,
        number: cadet.student_number,
        site,
        activity: template.code.includes("USB") ? "USB" : "AR",
        startsAt: startsAt.toISOString(),
        endsAt: new Date(+startsAt + template.journey_minutes * 60000).toISOString(),
        minutes: template.journey_minutes,
        complementary: row.complementary,
      };
    })
    .sort(
      (a, b) =>
        a.startsAt.localeCompare(b.startsAt) ||
        a.site.localeCompare(b.site, "pt-BR", { numeric: true }) ||
        a.activity.localeCompare(b.activity),
    );
}
