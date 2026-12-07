/** Audita somente a extração local; não acessa nem modifica o banco. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {evaluationBodySchema} from '../src/modules/internship-management/domain/evaluationValidation';

const input='docs/evidencias/planejamento-homologacoes-pendentes-2026-11-20-base.json';
const raw=readFileSync(input,'utf8');
const d=JSON.parse(raw);
const now=Date.parse(d.checked_at);
const latest=new Map<string,any>();
for(const e of d.evaluations) if(!latest.has(e.assignment_id)||latest.get(e.assignment_id).version<e.version) latest.set(e.assignment_id,e);
const revised=new Set(d.records.map((r:any)=>r.revision_of_id));
const current=new Map<string,any>(d.records.filter((r:any)=>!revised.has(r.id)).map((r:any)=>[r.assignment_id,r]));
const active=d.schedule.filter((s:any)=>s.shift_status==='publicado'&&s.assignment_status==='prevista');
const ended=active.filter((s:any)=>Date.parse(s.ends_at)<=now);
const sum=(rows:any[],key:string)=>rows.reduce((n:number,r:any)=>n+r[key],0);
assert.equal(new Set(d.ledger.map((r:any)=>r.assignment_id)).size,d.ledger.length,'Livro sem participações duplicadas');
for(const w of d.workload) assert.equal(sum(d.ledger.filter((r:any)=>r.student_id===w.student_id),'approved_minutes'),w.validated_minutes,w.war_name);
const eligibility=ended.filter((s:any)=>s.validation_status!=='homologado').map((s:any)=>{
  const e=latest.get(s.assignment_id);
  const points=d.points.filter((p:any)=>p.assignment_id===s.assignment_id);
  const entries=points.filter((p:any)=>p.point_type==='entrada');
  const exits=points.filter((p:any)=>p.point_type==='saida');
  const reports=d.reports.filter((r:any)=>r.assignment_id===s.assignment_id);
  const reasons:string[]=[];
  if(current.has(s.assignment_id)) reasons.push('Já existe ficha de execução: conferir versão');
  if(!e||!['respondida','liberada'].includes(e.status)) reasons.push('Aguardar ficha respondida do avaliador');
  if(e&&['respondida','liberada'].includes(e.status)){
    // A validação é apenas estrutural; não declara identidade/WhatsApp conferidos.
    const form=evaluationBodySchema.safeParse({evaluatorName:e.evaluator_name,evaluatorUnit:e.evaluator_unit,serviceCode:s.activity_code,ratings:e.ratings,details:e.details,guidance:e.guidance??'',incident:e.incident,incidentNote:e.incident_note??'',confirmed:true});
    if(!form.success) reasons.push('Ficha estruturalmente incompleta');
    if(e.context_matches!==true) reasons.push('Contexto da avaliação divergente');
    if(e.incident!==false) reasons.push('Ocorrência na avaliação');
  }
  if(entries.length!==1||exits.length!==1) reasons.push('Ponto de entrada/saída ausente ou não único');
  if(points.some((p:any)=>!['dentro','praia_livre'].includes(p.location_status))) reasons.push('Localização exige decisão humana');
  if(points.some((p:any)=>p.student_id!==s.student_id)) reasons.push('Ponto de outro cadete');
  if(d.handovers.some((h:any)=>[h.outgoing_shift_id,h.incoming_shift_id].includes(s.shift_id))) reasons.push('Passagem de serviço exige conferência');
  if(!d.cadets.find((c:any)=>c.id===s.student_id)?.active) reasons.push('Cadete inativo');
  if(s.assignment_id==='f6e59a76-35e2-4d81-b790-b666f2d1618f') reasons.push('Ficha USB menciona viatura AR 049');
  if(s.shift_date<'2026-11-14'||s.shift_date>'2026-11-19') reasons.push('Fora do período confirmado pela Coordenação');
  const entry=entries[0],exit=exits[0];
  if(entry&&exit&&(Date.parse(exit.recorded_at)<=Date.parse(entry.recorded_at)||Date.parse(exit.recorded_at)>now)) reasons.push('Sequência dos pontos inválida');
  const technicalObserved=e?.details?.technicalRatings?Object.values(e.details.technicalRatings).filter(v=>v!=='nao_observado').length:null;
  const commonObserved=e?.ratings?Object.values(e.ratings).filter(v=>v!=='nao_observado').length:null;
  return {assignment_id:s.assignment_id,student_id:s.student_id,name:s.war_name,date:s.shift_date,activity:s.activity_code,planned_minutes:s.planned_minutes,starts_at:s.starts_at,ends_at:s.ends_at,evaluation_id:e?.id,evaluation_version:e?.version,evaluation_status:e?.status,supervisor_name:e?.evaluator_name,entry,exit,reports,reasons,eligible:!reasons.length,proposed_minutes:!reasons.length?(s.activity_code==='guarda_vida'?540:s.planned_minutes):null,academic_insufficient_observation:technicalObserved!==null&&(technicalObserved<1||(commonObserved??0)<3)};
});
const eligible=eligibility.filter((r:any)=>r.eligible);
assert.equal(eligibility.length,37);
assert.equal(eligible.length,20);
assert.equal(sum(eligible,'proposed_minutes'),15300);
const workload=d.workload.map((w:any)=>{
  const delta=sum(eligible.filter((r:any)=>r.student_id===w.student_id),'proposed_minutes');
  return {student_id:w.student_id,name:w.war_name,number:w.student_number,before_minutes:w.validated_minutes,proposed_minutes:delta,after_minutes:w.validated_minutes+delta,required_minutes:w.required_minutes,percent_before:w.validated_minutes/w.required_minutes*100,percent_after:(w.validated_minutes+delta)/w.required_minutes*100};
});
const batchId='eca42755-32ea-5d15-a59f-b4ec799c9677';
const minute=(s:string,offset=0)=>new Date(Math.floor(Date.parse(s)/60000)*60000+offset*60000).toISOString();
const payload={batchId,actorId:'3c374559-2460-4afc-bfb9-95191fd5c1d5',programId:d.program.id,sourceSnapshotSha256:createHash('sha256').update(raw).digest('hex'),authorization:{date:'2026-11-20',scope:'Serviços iniciados de 14 a 19/11/2026',fullCredit:'Carga integral quando houve liberação ou apresentação determinada pela Coordenação',periodConfirmation:'Confirmo para todos esses serviços',beach:'Sim, considerar os dois períodos de 30 minutos',noExtraAutomaticLabel:true},rows:eligible.map((r:any)=>({...r,approved_minutes:r.proposed_minutes,actual_starts_at:minute(r.entry.recorded_at,r.activity==='guarda_vida'?-30:0),actual_ends_at:minute(r.exit.recorded_at,r.activity==='guarda_vida'?30:0),attendance_status:'parcial',paper_reference:`Avaliação digital ${r.evaluation_id} · v${r.evaluation_version} · Coordenação 20/11/2026 · lote ${batchId}`,decision_reason:'Por determinação da Coordenação em 20/11/2026: carga integral nos serviços de 14–19/11, com apresentações/liberações para prova, instruções e TAF confirmadas neste chat. Horários efetivos transcritos dos pontos em minutos; fontes preservadas.'+(r.activity==='guarda_vida'?' Praia: mais 30min de mobilização e 30min de desmobilização, confirmados pela Coordenação.':''),occurrence_reason:'Jornada com apresentação/liberação determinada pela Coordenação.'}))};
for(const r of payload.rows){assert.ok(r.paper_reference.length<=200);assert.ok(r.decision_reason.length<=500);}
const before=sum(d.workload,'validated_minutes'),required=sum(d.workload,'required_minutes');
const result={checked_at:d.checked_at,source:input,sourceSha256:payload.sourceSnapshotSha256,summary:{pending:37,evaluationsReceived:28,waitingEvaluator:9,eligible:20,remaining:17,before_minutes:before,proposed_minutes:15300,after_minutes:before+15300,required_minutes:required,percent_before:before/required*100,percent_after:(before+15300)/required*100,ledger_unique:d.ledger.length,ended:ended.length,homologated:ended.length-37,future:active.length-ended.length},eligibility,workload,payload};
writeFileSync('docs/evidencias/planejamento-homologacoes-pendentes-2026-11-20.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result.summary));
