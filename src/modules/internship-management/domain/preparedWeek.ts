import { addDays } from "./rotation";
import type { WeeklyContext } from "./weeklyPlanning";

export type PreparedWeekSlot = {
  week_start: string;
  shift_date: string;
  site_id: string;
  template_code: string;
  student_id: string;
  complementary: boolean;
};

export function selectPreparedWeek(context: WeeklyContext, rows: PreparedWeekSlot[]) {
  const choices = Object.fromEntries(rows.map((row) => [
    `${row.shift_date}:${row.template_code}:${row.site_id}`, row.student_id,
  ]));
  const slots = context.slots.filter((slot) => Object.hasOwn(choices, slot.id));
  const cadets = new Set(context.cadets.map((cadet) => cadet.id));
  if (!rows.length || slots.length !== rows.length || rows.some((row) => !cadets.has(row.student_id)))
    throw new Error("A distribuição preparada tem postos ou cadetes indisponíveis. Confira a agenda e as publicações da semana.");
  return { context: { ...context, slots }, choices };
}

export function preparedGbmLinks(programId: string, start: string) {
  const query = new URLSearchParams({ programa: programId, inicio: start });
  const list = "/coordenacao/estagio/previa-gbm?" + query;
  query.set("fim", addDays(start, 6));
  query.set("servico", "gbm");
  query.set("previa", "1");
  return { list, pdf: "/api/estagio/escala?" + query };
}
