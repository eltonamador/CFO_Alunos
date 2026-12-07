import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { rankRotationCandidates } from "../src/modules/internship-management/domain/rotation";
import { coordinationApprovedMinutes } from "../src/modules/internship-management/domain/coordinationApprovals";

// Somente cálculo em uma extração de leitura. Não propõe nem publica uma escala.
const path = "docs/evidencias/equidade-geracao-escalas-2026-11-15.json";
const data = JSON.parse(readFileSync(path, "utf8"));
const assignments = data.base.schedule.map((row: any) => ({
  studentId: row.student_id,
  startsAt: row.starts_at,
  endsAt: row.ends_at,
  activityCode: row.activity_code,
  siteName: row.site_name,
  plannedMinutes: row.planned_minutes,
  approvedMinutes: row.validation_status === "homologado"
    ? row.approved_minutes
    : coordinationApprovedMinutes(row.assignment_id),
  active: row.assignment_status === "prevista" && row.shift_status === "publicado",
}));
const candidates = rankRotationCandidates({
  cadets: data.credits.planning_cadets,
  assignments,
  curricularCredits: data.credits.abm_cfsd.map((r: any) => ({
    studentId: r.student_id,
    approvedMinutes: r.approved_minutes,
    reservedMinutes: r.reserved_minutes,
  })),
  // Janela serve apenas para invocar o cálculo de carga. Não validar elegibilidade
  // sem o contexto completo de disponibilidade, QTS e compromissos ABM.
  startsAt: "2026-11-16T21:00:00Z",
  endsAt: "2026-11-17T09:00:00Z",
  commitments: [],
  blocked: {},
  timezone: "America/Belem",
});
assert.equal(candidates.length, 30);
for (const expected of data.rows) {
  const candidate = candidates.find((r) => r.id === expected.id)!;
  const independent = data.independentSqlResults.find((r: any) => r.student_id === expected.id);
  assert.equal(candidate.approvedMinutes, expected.approved);
  assert.equal(candidate.reservedMinutes, expected.reserved);
  assert.equal(candidate.committedMinutes, expected.committed);
  assert.equal(candidate.approvedMinutes, independent.approved);
  assert.equal(candidate.reservedMinutes, independent.reserved);
}
assert.equal(data.rows.reduce((n: number, r: any) => n+r.approved, 0), 284448);
assert.equal(data.rows.reduce((n: number, r: any) => n+r.cfsdAdded, 0), 14400);
assert.equal(data.rows.reduce((n: number, r: any) => n+r.partialAdded, 0), 2928);
assert.equal(data.rows.reduce((n: number, r: any) => n+r.reserved, 0), 11760);
const sourceFiles = ["rotation.ts", "rotationFairness.ts", "permanence.ts", "workload.ts", "transitionRest.ts", "coordinationApprovals.ts"];
data.generatorVerification = {
  cadetsMatched: 30,
  approvedReservedAndCommittedMatch: true,
  independentSqlMatches: true,
  cfsdDirectMinutes: data.credits.direct_cfsd.reduce((n: number, r: any) => n+r.approved_minutes, 0),
  cfsdAbmMinutes: data.credits.abm_cfsd.reduce((n: number, r: any) => n+r.approved_minutes, 0),
  partial18OctoberMinutes: 2928,
  plannedBeachReservationMinutes: 480,
  fullBeachAuthorizedCreditMinutes: 540,
  eligibilityOrNewScheduleSimulated: false,
  productionWrites: 0,
  sourceHashes: sourceFiles.map((name) => ({ name, sha256: createHash("sha256").update(readFileSync("src/modules/internship-management/domain/"+name)).digest("hex") })),
};
writeFileSync(path, JSON.stringify(data, null, 2)+"\n");
console.log(JSON.stringify(data.generatorVerification));
