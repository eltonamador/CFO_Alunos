import { calendarDay } from "./rotation";
import { summarizeServiceHistory, type ServiceInterval } from "./rotationFairness";
import { monitoringRestIssues, type MonitoringHistoricalAttestation, type MonitoringRestIssue } from "./monitoringRest";

const DAY = 86_400_000;
const WEEK = 7 * DAY;
const WINDOW = 28 * DAY;

export type MonitoringCadet = {
  studentId: string;
  studentNumber: number | null;
  warName: string;
  officialMinutes: number;
  requiredMinutes: number;
  targetMinutes: number;
};
export type MonitoringAssignment = {
  id: string;
  label?: string;
  studentId: string;
  startsAt: string;
  endsAt: string;
  plannedMinutes: number;
  approvedMinutes: number | null;
  validationStatus: string | null;
};
export type MonitoringDuty = {
  label?: string;
  studentId: string;
  date: string;
  startsAt: string | null;
  endsAt: string | null;
  status: string;
};
export type MonitoringRow = {
  studentId: string;
  studentNumber: number | null;
  warName: string;
  officialMinutes: number;
  requiredMinutes: number;
  targetMinutes: number;
  missingRequiredMinutes: number;
  missingTargetMinutes: number;
  pendingMinutes: number;
  pendingAssignments: number;
  futureMinutes: number;
  futureAssignments: number;
  ongoingMinutes: number;
  committedMinutes: number;
  assignmentCount: number;
  permanenceMinutes: number;
  unknownDutyDays: number;
  weekendCount: number;
  weekendMinutes: number;
  weekendStreak: number;
  minimumRestMinutes: number | null;
  exact24HourRests: number;
  maximumExactRestIn28Days: number;
  shortRests: number;
  overlappingServices: number;
  recentHomologatedMinutes: number;
  recentHomologatedAssignments: number;
  observedWeeklyMinutes: number | null;
  neededWeeklyMinutes: number;
  scenarioEarliestDate: string | null;
  scenarioLatestDate: string | null;
  forecastStatus: "concluded" | "insufficient" | "estimated" | "no_pace";
};
export type MonitoringSnapshot = {
  asOf: string;
  programId: string;
  programName: string;
  startsOn: string;
  endsOn: string;
  timezone: string;
  requiredMinutes: number;
  targetMinutes: number;
  lastPublishedEndsAt: string | null;
  restIssues: MonitoringRestIssue[];
  rows: MonitoringRow[];
  totals: {
    officialMinutes: number;
    pendingMinutes: number;
    futureMinutes: number;
    remainingMinutes: number;
    neededWeeklyMinutes: number;
    concludedCount: number;
    shortRests: number;
    overlappingServices: number;
  };
};

function finiteMinutes(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Carga inválida no monitoramento.");
  return value;
}

function endOfDay(date: string) {
  return Date.parse(`${date}T00:00:00-03:00`) + DAY;
}

function weekendStart(date: string) {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return weekday === 0
    ? new Date(Date.parse(`${date}T12:00:00Z`) - DAY).toISOString().slice(0, 10)
    : weekday === 6 ? date : null;
}

