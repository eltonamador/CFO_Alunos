import { calendarDay } from "./calendarDay";

export type ModalityLimit = {
  studentId: string;
  startsOn: string;
  endsOn: string | null;
  blockedActivityCodes: string[];
  blockedSiteTypes: string[];
  priorityActivityCodes: string[];
};

export function modalityDecision(limits: ModalityLimit[] | undefined, input: {
  studentId: string; activityCode?: string; siteType?: string;
  startsAt: string; endsAt: string; timezone: string;
}) {
  const first = calendarDay(input.startsAt, input.timezone);
  const last = calendarDay(Date.parse(input.endsAt) - 1, input.timezone);
  const mine = (limits ?? []).filter((limit) => limit.studentId === input.studentId &&
    limit.startsOn <= last && (!limit.endsOn || limit.endsOn >= first));
  return {
    blocked: mine.some((limit) => limit.blockedActivityCodes.includes(input.activityCode ?? "") ||
      limit.blockedSiteTypes.includes(input.siteType ?? "")),
    priority: mine.some((limit) => limit.priorityActivityCodes.includes(input.activityCode ?? "")),
  };
}
