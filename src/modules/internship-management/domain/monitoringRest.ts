export type MonitoringService = {
  assignmentId?: string;
  label: string;
  startsAt: string;
  endsAt: string;
};
export type MonitoringHistoricalAttestation = {
  studentId: string;
  priorAssignmentId: string;
  startsAt: string;
  endsAt: string;
  reference: string;
};
export type MonitoringRestIssue = {
  studentId: string;
  warName: string;
  kind: "short_rest" | "overlap";
  minutes: number;
  previous: MonitoringService;
  next: MonitoringService;
  historicalReference: string | null;
};

/** Explains the same merged intervals used by the read-only rest summary. */
export function monitoringRestIssues(
  cadet: { studentId: string; warName: string },
  services: MonitoringService[],
  attestations: MonitoringHistoricalAttestation[],
): MonitoringRestIssue[] {
  const ordered = services.filter((s) => Number.isFinite(Date.parse(s.startsAt)) &&
    Number.isFinite(Date.parse(s.endsAt)) && Date.parse(s.endsAt) > Date.parse(s.startsAt))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || Date.parse(a.endsAt) - Date.parse(b.endsAt));
  const issues: MonitoringRestIssue[] = [];
  let previous: MonitoringService | undefined;
  for (const next of ordered) {
    if (previous) {
      const gap = (Date.parse(next.startsAt) - Date.parse(previous.endsAt)) / 60_000;
      if (gap < 0 || (gap > 0 && gap < 1440)) {
        const attestation = gap > 0 ? attestations.find((a) =>
          a.studentId === cadet.studentId && a.priorAssignmentId === previous!.assignmentId &&
          Date.parse(a.startsAt) === Date.parse(next.startsAt) &&
          Date.parse(a.endsAt) === Date.parse(next.endsAt)) : undefined;
        issues.push({ ...cadet, kind: gap < 0 ? "overlap" : "short_rest",
          minutes: gap < 0 ? (Math.min(Date.parse(previous.endsAt), Date.parse(next.endsAt)) - Date.parse(next.startsAt)) / 60_000 : gap,
          previous, next, historicalReference: attestation?.reference ?? null });
      }
      // Contiguous halves are one service; contained sources never shorten its end.
      if (Date.parse(next.endsAt) <= Date.parse(previous.endsAt)) continue;
    }
    previous = next;
  }
  return issues;
}