export function buildMonitoringSnapshot(input: {
  asOf: string;
  programId: string;
  programName: string;
  startsOn: string;
  endsOn: string;
  timezone: string;
  cadets: MonitoringCadet[];
  assignments: MonitoringAssignment[];
  duties: MonitoringDuty[];
  historicalAttestations?: MonitoringHistoricalAttestation[];
}): MonitoringSnapshot {
  const now = Date.parse(input.asOf);
  const programStart = Date.parse(`${input.startsOn}T00:00:00-03:00`);
  const deadline = endOfDay(input.endsOn);
  if (!Number.isFinite(now) || !Number.isFinite(programStart) || !Number.isFinite(deadline))
    throw new Error("Datas inválidas no monitoramento.");
  if (input.timezone !== "America/Belem")
    throw new Error("Fuso do programa incompatível com a projeção.");
  const seen = new Set<string>();
  for (const assignment of input.assignments) {
    if (seen.has(assignment.id)) throw new Error("Participação repetida no monitoramento.");
    seen.add(assignment.id);
  }
  const lastPublishedEndsAt = input.assignments
    .map((row) => row.endsAt)
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
  const restIssues: MonitoringRestIssue[] = [];
  const rows = input.cadets.map((cadet) => {
    const assignments = input.assignments.filter((row) => row.studentId === cadet.studentId);
    const duties = input.duties.filter((row) => row.studentId === cadet.studentId &&
      (row.status === "confirmada" || row.status === "prevista"));
    const officialMinutes = finiteMinutes(cadet.officialMinutes);
    const requiredMinutes = finiteMinutes(cadet.requiredMinutes);
    const targetMinutes = finiteMinutes(cadet.targetMinutes);
    const missingRequiredMinutes = Math.max(0, requiredMinutes - officialMinutes);
    const missingTargetMinutes = Math.max(0, targetMinutes - officialMinutes);
    let pendingMinutes = 0;
    let pendingAssignments = 0;
    let futureMinutes = 0;
    let futureAssignments = 0;
    let ongoingMinutes = 0;
    let recentHomologatedMinutes = 0;
    let recentHomologatedAssignments = 0;
    for (const assignment of assignments) {
      finiteMinutes(assignment.plannedMinutes);
      const starts = Date.parse(assignment.startsAt);
      const ends = Date.parse(assignment.endsAt);
      if (!Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts)
        throw new Error("Horário de serviço inválido no monitoramento.");
      if (assignment.validationStatus === "homologado") {
        if (assignment.approvedMinutes === null) throw new Error("Homologação sem minutos aprovados.");
        finiteMinutes(assignment.approvedMinutes);
        if (ends <= now && ends > now - WINDOW) {
          recentHomologatedMinutes += assignment.approvedMinutes;
          recentHomologatedAssignments++;
        }
      } else if (starts > now) {
        futureMinutes += assignment.plannedMinutes;
        futureAssignments++;
      } else if (ends <= now) {
        pendingMinutes += assignment.plannedMinutes;
        pendingAssignments++;
      } else {
        ongoingMinutes += assignment.plannedMinutes;
      }
    }
    const timedDuties = duties.filter((row) => row.startsAt && row.endsAt &&
      Date.parse(row.endsAt) > programStart && Date.parse(row.startsAt) < deadline);
    const permanenceMinutes = timedDuties.reduce((sum, row) =>
      sum + Math.round((Date.parse(row.endsAt!) - Date.parse(row.startsAt!)) / 60_000), 0);
    const unknownDuties = duties.filter((row) => !row.startsAt || !row.endsAt)
      .filter((row) => row.date >= input.startsOn && row.date <= input.endsOn);
    const knownServices: ServiceInterval[] = [
      ...assignments.map((row) => ({ startsAt: row.startsAt, endsAt: row.endsAt })),
      ...timedDuties.map((row) => ({ startsAt: row.startsAt!, endsAt: row.endsAt! })),
    ];
    const history = summarizeServiceHistory(knownServices, input.timezone);
    restIssues.push(...monitoringRestIssues(cadet, [
      ...assignments.map((row) => ({ assignmentId: row.id, label: row.label ?? "Estágio",
        startsAt: row.startsAt, endsAt: row.endsAt })),
      ...timedDuties.map((row) => ({ label: row.label ?? "Dia ao 1º Ano / apoio",
        startsAt: row.startsAt!, endsAt: row.endsAt! })),
    ], input.historicalAttestations ?? []));
    const weekends = new Set(history.weekendStarts);
    for (const duty of unknownDuties) {
      const start = weekendStart(duty.date);
      if (start) weekends.add(start);
    }
    const orderedWeekends = [...weekends].sort();
    let weekendStreak = 0;
    let currentStreak = 0;
    for (let i = 0; i < orderedWeekends.length; i++) {
      currentStreak = i > 0 &&
        Date.parse(`${orderedWeekends[i]}T12:00:00Z`) - Date.parse(`${orderedWeekends[i - 1]}T12:00:00Z`) === WEEK
        ? currentStreak + 1 : 1;
      weekendStreak = Math.max(weekendStreak, currentStreak);
    }
    const eligibleElapsed = Math.max(0, Math.min(WINDOW, now - programStart));
    const observedWeeklyMinutes = eligibleElapsed >= 14 * DAY && recentHomologatedAssignments >= 3
      ? recentHomologatedMinutes * WEEK / eligibleElapsed
      : null;
    const neededWeeklyMinutes = missingRequiredMinutes > 0 && deadline > now
      ? missingRequiredMinutes * WEEK / (deadline - now) : 0;
    const scenarioDate = (factor: number) => observedWeeklyMinutes && observedWeeklyMinutes > 0
      ? calendarDay(now + missingRequiredMinutes * WEEK / (observedWeeklyMinutes * factor), input.timezone)
      : null;
    const forecastStatus = missingRequiredMinutes === 0 ? "concluded"
      : observedWeeklyMinutes === null ? "insufficient"
      : observedWeeklyMinutes === 0 ? "no_pace" : "estimated";
    return {
      studentId: cadet.studentId,
      studentNumber: cadet.studentNumber,
      warName: cadet.warName,
      officialMinutes, requiredMinutes, targetMinutes, missingRequiredMinutes, missingTargetMinutes,
      pendingMinutes, pendingAssignments, futureMinutes, futureAssignments, ongoingMinutes,
      committedMinutes: officialMinutes + pendingMinutes + futureMinutes + ongoingMinutes,
      assignmentCount: assignments.length, permanenceMinutes,
      unknownDutyDays: new Set(unknownDuties.map((row) => row.date)).size,
      weekendCount: orderedWeekends.length, weekendMinutes: history.weekendMinutes, weekendStreak,
      minimumRestMinutes: history.minimumRestMinutes,
      exact24HourRests: history.exact24HourRests,
      maximumExactRestIn28Days: history.maximumExactRestIn28Days,
      shortRests: history.shortRests,
      overlappingServices: history.overlappingServices,
      recentHomologatedMinutes, recentHomologatedAssignments, observedWeeklyMinutes,
      neededWeeklyMinutes,
      scenarioEarliestDate: forecastStatus === "estimated" ? scenarioDate(1.25) : null,
      scenarioLatestDate: forecastStatus === "estimated" ? scenarioDate(0.75) : null,
      forecastStatus,
    } satisfies MonitoringRow;
  }).sort((a, b) => (a.studentNumber ?? Infinity) - (b.studentNumber ?? Infinity));
  return {
    asOf: input.asOf, programId: input.programId, programName: input.programName, startsOn: input.startsOn,
    endsOn: input.endsOn, timezone: input.timezone,
    requiredMinutes: rows[0]?.requiredMinutes ?? 0,
    targetMinutes: rows[0]?.targetMinutes ?? 0,
    lastPublishedEndsAt, restIssues,
    rows,
    totals: {
      officialMinutes: rows.reduce((sum, row) => sum + row.officialMinutes, 0),
      pendingMinutes: rows.reduce((sum, row) => sum + row.pendingMinutes, 0),
      futureMinutes: rows.reduce((sum, row) => sum + row.futureMinutes, 0),
      remainingMinutes: rows.reduce((sum, row) => sum + row.missingRequiredMinutes, 0),
      neededWeeklyMinutes: rows.reduce((sum, row) => sum + row.neededWeeklyMinutes, 0),
      concludedCount: rows.filter((row) => row.forecastStatus === "concluded").length,
      shortRests: rows.reduce((sum, row) => sum + row.shortRests, 0),
      overlappingServices: rows.reduce((sum, row) => sum + row.overlappingServices, 0),
    },
  };
}
