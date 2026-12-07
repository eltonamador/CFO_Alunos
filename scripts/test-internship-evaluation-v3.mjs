import { readFile, writeFile } from 'node:fs/promises';

/** Extensão da suíte PostgreSQL descartável; nenhum dado de produção é escrito. */
export async function testEvaluationV3({db,scalar,check,deny,coord,student}) {
 const extract=async(file,name)=>{
  const s=await readFile(`supabase/migrations/${file}`,'utf8');
  const start=s.indexOf(`create or replace function ${name}(`);
  return s.slice(start,s.indexOf('$$;',s.indexOf('as $$',start))+3);
 };
 await db.exec('reset role');
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[coord]);
 const hash=()=>scalar("select md5(string_agg(to_jsonb(t)::text,'' order by id)) from internship_score_conversions t");
 const beforeHash=await hash();
 const beforeReviews=await scalar("select md5(string_agg(to_jsonb(t)::text,'' order by id)) from internship_score_reviews t");
 await db.exec(`alter table internship_activity_types add code text;
 alter table internship_evaluations add token_hash text, add recipient_name text,add recipient_contact text;
 alter table internship_evaluations alter id set default gen_random_uuid();
 create function internship_can_manage() returns boolean language sql stable as $$select exists(select 1 from profiles where id=auth.uid() and role='coordenacao' and active)$$;
 create table fixture_evaluation_context(assignment_id uuid primary key, context jsonb);
 create function internship_evaluation_context(p_id uuid) returns jsonb language sql stable as $$select context from fixture_evaluation_context where assignment_id=p_id$$;`);
 for(const name of ['public.internship_evaluation_ready_at','public.internship_submit_evaluation','public.internship_record_paper_evaluation']) await db.exec(await extract('0120_internship_midpoint_evaluation_and_beach_gps.sql',name));
 // Existing wrapper grants are preserved by CREATE OR REPLACE in the migration.
 const old=await readFile('supabase/migrations/0104_internship_evaluation_operational_details.sql','utf8');
 await db.exec(old.slice(old.indexOf('create function public.internship_submit_evaluation_v2'),old.indexOf('create or replace function public.internship_my_evaluations')));
 await db.exec(await readFile('supabase/migrations/20261016164723_internship_evaluation_annex_iv_v3.sql','utf8'));
 check(await hash(),beforeHash,'migração preserva todas as conversões');
 check(await scalar("select md5(string_agg(to_jsonb(t)::text,'' order by id)) from internship_score_reviews t"),beforeReviews,'migração preserva decisões');
 const keys=['pontualidade','seguranca','tecnica','equipe','postura','aprendizagem'];
 const ratings=Object.fromEntries(keys.map(k=>[k,'esperado']));
 const details={formVersion:3,observedFact:'Fato objetivo de teste',evaluatorFunction:'comandante',evaluatorFunctionOther:'',vehiclePrefix:'',occurrenceCount:0,activities:[],technicalRatings:{usb_abordagem:'esperado',usb_cuidado:'esperado'},positiveNote:'',feedbackGiven:'sim',coordinationNotified:false};
 const src={context:{activity_name:'USB — APH'},status:'liberada',submitted_at:'2026-10-16T12:00:00Z',ratings,details,guidance:'Orientação de teste'};
 const calc=s=>scalar('select internship_scoring.calculate($1)',[s]);
 let r=await calc(src);check(r.shiftScore,8,'v3 normal');check(r.calculationVersion,'anexo-iv-ficha3-v1','nova versão');
 const allZero={...src,ratings:Object.fromEntries(keys.map(k=>[k,'insuficiente'])),details:{...details,technicalRatings:{usb_abordagem:'insuficiente',usb_cuidado:'insuficiente'}}};
 r=await calc(allZero);check(r.shiftScore,0,'I é zero válido');check(r.common.observed,6,'I conta como observado');check(r.technical.observed,2,'I técnico observado');
 const limit={...src,ratings:{...ratings,pontualidade:'insuficiente',seguranca:'acima',tecnica:'esperado',equipe:'nao_observado',postura:'nao_observado',aprendizagem:'nao_observado'},details:{...details,technicalRatings:{usb_abordagem:'insuficiente',usb_cuidado:'nao_observado'}}};
 r=await calc(limit);check(r.commonScore,6,'I participa do denominador e N não');check(r.shiftScore,2.4,'limite 50% com zero técnico');
 for(const override of [{ratings:{...ratings,tecnica:''}},{ratings:{...ratings,tecnica:null}},{ratings:{...ratings,extra:'acima'}},{details:{...details,technicalRatings:{usb_abordagem:'nao_observado',usb_cuidado:'nao_observado'}}},{duplicate_assignment:true},{status:'devolvida'}])check((await calc({...src,...override})).status,'pendente','lacunas, dois N e incompatibilidades continuam pendentes');
 for(const code of ['reforco','insuficiente']) {
  const low={...src,ratings:{...ratings,seguranca:code}};
  check((await calc({...low,guidance:''})).status,'pendente',`${code} exige orientação`);
  check((await calc({...low,details:{...details,observedFact:''}})).status,'pendente',`${code} exige fato`);
  await deny('select internship_validate_evaluation_basis($1,$2,$3)',[low.ratings,{...details,observedFact:''},'Orientação informada']);
 }
 const thirds={...src,ratings:{...ratings,pontualidade:'acima'}};
 r=await calc(thirds);check(r.commonScore,8.33,'média comum arredondada');check(r.shiftScore,8.13,'plantão arredondado depois dos blocos');
 check((await scalar('select internship_scoring.block_v3($1,$2)',[{a:'acima',b:'esperado',c:'esperado'},['a','b','c']])).score,8.67,'arredondamento sobe');
 for(const [name,technicalRatings] of [['AR',{ar_preparo:'insuficiente',ar_apoio:'esperado'}],['Praia',{praia_prevencao:'insuficiente',praia_apoio:'esperado'}]])check((await calc({...src,context:{activity_name:name},details:{...details,technicalRatings}})).shiftScore,5.6,`I em ${name}`);
 const legacy={...src,details:{formVersion:2,technicalRatings:details.technicalRatings}};
 check(await calc(legacy),await scalar('select internship_scoring.calculate_legacy($1)',[legacy]),'v2 conserva fórmula e memória integrais');
 check((await calc({...allZero,details:{...allZero.details,formVersion:2}})).status,'pendente','I não é retroativo na v2');
 for(const code of ['usb','ar','guarda_vida']) {
  const tech=code==='usb'?details.technicalRatings:code==='ar'?{ar_preparo:'esperado',ar_apoio:'insuficiente'}:{praia_prevencao:'insuficiente',praia_apoio:'esperado'};
  await scalar('select internship_validate_evaluation_details($1,$2)',[{...details,technicalRatings:tech},code]);check(true,true,`validação ${code}`);
 }
 for(const bad of [{...details,observedFact:null},{...details,observedFact:undefined},{...details,technicalRatings:{ar_preparo:'insuficiente',ar_apoio:'esperado'}},{...details,extra:true}])await deny('select internship_validate_evaluation_details($1,$2)',[bad,'usb']);
 const legacyDetails={...details,formVersion:2};delete legacyDetails.observedFact;
 await scalar('select internship_validate_evaluation_details($1,$2)',[legacyDetails,'usb']);
 await deny('select internship_validate_evaluation_basis($1,$2,$3)',[allZero.ratings,legacyDetails,'Orientação de teste']);
 // Real persistence functions with synthetic Auth/context fixtures.
 const activity='99000000-0000-4000-8000-000000000001', shift='99000000-0000-4000-8000-000000000002', assignment='99000000-0000-4000-8000-000000000003', evaluation='99000000-0000-4000-8000-000000000004';
 const token='a'.repeat(64);const context={activity_name:'USB — APH',starts_at:'2020-01-01T00:00:00Z',ends_at:'2020-01-01T12:00:00Z'};
 await db.query('insert into internship_activity_types values($1,$2,$3)',[activity,'USB — APH','usb']);
 await db.query("insert into internship_shifts values($1,$2,'publicado','2020-01-01','2020-01-02')",[shift,activity]);
 await db.query("insert into internship_assignments values($1,$2,$3,'escalado')",[assignment,student,shift]);
 await db.query('insert into fixture_evaluation_context values($1,$2)',[assignment,context]);
 await db.query("insert into internship_evaluations(id,assignment_id,student_id,version,context,status,token_hash,expires_at) values($1,$2,$3,1,$4,'aguardando',encode(extensions.digest($5,'sha256'),'hex'),now()+interval '1 day')",[evaluation,assignment,student,context,token]);
 const submit=d=>scalar("select internship_submit_evaluation_v2($1,'Capitão Teste','GBM', $2,'Orientação de teste',false,'',true,$3)",[token,allZero.ratings,d]);
 await db.exec('set role anon');
 await deny('select internship_submit_evaluation($1,$2,$3,$4,$5,$6,$7,$8)',[token,'Capitão Teste','GBM',ratings,'',false,'',true],'entrada antiga não contorna validação');
 await deny("select internship_submit_evaluation_v2($1,'Capitão Teste','GBM',$2,'Orientação de teste',false,'',true,$3)",[token,allZero.ratings,{...details,observedFact:''}],'fato vazio bloqueado via RPC');
 await deny("select internship_submit_evaluation_v2($1,'Capitão Teste','GBM',$2,'Orientação de teste',false,'',true,$3)",[token,ratings,legacyDetails],'digital não permite downgrade');
 check(await submit(allZero.details),evaluation,'RPC real aceita I e a ficha completa');
 await deny("select internship_submit_evaluation_v2($1,'Capitão Teste','GBM',$2,'Orientação de teste',false,'',true,$3)",[token,allZero.ratings,allZero.details],'envio duplicado negado');
 await deny('select public.internship_score_workspace()');
 await db.exec('reset role');
 check(await scalar('select details from internship_evaluations where id=$1',[evaluation]),allZero.details,'respostas persistidas sem alteração');
 await db.query("update internship_evaluations set status='liberada' where id=$1",[evaluation]);
 const conversion=await scalar('select to_jsonb(c) from internship_score_conversions c where evaluation_id=$1',[evaluation]);
 check(conversion.calculation_version,'anexo-iv-ficha3-v1','automação grava versão correta');check(conversion.result.shiftScore,0,'automação mantém zero');
 check(await scalar('select decision from internship_score_reviews where conversion_id=$1',[conversion.id]),'conferida','homologação automática mantida');
 await db.query("update internship_evaluations set status='liberada' where id=$1",[evaluation]);
 check(await scalar('select count(*)::int from internship_score_conversions where evaluation_id=$1',[evaluation]),1,'automação idempotente');
 await db.exec('set role authenticated');
 await scalar("select public.internship_score_review_internal($1,1,'desfeita','Revisão de teste')",[conversion.id]);
 await db.exec('reset role');await db.query("update internship_evaluations set status='liberada' where id=$1",[evaluation]);
 check(await scalar('select decision from internship_score_reviews where conversion_id=$1 order by sequence desc limit 1',[conversion.id]),'desfeita','automação preserva revogação');
 for(const role of ['anon','authenticated']) {
  await db.exec(`set role ${role}`);
  for(const fn of ['calculate_v3','calculate_legacy','modality_averages_v1'])await deny(`select internship_scoring.${fn}($1)`,[{}],'helpers privados');
  await db.exec('reset role');
 }
 for(const n of [2,3,4,5,6]) {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`]);await db.exec('set role authenticated');
  await deny('select public.internship_score_workspace()');
  await deny("select internship_record_paper_evaluation_v2($1,'Capitão Teste','GBM',$2,'Orientação de teste',false,'','Documento teste',$3)",[assignment,ratings,details]);
  await db.exec('reset role');
 }
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[coord]);
 await db.exec('set role authenticated');
 await scalar("select public.internship_score_review_internal($1,2,'restaurada','Restauração de teste')",[conversion.id]);
 await db.exec('reset role');
 await db.query("update internship_evaluations set guidance='Orientação corrigida em fixture' where id=$1",[evaluation]);
 await db.exec('set role authenticated');
 const corrected=await scalar("select public.internship_score_recalculate($1,'Correção de teste preservando histórico')",[conversion.id]);
 check(await scalar('select calculation_version from internship_score_conversions where id=$1',[corrected]),'anexo-iv-ficha3-v1','recálculo mantém versão nova');
 check(await scalar('select decision from internship_score_reviews where conversion_id=$1',[corrected]),'pendente','correção não sobrescreve decisão');
 // Transcrição física conserva a escolha do modelo; os dados vêm da própria ficha.
 const paper=await scalar("select internship_record_paper_evaluation_v2($1,'Capitão Teste','GBM',$2,'Orientação de teste',false,'','Documento teste',$3)",[assignment,allZero.ratings,allZero.details]);
 await db.exec('reset role');
 check(await scalar("select details->>'formVersion' from internship_evaluations where id=$1",[paper]),'3','transcrição atual aceita I');
 await db.exec('set role authenticated');
 const oldPaper=await scalar("select internship_record_paper_evaluation_v2($1,'Capitão Teste','GBM',$2,'Orientação de teste',false,'','Documento antigo',$3)",[assignment,ratings,legacyDetails]);
 await db.exec('reset role');
 check(await scalar('select details from internship_evaluations where id=$1',[oldPaper]),legacyDetails,'transcrição antiga preserva todos os campos');
 // Optional anonymized read-only production snapshot: no imports into production or test tables.
 if(process.env.CFO_EVALUATION_AUDIT) {
  const audit=JSON.parse(await readFile(process.env.CFO_EVALUATION_AUDIT,'utf8'));
  const rows=audit.rows;
  const oldAvg=await scalar('select internship_scoring.modality_averages_v1($1)',[rows]);
  const newAvg=await scalar('select internship_scoring.with_overall_partial(internship_scoring.modality_averages($1))',[rows]);
  check(newAvg.includedCount,oldAvg.includedCount,'simulação preserva notas elegíveis');
  check(newAvg.groupsWithScores,oldAvg.groupsWithScores,'simulação preserva cobertura');
  let roundedGroups=0,displayChanges=0,maxDelta=0,hypotheticalShiftChanges=0;
  for(const s of newAvg.students)for(const [key,v] of Object.entries(s.modalities)){
    const prior=oldAvg.students.find(x=>x.studentId===s.studentId).modalities[key];
    check(v.members,prior.members,'membros/decisões da média intactos');
    if(v.average!==prior.average){roundedGroups++;maxDelta=Math.max(maxDelta,Math.abs(v.average-prior.average));}
    if(v.average!==null&&v.average.toFixed(2)!==prior.average.toFixed(2))displayChanges++;
  }
  for(const row of rows){
   check(await calc(row.source),await scalar('select internship_scoring.calculate_legacy($1)',[row.source]),'conversão antiga não muda');
   if(row.result.shiftScore!==null){const x=await calc({...row.source,guidance:'Apenas hipótese de simulação',details:{...row.source.details,formVersion:3,observedFact:'Apenas hipótese de simulação'}});if(Number(row.result.shiftScore.toFixed(2))!==x.shiftScore)hypotheticalShiftChanges++;}
  }
  const report={records:rows.length,included:newAvg.includedCount,pending:newAvg.excludedCount,means:newAvg.groupsWithScores,historicalCommon:newAvg.historicalCommonCount,roundedGroups,displayChanges,maxDelta,hypotheticalShiftChanges,policy:'Notas existentes preservadas; ficha v3 e arredondamento por bloco somente para novas fichas. Média derivada v2 arredonda ao final.'};
  await writeFile('/private/tmp/cfo-evaluation-v3-simulation.json',JSON.stringify(report,null,2));console.log('Simulação:',JSON.stringify(report));
 }
}
