import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {rankRotationCandidates} from '../src/modules/internship-management/domain/rotation';
import {coordinationApprovedMinutes} from '../src/modules/internship-management/domain/coordinationApprovals';
import {projectedServiceMinutes} from '../src/modules/internship-management/domain/planningCredit';
const path='docs/evidencias/cfsd-t4-conferencia-totais-gerador-2026-11-20.json';
const d=JSON.parse(readFileSync(path,'utf8'));
const assignments=d.schedule.filter((r:any)=>r.student_id).map((r:any)=>({studentId:r.student_id,startsAt:r.starts_at,endsAt:r.ends_at,activityCode:r.activity_code,siteName:r.site_name,plannedMinutes:r.planned_minutes,projectedCreditMinutes:projectedServiceMinutes({activityCode:r.activity_code,startsAt:r.starts_at,endsAt:r.ends_at,asOf:d.planning_state.asOf,beachRule:d.planning_state.beachRule,hasException:r.cadet_report_count>0}),approvedMinutes:r.validation_status==='homologado'?r.approved_minutes:coordinationApprovedMinutes(r.assignment_id),active:r.assignment_status==='prevista'&&r.shift_status==='publicado'}));
const candidates=rankRotationCandidates({cadets:d.cadets,assignments,curricularCredits:d.abm_workload.map((r:any)=>({studentId:r.student_id,approvedMinutes:r.approved_minutes,reservedMinutes:r.reserved_minutes})),startsAt:'2026-11-23T18:00:00-03:00',endsAt:'2026-11-24T06:00:00-03:00',blocked:{},commitments:[],timezone:'America/Belem'});
assert.equal(candidates.length,30);
for(const w of d.workload){
 const c=candidates.find((r:any)=>r.id===w.student_id)!;
 const official=d.ledger.filter((r:any)=>r.student_id===w.student_id).reduce((s:number,r:any)=>s+r.approved_minutes,0);
 assert.equal(c.approvedMinutes,w.validated_minutes,w.war_name+' generator');assert.equal(c.approvedMinutes,official,w.war_name+' ledger');
}
assert.equal(new Set(d.ledger.map((r:any)=>r.assignment_id)).size,d.ledger.length);
const old=JSON.parse(readFileSync('docs/evidencias/cfsd-t4-registro-homologacao-2026-11-20.json','utf8'));
const t4Direct=old.after.activities.turns.filter((r:any)=>r.activityId===old.activityId).flatMap((r:any)=>r.participants);
const t4Abm=old.after.abm.links.filter((r:any)=>r.activityId===old.activityId);
assert.equal(t4Direct.length,4);assert.equal(t4Abm.length,2);
for(const p of t4Direct){const match=d.schedule.filter((r:any)=>r.assignment_id===p.id&&r.validation_status==='homologado');assert.equal(match.length,1);assert.equal(match[0].approved_minutes,720);assert.equal(d.ledger.filter((r:any)=>r.assignment_id===p.id).length,1);}
for(const p of t4Abm){const match=d.abm_report.filter((r:any)=>r.id===p.id);assert.equal(match.length,1);assert.equal(match[0].approved_minutes,720);assert.equal(d.schedule.some((r:any)=>r.assignment_id===p.id),false);assert.equal(d.ledger.filter((r:any)=>r.assignment_id===p.id).length,1);assert.equal(p.sourceMatches,true);}
const numbers=[5,6,7,16,21,25];
d.verification={checkedAt:d.checked_at,cadetsMatched:30,approvedGeneratorMatchesOfficialLedgerAndReport:true,uniqueLedgerAssignments:d.ledger.length,t4DirectRecords:4,t4AbmLinks:2,totalT4Minutes:4320,abmOccupancyDuplicated:false,scope:'Verifica carga curricular; não gera proposta nem publica escala.',rows:d.workload.filter((r:any)=>numbers.includes(r.student_number)).map((w:any)=>{const c=candidates.find((r:any)=>r.id===w.student_id)!;return{name:w.war_name,number:w.student_number,approved:w.validated_minutes,leadership:d.leadership.find((r:any)=>r.student_id===w.student_id)?.approved_minutes??0,reserved:c.reservedMinutes,committed:c.committedMinutes,remaining:Math.max(0,15000-w.validated_minutes)};})};
writeFileSync(path,JSON.stringify(d,null,2)+'\n');console.log(JSON.stringify(d.verification));
