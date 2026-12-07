import { readFileSync, writeFileSync } from "node:fs";
import {
  rotationRestAvailability,
  serviceOverlapsBirthday,
} from "../src/modules/internship-management/domain/rotation.ts";
import { weeklyWindowOverlaps } from "../src/modules/internship-management/domain/blackouts.ts";

// HISTORICAL PROPOSAL REJECTED by Coordination on 16/10/2026: do not execute roster changes.
// Local, read-only scenario search: never connects to the database or calls publication.
const ctx = JSON.parse(
  readFileSync("output/validacoes/praia-17-remanejamento-contexto.json", "utf8"),
);
const operational = JSON.parse(
  readFileSync("output/validacoes/praia-17-cobertura-operacional.json", "utf8"),
);
const cadets = new Map(ctx.cadets.map((c) => [c.id, c]));
const service = (s) => ({
  ...s,
  startsAt: s.starts_at,
  endsAt: s.ends_at,
  activityCode: s.activity,
});
const source = ctx.services.filter((s) => s.starts_at && s.ends_at).map(service);
if (ctx.services.some((s) => !s.starts_at || !s.ends_at))
  throw new Error("Untimed duty needs manual review");
const beach = {
  startsAt: "2026-10-17T10:00:00-03:00",
  endsAt: "2026-10-17T18:00:00-03:00",
  activityCode: "guarda_vida",
  activity: "guarda_vida",
  source: "proposta",
  site: "Praia",
  id: "beach17",
};
function check(studentId, proposed, services) {
  const cadet = cadets.get(studentId);
  const rest = rotationRestAvailability(
    services.filter((s) => s.student_id === studentId && s.id !== proposed.id),
    proposed,
  );
  const reasons = [...rest.reasons];
  if (
    serviceOverlapsBirthday(
      cadet.birth_month_day,
      proposed.startsAt,
      proposed.endsAt,
      "America/Belem",
    )
  )
    reasons.push("Aniversário");
  const first = proposed.startsAt.slice(0, 10),
    last = new Date(Date.parse(proposed.endsAt) - 1).toISOString().slice(0, 10);
  for (const b of ctx.blackouts.filter((b) => b.student_id === studentId)) {
    if (weeklyWindowOverlaps(b, proposed.startsAt, proposed.endsAt))
      reasons.push("Indisponibilidade");
    if (
      b.starts_on <= last &&
      b.ends_on >= first &&
      b.blocked_weekdays?.includes(new Date(`${first}T12:00:00Z`).getUTCDay())
    )
      reasons.push("Indisponibilidade na data");
  }
  if (
    ctx.impediments.some(
      (i) => i.student_id === studentId && i.starts_on <= last && i.ends_on >= first,
    )
  )
    reasons.push("Impedimento ativo");
  if (
    ctx.instructions.some(
      (b) =>
        Date.parse(b.starts_at) < Date.parse(proposed.endsAt) &&
        Date.parse(b.ends_at) > Date.parse(proposed.startsAt),
    )
  )
    reasons.push("QTS");
  return { ...rest, reasons };
}
const originalEligible = ctx.cadets.filter((c) => !check(c.id, beach, source).reasons.length);
const releases = [];
for (const cadet of ctx.cadets) {
  if (originalEligible.some((c) => c.id === cadet.id)) continue;
  for (const row of source.filter(
    (s) => s.student_id === cadet.id && Date.parse(s.startsAt) > Date.parse(ctx.captured_at),
  )) {
    const remaining = source.filter((s) => s.id !== row.id);
    if (check(cadet.id, beach, remaining).reasons.length) continue;
    for (const recipient of ctx.cadets.filter((c) => c.id !== cadet.id)) {
      if (!check(recipient.id, row, remaining).reasons.length)
        releases.push({ id: row.id, from: cadet.id, to: recipient.id });
    }
  }
}
const base = new Map(
  ctx.workload.map((w) => [w.student_id, (w.approved_minutes + w.reserved_minutes) / 60]),
);
const before = ctx.cadets.map((c) => base.get(c.id));
const spread = (hours) => Math.max(...hours) - Math.min(...hours);
const solutions = [];
for (let i = 0; i < releases.length; i++)
  for (let j = i + 1; j < releases.length; j++) {
    const changes = [releases[i], releases[j]];
    if (changes[0].id === changes[1].id) continue;
    const updated = source.map((row) => ({
      ...row,
      student_id: changes.find((c) => c.id === row.id)?.to ?? row.student_id,
    }));
    const eligible = ctx.cadets.filter((c) => !check(c.id, beach, updated).reasons.length);
    if (eligible.length < 5) continue;
    const priority = (c) =>
      operational.coverageNeeds.some(
        (n) => n.studentId === c.id && n.activityCode === "guarda_vida",
      ) &&
      !updated.some(
        (s) =>
          s.student_id === c.id &&
          s.activity === "guarda_vida" &&
          Date.parse(s.endsAt) > Date.parse(ctx.captured_at),
      );
    eligible.sort(
      (a, b) =>
        Number(priority(b)) - Number(priority(a)) ||
        base.get(a.id) - base.get(b.id) ||
        a.student_number - b.student_number,
    );
    const selected = eligible.slice(0, 5);
    const proposed = selected.map((c) => ({ ...beach, id: `beach17-${c.id}`, student_id: c.id }));
    const final = [...updated, ...proposed];
    const changed = changes.map((c) => final.find((s) => s.id === c.id));
    const audit = [...changed, ...proposed].map((s) => ({
      id: s.id,
      number: cadets.get(s.student_id).student_number,
      name: cadets.get(s.student_id).war_name,
      service: s,
      validation: check(s.student_id, s, final),
    }));
    if (audit.some((a) => a.validation.reasons.length)) continue;
    const after = new Map(base);
    for (const c of changes) {
      const s = source.find((r) => r.id === c.id);
      if (s.source !== "estagio") continue;
      const h = (Date.parse(s.endsAt) - Date.parse(s.startsAt)) / 3_600_000;
      after.set(c.from, after.get(c.from) - h);
      after.set(c.to, after.get(c.to) + h);
    }
    for (const c of selected) after.set(c.id, after.get(c.id) + 8);
    const hours = [...after.values()],
      mean = hours.reduce((a, b) => a + b, 0) / hours.length;
    const repeatAbm = changes.reduce((n, c) => {
      const s = source.find((r) => r.id === c.id);
      return (
        n +
        (s.activity === "abm"
          ? source.filter(
              (r) =>
                r.student_id === c.to &&
                r.activity === "abm" &&
                r.site === s.site &&
                r.startsAt.startsWith("2026-10"),
            ).length
          : 0)
      );
    }, 0);
    solutions.push({
      changes: changes.map((c) => ({
        ...c,
        fromName: cadets.get(c.from).war_name,
        toName: cadets.get(c.to).war_name,
        original: source.find((s) => s.id === c.id),
      })),
      selected: selected.map((c) => ({
        number: c.student_number,
        name: c.war_name,
        priority: priority(c),
      })),
      priorityCount: selected.filter(priority).length,
      spread: spread(hours),
      variance: hours.reduce((n, h) => n + (h - mean) ** 2, 0),
      repeatAbm,
      minimumRestMaximum: Math.max(...audit.map((a) => a.validation.projectedMinimumRestMaximum)),
      audit,
      loads: ctx.cadets.map((c) => ({
        number: c.student_number,
        name: c.war_name,
        approvedHours: ctx.workload.find((w) => w.student_id === c.id).approved_minutes / 60,
        reservedHours: ctx.workload.find((w) => w.student_id === c.id).reserved_minutes / 60,
        before: base.get(c.id),
        after: after.get(c.id),
      })),
    });
  }
