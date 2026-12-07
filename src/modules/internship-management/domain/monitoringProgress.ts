import type { MonitoringSnapshot } from "./monitoring";

/** Cap each cadet separately: one cadet's excess cannot fulfill another's minimum. */
export function monitoringProgress(snapshot: MonitoringSnapshot) {
  const required = snapshot.rows.reduce((sum, row) => sum + row.requiredMinutes, 0);
  const completed = snapshot.rows.reduce((sum, row) => sum + Math.min(row.officialMinutes, row.requiredMinutes), 0);
  const remaining = required - completed;
  const percent = (value: number) => required > 0 ? value / required * 100 : 0;
  const start = Date.parse(`${snapshot.startsOn}T00:00:00-03:00`);
  const deadline = Date.parse(`${snapshot.endsOn}T00:00:00-03:00`) + 86_400_000;
  const now = Date.parse(snapshot.asOf);
  return {
    required, completed, remaining,
    completedPercent: percent(completed), remainingPercent: percent(remaining),
    pendingPercent: percent(snapshot.totals.pendingMinutes), futurePercent: percent(snapshot.totals.futureMinutes),
    daysLeft: Math.max(0, Math.ceil((deadline - now) / 86_400_000)),
    elapsedPercent: deadline > start ? Math.min(100, Math.max(0, (now - start) / (deadline - start) * 100)) : 0,
  };
}
