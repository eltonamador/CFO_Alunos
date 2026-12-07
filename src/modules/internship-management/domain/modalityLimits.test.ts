import { expect, it } from "vitest";
import { rankRotationCandidates } from "./rotation";
import { planWeekWithAlternatives, type WeeklyContext } from "./weeklyPlanning";

const limits = [{ studentId: "a", startsOn: "2026-11-15", endsOn: null, blockedActivityCodes: ["usb", "ar"], blockedSiteTypes: ["gbm"], priorityActivityCodes: ["guarda_vida"] }];
const cadets = Array.from({ length: 12 }, (_, n) => ({ id: String.fromCharCode(97+n), war_name: "FICTÍCIO " + n, student_number: n+1 }));
const base = { cadets, modalityLimits: limits, timezone: "America/Belem", assignments: [], commitments: [], blocked: {}, startsAt: "2026-11-21T10:00:00-03:00", endsAt: "2026-11-21T18:00:00-03:00" };
it.each(["usb", "ar", "modalidade_nova_gbm"])("bloqueia nova vaga de GBM sem depender do nome: %s", (activity) => {
  const candidate = rankRotationCandidates({ ...base, targetActivityCode: activity, targetSiteType: "gbm" }).find(c=>c.id==="a");
  expect(candidate?.reasons).toContain("Modalidade indisponível por determinação operacional da Coordenação.");
});
it("prioriza praia compatível, preservando bloqueios e descanso obrigatório", () => {
  const ranked = rankRotationCandidates({ ...base, targetActivityCode: "guarda_vida", targetSiteType: "praia", coverageAsOf: "2026-11-15T15:00:00Z", coverageNeeds: [{ studentId: "b", activityCode: "guarda_vida" }] });
  expect(ranked[0]?.id).toBe("a");
  const blocked = rankRotationCandidates({ ...base, blocked: { a: ["Impedimento cadastrado"] }, targetActivityCode: "guarda_vida", targetSiteType: "praia" });
  expect(blocked[0]?.id).not.toBe("a");
});
it("a expiração da determinação permite retomar as modalidades", () => {
  const candidate = rankRotationCandidates({ ...base, modalityLimits: [{...limits[0]!,endsOn:"2026-11-20"}], targetActivityCode: "usb", targetSiteType: "gbm" }).find(c=>c.id==="a");
  expect(candidate?.reasons).toEqual([]);
});
it("reserva praia prioritária antes da cobertura e não remove sua vaga para equilibrar horas", () => {
  const slots = ["2026-11-21", "2026-11-22"].flatMap(date => Array.from({length:5}, (_, n) => ({ id:date+":"+n,date,templateCode:"GUARDA-VIDA",siteId:"praia"+n,siteName:"Praia "+n,siteType:"praia",startsAt:date+"T10:00:00-03:00",endsAt:date+"T18:00:00-03:00",projectedCreditMinutes:540,blocked:{} })));
  const context: WeeklyContext = { ...base, slots, coverageAsOf:"2026-11-15T15:00:00Z", coverageNeeds:cadets.slice(1).map(c=>({studentId:c.id,activityCode:"guarda_vida"})) };
  const plan=planWeekWithAlternatives(context, {}, { maxBalanceIterations: 2000 });
  const mine=plan.choices.filter(c=>c.studentId==="a");
  expect(mine).toHaveLength(1);
  expect(mine[0]?.slot.date).toBe("2026-11-21");
  expect(plan.choices.every(c=>!c.error)).toBe(true);
  // Saturday end -> Sunday start is only 16h, so two beaches cannot be promised.
  const sunday=plan.choices.find(c=>c.slot.date==="2026-11-22")!;
  expect(sunday.candidates.find(c=>c.id==="a")?.reasons.join(" ")).toContain("24 horas");
});