solutions.sort(
  (a, b) =>
    b.priorityCount - a.priorityCount ||
    a.spread - b.spread ||
    a.repeatAbm - b.repeatAbm ||
    a.minimumRestMaximum - b.minimumRestMaximum ||
    a.variance - b.variance ||
    a.changes
      .map((c) => cadets.get(c.to).student_number)
      .join(",")
      .localeCompare(b.changes.map((c) => cadets.get(c.to).student_number).join(",")),
);
if (!solutions.length) throw new Error("No valid two-substitution solution found");
const result = {
  capturedAt: ctx.captured_at,
  originalEligible: originalEligible.map((c) => c.war_name),
  testedReleases: releases.length,
  validTwoSubstitutionSolutions: solutions.length,
  beforeRange: spread(before),
  beforeTotal: before.reduce((a, b) => a + b, 0),
  best: solutions[0],
  alternativeWithoutAbm: solutions.find((s) =>
    s.changes.every((c) => c.original.activity !== "abm" && c.original.activity !== "guarda_vida"),
  ),
  prioritiesSource:
    "Fresh read-only operational coverage from the canonical classifier; no new grade computed.",
  fingerprints: ctx.fingerprints,
};
writeFileSync(
  "output/validacoes/praia-17-remanejamento-simulacao.json",
  JSON.stringify(result, null, 2),
);
console.log(JSON.stringify(result, null, 2));
