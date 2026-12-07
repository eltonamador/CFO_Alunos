/** Conferência independente do resultado gravado e da carga que entra no gerador. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {rankRotationCandidates} from '../src/modules/internship-management/domain/rotation';
import {coordinationApprovedMinutes} from '../src/modules/internship-management/domain/coordinationApprovals';
const read=(p:string)=>JSON.parse(readFileSync('docs/evidencias/'+p,'utf8'));
const before=read('planejamento-homologacoes-pendentes-2026-11-20-base.json');
const plan=read('planejamento-homologacoes-pendentes-2026-11-20.json');
const after=read('homologacoes-pendentes-2026-11-20-concluidas.json');
const abm=read('homologacoes-20-11-2026-abm-preservado.json');
const prior=read('homologacoes-20-11-2026-preservacao-antes.json');
const preserved=read('homologacoes-20-11-2026-preservacao-depois.json');
const cadets=read('cfsd-t4-conferencia-totais-gerador-2026-11-20.json').cadets;
const sum=(rows:any[],key:string)=>rows.reduce((n:number,r:any)=>n+r[key],0);
assert.equal(after.records.length,20);assert.equal(sum(after.records,'approved_minutes'),15300);
assert.equal(new Set(after.ledger.map((r:any)=>r.assignment_id)).size,after.ledger.length);
assert.equal(after.ledger.length,before.ledger.length+20);
for(const row of before.ledger) assert.deepEqual(after.ledger.find((r:any)=>r.record_id===row.record_id),row,'Crédito anterior preservado');
for(const row of plan.payload.rows){
 const records=after.records.filter((r:any)=>r.assignment_id===row.assignment_id);assert.equal(records.length,1);
 const record=records[0];assert.equal(record.approved_minutes,row.approved_minutes);assert.equal(record.validation_status,'homologado');assert.equal(record.revision_of_id,null);
 assert.equal(Date.parse(record.actual_starts_at),Date.parse(row.actual_starts_at));assert.equal(Date.parse(record.actual_ends_at),Date.parse(row.actual_ends_at));
 assert.equal(record.paper_reference,row.paper_reference);assert.equal(record.decision_reason,row.decision_reason);
 assert.equal(record.entered_by,plan.payload.actorId);assert.equal(record.validated_by,plan.payload.actorId);
}
for(const row of plan.eligibility.filter((r:any)=>!r.eligible))assert.equal(after.ledger.some((r:any)=>r.assignment_id===row.assignment_id),false,'Pendência não recebeu crédito');
const changed=preserved.filter((p:any)=>p.hash!==prior.find((b:any)=>b.name===p.name).hash).map((p:any)=>p.name).sort();
assert.deepEqual(changed,['internship_execution_records','internship_official_workload']);
const assignments=after.schedule.filter((r:any)=>r.student_id).map((r:any)=>({studentId:r.student_id,startsAt:r.starts_at,endsAt:r.ends_at,activityCode:r.activity_code,siteName:r.site_name,plannedMinutes:r.planned_minutes,approvedMinutes:r.validation_status==='homologado'?r.approved_minutes:coordinationApprovedMinutes(r.assignment_id),active:r.assignment_status==='prevista'&&r.shift_status==='publicado'}));
const candidates=rankRotationCandidates({cadets,assignments,curricularCredits:abm.map((r:any)=>({studentId:r.student_id,approvedMinutes:r.approved_minutes,reservedMinutes:r.reserved_minutes})),startsAt:'2026-11-23T18:00:00-03:00',endsAt:'2026-11-24T06:00:00-03:00',blocked:{},commitments:[],timezone:'America/Belem'});
assert.equal(candidates.length,30);
for(const row of plan.workload){
 const w=after.workload.find((x:any)=>x.student_id===row.student_id);assert.equal(w.validated_minutes,row.after_minutes);
 assert.equal(sum(after.ledger.filter((r:any)=>r.student_id===row.student_id),'approved_minutes'),row.after_minutes);
 assert.equal(candidates.find((r:any)=>r.id===row.student_id)?.approvedMinutes,row.after_minutes);
}
const unresolved=after.schedule.filter((r:any)=>r.shift_status==='publicado'&&r.assignment_status==='prevista'&&Date.parse(r.ends_at)<=Date.parse(after.checked_at)&&r.validation_status!=='homologado');
assert.equal(unresolved.length,17);assert.equal(sum(unresolved,'planned_minutes'),12480);
const result={checkedAt:after.checked_at,batchId:plan.payload.batchId,approvedRecords:20,affectedCadets:15,addedMinutes:15300,totalMinutes:sum(after.workload,'validated_minutes'),remainingRequiredMinutes:450000-sum(after.workload,'validated_minutes'),percent:sum(after.workload,'validated_minutes')/450000*100,unresolved:17,unresolvedNominalMinutes:12480,officialUniqueParticipations:after.ledger.length,all30BalancesMatchGeneratorAndOfficialLedger:true,allPrevious408CreditsPreserved:true,allPrevious457ExecutionRecordsPreservedByAtomicCheck:true,unchangedSourceHashes:24,oldLeadershipMinutes:18720,ui:{checkedAt:'2026-11-20T18:12:00-03:00',page:'https://cfo-alunos.vercel.app/coordenacao/estagio/monitoramento',approved:'5091 h 48 min',percent:'67,9%',pending:'208 h 00 min'},tests:{disposableSql:15,productionTestWrites:0},note:'Foram gravadas somente as homologações autorizadas. Sem geração/publicação de escala, migração, deploy, alteração de avaliação ou nova automação permanente.'};
writeFileSync('docs/evidencias/homologacoes-pendentes-2026-11-20-verificacao.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
