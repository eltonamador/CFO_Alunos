/** Banco PostgreSQL descartável. Usa a migration real e fixtures mínimas para Auth/origens.
 * npm install --prefix /private/tmp/cfo-score-db-runtime --no-save @electric-sql/pglite@0.5.8
 * node scripts/test-internship-scoring-db.mjs
 * CFO_SCORE_SOURCES permite simular um snapshot somente de leitura do acervo real.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const requireRuntime=createRequire(`${process.env.CFO_SCORE_RUNTIME??'/private/tmp/cfo-score-db-runtime'}/package.json`);
const {PGlite}=requireRuntime('@electric-sql/pglite');
const {pgcrypto}=requireRuntime('@electric-sql/pglite/contrib/pgcrypto');
const db=new PGlite({extensions:{pgcrypto}});
let count=0;
const check=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);count++;};
const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
const deny=async(sql,args=[],label='permissão negada')=>{await assert.rejects(()=>db.query(sql,args),e=>['42501','23514','40001'].includes(e.code),label);count++;};
const coord='00000000-0000-4000-8000-000000000001';
const student='00000000-0000-4000-8000-000000000010';
try {
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create schema extensions;create extension pgcrypto with schema extensions;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table public.profiles(id uuid primary key,role text,active boolean);
 create table public.students(id uuid primary key);
 create table public.internship_assignments(id uuid primary key);
 create table public.internship_evaluations(id uuid primary key,assignment_id uuid,student_id uuid,version integer,context jsonb,source text,status text,ratings jsonb,details jsonb,created_at timestamptz,created_by uuid,submitted_at timestamptz,evaluator_name text,evaluator_unit text,guidance text,incident boolean,incident_note text,paper_reference text,reviewed_at timestamptz,reviewed_by uuid,review_note text);
 grant usage on schema public,auth,extensions to authenticated,anon;
 grant select on public.profiles to authenticated;
 alter table public.profiles enable row level security;
 create policy own_profile on public.profiles for select to authenticated using (id=auth.uid());
 alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
 insert into public.students values('${student}');
 `);
 await db.exec(await readFile('supabase/migrations/20261015220048_internship_internal_scores_package_one.sql','utf8'));
 for(let i=1;i<=6;i++){
  const id=`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
  await db.query('insert into auth.users values($1)',[id]);
  await db.query('insert into profiles values($1,$2,$3)',[id,['coordenacao','aluno','secretaria','instrutor','aluno','coordenacao'][i-1],i!==6]);
 }
 const common=Object.fromEntries(['pontualidade','seguranca','tecnica','equipe','postura','aprendizagem'].map(k=>[k,'esperado']));
 const source={status:'liberada',submitted_at:'2026-10-10T12:00:00-03:00',context:{activity_name:'USB — APH',starts_at:'2026-10-09T18:00:00-03:00'},ratings:common,details:{formVersion:2,technicalRatings:{usb_abordagem:'acima',usb_cuidado:'reforco'}}};
 const calc=s=>scalar('select internship_scoring.calculate($1::jsonb)',[s]);
 let r=await calc(source);
 check(r.commonScore,8,'média comum');check(r.technicalScore,7.5,'média técnica');check(r.shiftScore,7.7,'peso 40/60');check(r.status,'calculada','ficha compatível');
 r=await calc({...source,ratings:{...common,tecnica:'nao_observado',equipe:'nao_observado',postura:'nao_observado'},details:{formVersion:2,technicalRatings:{usb_abordagem:'nao_observado',usb_cuidado:'reforco'}}});
 check(r.shiftScore,6.2,'limite exato 50%, N fora da média');check(r.common.observed,3,'3 comuns');check(r.technical.observed,1,'1 técnico');check(r.common.applicable,6,'critério agrupado não desdobrado');
 for(const ratings of [{...common,tecnica:'',equipe:null},{...common,seguranca:'nao_observado',tecnica:'nao_observado',postura:'nao_observado',equipe:'nao_observado'},{...common,tecnica:'insuficiente'},{...common,extra:'esperado'}]){
  r=await calc({...source,ratings});check(r.status,'pendente','lacunas ou incompatibilidade');check(r.shiftScore,null,'sem nota inventada');
 }
 const missing={...common};delete missing.tecnica;
 r=await calc({...source,ratings:missing});check(r.common.missing,1,'chave ausente');check(r.common.notObserved,0,'vazio não é N');check(r.commonScore,null,'bloco incompleto sem nota');
 r=await calc({...source,ratings:Object.fromEntries(Object.keys(common).map(k=>[k,'nao_observado']))});check(r.shiftScore,null,'todos N sem nota');check(r.commonScore,null,'todos N sem média');
 r=await calc({...source,details:{}});check(r.commonScore,8,'v1 conserva cálculo comum');check(r.shiftScore,null,'v1 sem nota de plantão');check(r.technical.applicable,0,'v1 sem inventar critérios técnicos');
 for(const details of [{formVersion:3},{formVersion:'2'},null]){r=await calc({...source,details});check(r.status,'pendente','versão desconhecida');}
 for(const [activity,keys] of [['AR — Salvamento',['ar_preparo','ar_apoio']],['Guarda-vida',['praia_prevencao','praia_apoio']]]){
  r=await calc({...source,context:{activity_name:activity},details:{formVersion:2,technicalRatings:Object.fromEntries(keys.map(k=>[k,'acima']))}});check(r.shiftScore,9.2,activity);
 }
 for(const override of [{context:{activity_name:'Dia ao 1º Ano'}},{status:'devolvida'},{submitted_at:null},{duplicate_assignment:true}])check((await calc({...source,...override})).status,'pendente','origem não elegível');
 const id='00000000-0000-4000-8000-000000000100';const assignment='00000000-0000-4000-8000-000000000200';
 await db.query('insert into internship_assignments values($1)',[assignment]);
 await db.query(`insert into internship_evaluations(id,assignment_id,student_id,version,context,source,status,ratings,details,created_at,created_by,submitted_at,evaluator_name) values($1,$2,$3,1,$4,'digital','liberada',$5,$6,now(),$7,$8,'Oficial de teste')`,[id,assignment,student,source.context,common,source.details,coord,source.submitted_at]);
 const before=await scalar('select to_jsonb(e) from internship_evaluations e where id=$1',[id]);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[coord]);await db.exec('set role authenticated');
 const preview=await scalar('select public.internship_score_preview()');check(preview.rows.length,1,'prévia');
 check(await scalar('select count(*)::int from public.internship_score_conversions'),0,'simulação não grava');
 await deny("select public.internship_score_process('stale','historica','Teste autorizado')",[],'hash antigo rejeitado');
 const batch=await scalar("select public.internship_score_process($1,'historica','Teste autorizado')",[preview.previewHash]);
 check(batch.inserted,1,'processado');check(batch.calculated,1,'calculado');
 check((await scalar("select public.internship_score_process($1,'historica','Teste autorizado')",[preview.previewHash])).repeated,true,'repetição idempotente');
 let rows=await scalar('select public.internship_score_list()');const conversion=rows[0].id;
 await scalar("select public.internship_score_review($1,0,'conferida','historica',null,'Autorização da Coordenação','Conferência de teste')",[conversion]);
 await deny("select public.internship_score_review($1,0,'pendente','historica',null,'Autorização da Coordenação','Conferência de teste')",[conversion],'conferência concorrente desatualizada');
 await deny("select public.internship_score_review($1,1,'conferida','vigente','2026-10-11','Ato posterior','Tentativa de retroatividade')",[conversion]);
 await scalar("select public.internship_score_review($1,1,'desfeita','historica',null,'Autorização da Coordenação','Desfazer conversão de teste')",[conversion]);
 check((await scalar('select public.internship_score_preview()')).rows.length,0,'lote não recria conversão desfeita');
 await deny("select public.internship_score_review($1,2,'conferida','historica',null,'Autorização da Coordenação','Conferência de teste')",[conversion]);
 await scalar("select public.internship_score_review($1,2,'restaurada','historica',null,'Autorização da Coordenação','Restaurar conversão de teste')",[conversion]);
 await deny("select public.internship_score_recalculate($1,'Recalcular sem mudança')",[conversion]);
 for(const t of ['internship_score_conversions','internship_score_batches','internship_score_reviews']){
  await deny(`delete from public.${t}`,[],'coordenação sem delete direto');
  await deny(`update public.${t} set id=id`,[],'coordenação sem update direto');
 }
 await db.exec('reset role');
 check(await scalar('select to_jsonb(e) from internship_evaluations e where id=$1',[id]),before,'origem intacta após processamento e reversão');
 // Correção de origem apenas em fixture descartável; nunca em produção.
 await db.query("update internship_evaluations set ratings=jsonb_set(ratings,'{pontualidade}','\"acima\"') where id=$1",[id]);
 await db.exec('set role authenticated');
 check((await scalar('select public.internship_score_list()'))[0].sourceChanged,true,'detecta alteração da origem');
 const revision=await scalar("select public.internship_score_recalculate($1,'Origem corrigida em fixture')",[conversion]);
 rows=await scalar('select public.internship_score_list()');check(rows.length,2,'nova revisão preserva anterior');check(rows.find(r=>r.id===conversion).reviews.length,3,'decisões anteriores intactas');check(rows.find(r=>r.id===revision).reviews[0].decision,'pendente','nova revisão não herda conferência');
 const forbidden=[2,3,4,5,6];
 for(const i of forbidden){
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`]);
  for(const t of ['internship_score_conversions','internship_score_batches','internship_score_reviews'])check(await scalar(`select count(*)::int from ${t}`),0,`RLS perfil ${i}`);
  await deny('select public.internship_score_preview()');await deny('select public.internship_score_list()');
  await deny("select public.internship_score_process($1,'historica','Tentativa sem permissão')",[preview.previewHash]);
  await deny("select public.internship_score_review($1,0,'conferida','historica',null,'Sem permissão','Sem permissão')",[revision]);
  await deny("select public.internship_score_recalculate($1,'Tentativa sem permissão')",[revision]);
 }
 await db.exec('reset role; set role anon');
 await deny('select public.internship_score_list()');await deny('select * from public.internship_score_conversions');
 await db.exec('reset role');
 check(await scalar("select count(*)::int from public.internship_score_conversions where academic_effect"),0,'nenhum efeito acadêmico');
 // Exceção histórica: 24 origens congeladas antes de habilitar o novo fluxo.
 await db.exec('reset role');
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[coord]);
 const historicSource={...source,ratings:{...common,pontualidade:'acima',postura:'nao_observado',aprendizagem:'nao_observado'},details:{formVersion:2,technicalRatings:{usb_abordagem:'nao_observado',usb_cuidado:'nao_observado'}}};
 for(let i=1;i<=24;i++){
  const eid=`10000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
  const aid=`20000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
  await db.query('insert into internship_assignments values($1)',[aid]);
  await db.query(`insert into internship_evaluations(id,assignment_id,student_id,version,context,source,status,ratings,details,created_at,created_by,submitted_at,evaluator_name) values($1,$2,$3,1,$4,'digital','liberada',$5,$6,now(),$7,$8,'Oficial histórico')`,[eid,aid,student,historicSource.context,historicSource.ratings,historicSource.details,coord,historicSource.submitted_at]);
 }
 await db.exec('set role authenticated');
 const oldPreview=await scalar('select public.internship_score_preview()');
 check(oldPreview.rows.length,24,'24 históricos antes da exceção');
 check(oldPreview.rows.every(r=>r.result.status==='pendente'),true,'regra original continua exigindo observação técnica');
 await scalar("select public.internship_score_process($1,'historica','Autorização histórica de teste')",[oldPreview.previewHash]);
 await db.exec('reset role');
 const originalHash=await scalar("select md5(string_agg(to_jsonb(e)::text,'' order by id)) from internship_evaluations e");
 const priorConversions=await scalar("select jsonb_agg(to_jsonb(c) order by id) from internship_score_conversions c");
 await db.exec(await readFile('supabase/migrations/20261015224254_internship_historical_common_exception.sql','utf8'));
 const historicalCalc=s=>scalar('select internship_scoring.historical_common($1::jsonb)',[s]);
 const historical=await historicalCalc(historicSource);
 check(historical.recordScore,8.5,'média 8,5 preservada com peso 100%, sem redução para 3,4');
 check(historical.shiftScore,null,'regra regular continua sem nota de plantão válida');
 check(historical.technicalScore,null,'N não vira zero');
 check(historical.technical.criteria.map(c=>[c.answer,c.points]),[['nao_observado',null],['nao_observado',null]],'dois N intactos');
 check(historical.historicalException.officialFormalizationRequired,true,'exige formalização oficial');
 check(historical.academicEffect,false,'nenhum efeito acadêmico');
 for(const override of [
  {ratings:{...historicSource.ratings,seguranca:''}},
  {ratings:{...historicSource.ratings,equipe:'nao_observado',tecnica:'nao_observado'}},
  {details:{formVersion:2,technicalRatings:{usb_abordagem:'nao_observado',usb_cuidado:''}}},
  {details:source.details},{details:{}},{status:'devolvida'},{duplicate_assignment:true},
 ])await deny('select internship_scoring.historical_common($1::jsonb)',[{...historicSource,...override}],'exceção não dispensa outras incompatibilidades');
 await db.exec('set role authenticated');
 let h=await scalar('select public.internship_score_historical_preview()');
 check(h.scopeCount,24,'escopo congelado');check(h.rows.length,24,'simulação inclui somente24');
 check(await scalar('select count(*)::int from internship_score_conversions'),26,'simulação não grava');
 const hid=h.rows[0].conversionId;
 await db.exec('begin;reset role');
 await db.query("update internship_evaluations set ratings=jsonb_set(ratings,'{equipe}','\"acima\"') where id=$1",[h.rows[0].evaluationId]);
 await db.exec('set role authenticated');
 check((await scalar('select public.internship_score_historical_preview()')).blocked.length,1,'alteração posterior impede exceção');
 await deny('select public.internship_score_historical_process($1)',[h.previewHash],'hash defasado');
 await db.exec('rollback');
 await db.exec('begin');
 await scalar("select public.internship_score_review($1,0,'pendente','historica',null,'Coordenação de teste','Análise manual em andamento')",[hid]);
 check((await scalar('select public.internship_score_historical_preview()')).blocked.length,1,'decisão manual não é sobrescrita');
 await deny('select public.internship_score_historical_process($1)',[h.previewHash]);
 await db.exec('rollback');
 const hb=await scalar('select public.internship_score_historical_process($1)',[h.previewHash]);
 check(hb.inserted,24,'24 novas revisões');
 check((await scalar('select public.internship_score_historical_process($1)',[h.previewHash])).repeated,true,'idempotência histórica');
 let hr=await scalar('select public.internship_score_list()');
 const hc=hr.find(r=>r.supersedesId===hid);
 check(hc.revision,2,'revisão original preservada');
 check(hc.reviews.length,0,'não inventa conferência humana');
 check(hc.initialApplicability,'historica','aplicação exclusivamente histórica');
 const afterPreview=await scalar('select public.internship_score_historical_preview()');
 check(afterPreview.completed,24,'todos processados');check(afterPreview.rows.length,0,'reprocessamento sem novos registros');
 await deny("select public.internship_score_review($1,0,'conferida','vigente','2026-10-01','Ato de teste','Conferência de teste')",[hc.id],'não classifica exceção como vigente');
 await deny("select public.internship_score_review($1,0,'pendente','nao_confirmada',null,'Fundamento de teste','Correção de teste')",[hc.id]);
 await scalar("select public.internship_score_review($1,0,'conferida','historica',null,'Autorização de teste','Conferência interna')",[hc.id]);
 await scalar("select public.internship_score_review($1,1,'desfeita','historica',null,'Autorização de teste','Desfazer somente conversão')",[hc.id]);
 check((await scalar('select public.internship_score_historical_process($1)',[h.previewHash])).repeated,true,'repetir não restaura conversão desfeita');
 check((await scalar('select public.internship_score_list()')).find(r=>r.id===hc.id).reviews[0].decision,'desfeita','decisão preservada');
 await scalar("select public.internship_score_review($1,2,'restaurada','historica',null,'Autorização de teste','Restaurar explicitamente')",[hc.id]);
 for(const i of forbidden){
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`]);
  check(await scalar('select count(*)::int from internship_score_historical_scope'),0,`escopo privado perfil ${i}`);
  await deny('select public.internship_score_historical_preview()');
  await deny('select public.internship_score_historical_process($1)',[h.previewHash]);
  await deny('select internship_scoring.historical_common($1::jsonb)',[historicSource]);
 }
 await db.exec('reset role;set role anon');
 await deny('select public.internship_score_historical_preview()');
 await deny('select public.internship_score_historical_process($1)',[h.previewHash]);
 await deny('select * from internship_score_historical_scope');
 await db.exec('reset role');
 check(await scalar("select md5(string_agg(to_jsonb(e)::text,'' order by id)) from internship_evaluations e"),originalHash,'todas as origens intactas');
 check(await scalar("select jsonb_agg(to_jsonb(c) order by id) from internship_score_conversions c where calculation_version='pacote1-v1'"),priorConversions,'todos os cálculos e revisões anteriores intactos');
 // Um novo registro idêntico, fora do conjunto congelado, nunca ganha exceção.
 await db.query("insert into internship_assignments values('20000000-0000-4000-8000-000000000025')");
 await db.query(`insert into internship_evaluations select '10000000-0000-4000-8000-000000000025','20000000-0000-4000-8000-000000000025',student_id,version,context,source,status,ratings,details,created_at,created_by,submitted_at,evaluator_name,evaluator_unit,guidance,incident,incident_note,paper_reference,reviewed_at,reviewed_by,review_note from internship_evaluations where id=$1`,[h.rows[0].evaluationId]);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[coord]);
 await db.exec('set role authenticated');
 check((await scalar('select public.internship_score_preview()')).rows[0].result.status,'pendente','nova avaliação permanece na regra regular');
 check((await scalar('select public.internship_score_historical_preview()')).scopeCount,24,'escopo não cresce');
 await deny('delete from internship_score_historical_scope');
 await deny('update internship_score_historical_scope set source_hash=source_hash');
 await db.exec('reset role');
 // Homologação automática: ativação única, sem fingir conferência humana.
 await db.exec(await readFile('supabase/migrations/20261015232614_internship_score_automatic_validation.sql','utf8'));
 const automationOriginHash=await scalar("select md5(string_agg(to_jsonb(e)::text,'' order by id)) from internship_evaluations e");
 const automationConversionHash=await scalar("select md5(string_agg(to_jsonb(c)::text,'' order by id)) from internship_score_conversions c");
 await db.exec('set role authenticated');
 let ap=await scalar('select public.internship_score_automation_preview()');
 check(ap.eligible,23,'23 históricos sem decisões elegíveis');check(ap.preservedDecisions,2,'2 decisões manuais preservadas');check(ap.queued,1,'um liberado não convertido');
 check(await scalar('select count(*)::int from internship_score_automation'),0,'simulação não ativa automação');
 await deny('select public.internship_score_automation_enable($1)',['stale']);
 await db.exec('begin');
 const untouched=hr.find(r=>r.result.historicalException && r.id!==hc.id && !r.superseded);
 await scalar("select public.internship_score_review_internal($1,0,'pendente','Questionamento do cadete')",[untouched.id]);
 await deny('select public.internship_score_automation_enable($1)',[ap.previewHash],'decisão concorrente invalida simulação');
 await db.exec('rollback');
 const activation=await scalar('select public.internship_score_automation_enable($1)',[ap.previewHash]);
 check(activation.validated,23,'23 homologadas em lote');check(activation.converted,1,'pendente futuro registrado');
 let ar=await scalar('select public.internship_score_list()');
 const automatic=ar.find(r=>r.id===untouched.id);
 check(automatic.reviews[0].origin,'automatica','auditoria distingue automação');
 check(automatic.reviews[0].created_by,coord,'autor da autorização rastreável');
 check(ar.find(r=>r.id===hc.id).reviews.length,3,'decisão existente intacta');
 check(ar.find(r=>r.id===revision).reviews[0].decision,'pendente','correção em análise preservada');
 check(ar.find(r=>r.evaluationId==='10000000-0000-4000-8000-000000000025').result.status,'pendente','NN futuro não herda exceção');
 check((await scalar('select public.internship_score_automation_enable($1)',[ap.previewHash])).repeated,true,'ativação idempotente');
 check(await scalar('select count(*)::int from internship_score_reviews where origin=\'automatica\''),23,'sem duplicar auditoria');
 await scalar("select public.internship_score_review_internal($1,1,'desfeita','Revogação por questionamento')",[automatic.id]);
 await scalar('select public.internship_score_automation_enable($1)',[ap.previewHash]);
 check((await scalar('select public.internship_score_list()')).find(r=>r.id===automatic.id).reviews[0].decision,'desfeita','repetição não revalida revogação');
 await deny("select public.internship_score_review_internal($1,1,'restaurada','Revalidação desatualizada')",[automatic.id]);
 await scalar("select public.internship_score_review_internal($1,2,'restaurada','Questionamento esclarecido')",[automatic.id]);
 check((await scalar('select public.internship_score_list()')).find(r=>r.id===automatic.id).reviews[0].origin,'manual','revalidação explícita rastreável');
 await db.exec('reset role');
 check(await scalar("select md5(string_agg(to_jsonb(e)::text,'' order by id)) from internship_evaluations e"),automationOriginHash,'homologação não altera origens');
 check(await scalar("select md5(string_agg(to_jsonb(c)::text,'' order by id)) from internship_score_conversions c where evaluation_id<>'10000000-0000-4000-8000-000000000025'"),automationConversionHash,'cálculos existentes intactos');
 const insertFuture=async(n,override={})=>{
  const eid=`30000000-0000-4000-8000-${String(n).padStart(12,'0')}`;const aid=`40000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
  const data={...source,...override};
  await db.query('insert into internship_assignments values($1)',[aid]);
  await db.query(`insert into internship_evaluations(id,assignment_id,student_id,version,context,source,status,ratings,details,created_at,created_by,submitted_at,evaluator_name) values($1,$2,$3,1,$4,'digital',$5,$6,$7,now(),$8,$9,'Oficial de teste')`,[eid,aid,student,data.context,data.status,data.ratings,data.details,coord,data.submitted_at]);
  return eid;
 };
 // O gatilho não exige nem atribui privilégios de Coordenação ao avaliador.
 await db.query("select set_config('request.jwt.claim.sub','',false)");
 const future=await insertFuture(1,{status:'enviada'});
 check(await scalar('select count(*)::int from internship_score_conversions where evaluation_id=$1',[future]),0,'enviada aguarda liberação pedagógica');
 await db.query("update internship_evaluations set status='liberada' where id=$1",[future]);
 let fc=await scalar('select to_jsonb(c) from internship_score_conversions c where evaluation_id=$1',[future]);
 check(fc.result.shiftScore,7.7,'conversão na liberação usa 40/60');
 check(await scalar('select origin from internship_score_reviews where conversion_id=$1',[fc.id]),'automatica','valida automaticamente na liberação');
 check(await scalar('select applicability from internship_score_reviews where conversion_id=$1',[fc.id]),'nao_confirmada','data de ativação não é vigência');
 await db.query("update internship_evaluations set status='liberada' where id=$1",[future]);
 check(await scalar('select count(*)::int from internship_score_conversions where evaluation_id=$1',[future]),1,'updates repetidos não duplicam');
 const futureNN=await insertFuture(2,{details:historicSource.details});
 check(await scalar("select result->>'status' from internship_score_conversions where evaluation_id=$1",[futureNN]),'pendente','NN futuro pendente');
 const futureEmpty=await insertFuture(3,{ratings:{...common,tecnica:''}});
 check(await scalar("select result->>'status' from internship_score_conversions where evaluation_id=$1",[futureEmpty]),'pendente','vazio futuro pendente');
 check(await scalar("select count(*)::int from internship_score_reviews r join internship_score_conversions c on c.id=r.conversion_id where c.evaluation_id=any($1::uuid[])",[[futureNN,futureEmpty]]),0,'incompatíveis não homologadas');
 const direct=await insertFuture(4);check(await scalar('select count(*)::int from internship_score_reviews r join internship_score_conversions c on c.id=r.conversion_id where c.evaluation_id=$1',[direct]),1,'insert liberado também automatizado');
 await db.query("update internship_evaluations set ratings=jsonb_set(ratings,'{pontualidade}','\"acima\"') where id=$1",[future]);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[coord]);await db.exec('set role authenticated');
 check((await scalar('select public.internship_score_list()')).find(r=>r.id===fc.id).sourceChanged,true,'mudança de origem suspende homologação efetiva');
 await deny("select public.internship_score_review_internal($1,1,'conferida','Revalidar sem recalcular')",[fc.id]);
 const corrected=await scalar("select public.internship_score_recalculate($1,'Correção da origem documentada')",[fc.id]);
 check((await scalar('select public.internship_score_list()')).find(r=>r.id===corrected).reviews[0].decision,'pendente','correção preserva decisão anterior e exige revisão explícita');
 await scalar("select public.internship_score_review_internal($1,1,'conferida','Correção conferida pela Coordenação')",[corrected]);
 check((await scalar('select public.internship_score_list()')).find(r=>r.id===corrected).reviews[0].decision,'conferida','correção revalidada sem presumir vigência');
 // Conversão simulada antes da liberação: conclusão automática sem apagar a revisão pendente.
 await db.exec('reset role');
 const waiting=await insertFuture(5,{status:'respondida'});
 await db.exec('set role authenticated');
 const waitingPreview=await scalar('select public.internship_score_preview()');
 await scalar("select public.internship_score_process($1,'nao_confirmada','Aguardando liberação da origem')",[waitingPreview.previewHash]);
 await db.exec('reset role');
 await db.query("update internship_evaluations set status='liberada' where id=$1",[waiting]);
 check(await scalar('select count(*)::int from internship_score_conversions where evaluation_id=$1',[waiting]),2,'liberação cria revisão preservando pendência anterior');
 check(await scalar("select count(*)::int from internship_score_reviews r join internship_score_conversions c on c.id=r.conversion_id where c.evaluation_id=$1 and r.origin='automatica'",[waiting]),1,'liberação homologa sem clique adicional');
 const manualWaiting=await insertFuture(6,{status:'respondida'});
 await db.exec('set role authenticated');
 const mwPreview=await scalar('select public.internship_score_preview()');
 await scalar("select public.internship_score_process($1,'nao_confirmada','Aguardando análise manual')",[mwPreview.previewHash]);
 const mw=await scalar('select id from internship_score_conversions where evaluation_id=$1',[manualWaiting]);
 await scalar("select public.internship_score_review_internal($1,0,'pendente','Questionamento antes da liberação')",[mw]);
 await db.exec('reset role');
 await db.query("update internship_evaluations set status='liberada' where id=$1",[manualWaiting]);
 check(await scalar('select count(*)::int from internship_score_conversions where evaluation_id=$1',[manualWaiting]),1,'liberação não sobrescreve análise manual');
 await db.exec('set role authenticated');
 for(const i of forbidden){
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`]);
  check(await scalar('select count(*)::int from internship_score_automation'),0,`automação privada perfil ${i}`);
  await deny('select public.internship_score_automation_preview()');
  await deny('select public.internship_score_automation_enable($1)',[ap.previewHash]);
  await deny("select public.internship_score_review_internal($1,1,'pendente','Sem permissão')",[fc.id]);
  await deny('select internship_scoring.auto_validate($1)',[fc.id]);
  await deny('select internship_scoring.auto_convert($1)',[future]);
 }
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[coord]);
 await deny('delete from internship_score_automation');await deny('update internship_score_automation set id=id');
 await db.exec('reset role;set role anon');
 await deny('select public.internship_score_automation_preview()');await deny('select public.internship_score_automation_enable($1)',[ap.previewHash]);
 await deny("select public.internship_score_review_internal($1,1,'pendente','Sem permissão')",[fc.id]);await deny('select * from internship_score_automation');
 await db.exec('reset role');
 check(await scalar('select count(*)::int from internship_score_conversions where academic_effect'),0,'nenhuma nota oficial criada');
 check(await scalar('select count(*)::int from internship_score_historical_scope'),24,'exceção permanece exatamente24');

 // Médias somente das revisões atuais homologadas, em um snapshot comum à tela.
 await db.exec(await readFile('supabase/migrations/20261015234047_internship_score_modality_averages.sql','utf8'));
 const aggregate=rows=>scalar('select internship_scoring.modality_averages($1::jsonb)',[rows]);
 const makeRow=(key,studentId,modality,score,override={})=>({
  id:key,evaluationId:`eval-${key}`,assignmentId:`assignment-${key}`,studentId,revision:1,superseded:false,sourceChanged:false,
  source:{context:{student_number:studentId==='a'?2:1,war_name:'MESMO NOME',starts_at:'2026-10-15T12:00:00Z'}},
  result:{status:'calculada',calculationVersion:'pacote1-v1',modality,shiftScore:score},
  reviews:[{id:`review-${key}`,sequence:1,decision:'conferida',applicability:'historica'}],...override,
 });
 const avgRows=[makeRow('usb8','a','usb',8),makeRow('usb10','a','usb',10),makeRow('ar','a','ar',5),makeRow('zero','b','usb',0),
  makeRow('exception','a','usb',null,{result:{status:'calculada',calculationVersion:'pacote1-historico-comum-v1',modality:'usb',recordScore:8.5,shiftScore:null}})];
 let ag=await aggregate(avgRows);const a=ag.students.find(s=>s.studentId==='a');const b=ag.students.find(s=>s.studentId==='b');
 check(ag.includedCount,5,'cinco notas válidas');check(ag.groupsWithScores,3,'três pares cadete/modalidade');
 check(ag.students.map(s=>s.studentId),['b','a'],'ordem por número, sem ranking');
 check(Math.abs(a.modalities.usb.average-26.5/3)<1e-12,true,'média sem arredondamento intermediário');
 check(a.modalities.usb.sum,26.5,'numerador correto');check(a.modalities.usb.count,3,'denominador por avaliação, não por critério ou hora');
 check(a.modalities.usb.historicalCommonCount,1,'exceção histórica identificada');check(a.modalities.usb.historicalCount,3,'referências históricas identificadas');
 check(a.modalities.ar.average,5,'modalidades não misturadas');check(b.modalities.usb.average,0,'nota zero válida participa');
 check(a.modalities.guarda_vida.average,null,'sem nota não é zero');check(a.modalities.guarda_vida.count,0,'sem nota, denominador zero');
 check(a.modalities.usb.members.map(m=>m.conversionId).sort(),['exception','usb10','usb8'],'composição rastreável');
 const excludedRows=[
  makeRow('revoked','a','usb',10,{reviews:[{decision:'desfeita'}]}),
  makeRow('under_review','a','usb',10,{reviews:[{decision:'pendente'}]}),
  makeRow('waiting','a','usb',10,{reviews:[]}),
  makeRow('changed','a','usb',10,{sourceChanged:true}),
  makeRow('pending','a','usb',null,{result:{status:'pendente',modality:'usb',shiftScore:null,commonScore:8}}),
  makeRow('null','a','usb',null),makeRow('unknown','a','outra',8),
  makeRow('duplicate1','a','usb',8,{assignmentId:'duplicate'}),makeRow('duplicate2','a','usb',10,{assignmentId:'duplicate'}),
  makeRow('replaced','a','usb',10,{superseded:true}),
 ];
 ag=await aggregate([...avgRows,...excludedRows]);check(ag.includedCount,5,'inaptas não entram');check(ag.excludedCount,9,'substituída não contada como atual');
 check(ag.students.find(s=>s.studentId==='a').modalities.usb.count,3,'denominador exclui notas em revisão');
 check(ag.excluded.filter(e=>e.reason.includes('mais de uma')).length,2,'duplicidade não escolhe uma nota por suposição');
 check((await aggregate([])).students,[],'acervo vazio sem médias inventadas');
 const restored=makeRow('restored','a','usb',8,{reviews:[{id:'restored-review',sequence:3,decision:'restaurada',applicability:'historica'}]});
 check((await aggregate([restored])).includedCount,1,'revalidação explícita elegível');
 check((await aggregate([{...restored,sourceChanged:true}])).includedCount,0,'restaurar não autoriza origem alterada');
 // Integração com os dados reais das migrations no banco descartável.
 const priorHash=await scalar("select md5(string_agg(to_jsonb(c)::text,'' order by id)) from internship_score_conversions c");
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[coord]);await db.exec('set role authenticated');
 let ws=await scalar('select public.internship_score_workspace()');
 const currentValid=ws.rows.filter(r=>!r.superseded&&!r.sourceChanged&&r.result.status==='calculada'&&['conferida','restaurada'].includes(r.reviews[0]?.decision));
 check(ws.averages.includedCount,currentValid.length,'consulta usa exatamente notas atuais homologadas');
 const usbBefore=ws.averages.students[0].modalities.usb;
 const target=ws.rows.find(r=>r.id===automatic.id);
 await scalar("select public.internship_score_review_internal($1,$2,'desfeita','Revogar para conferir a média')",[target.id,target.reviews[0].sequence]);
 ws=await scalar('select public.internship_score_workspace()');
 check(ws.averages.includedCount,currentValid.length-1,'revogação sai automaticamente da média');
 check(ws.averages.students[0].modalities.usb.count,usbBefore.count-1,'denominador reduzido após revogação');
 check(Math.abs(ws.averages.students[0].modalities.usb.average-(usbBefore.sum-target.result.recordScore)/(usbBefore.count-1))<1e-12,true,'média ajustada após revogação');
 await scalar("select public.internship_score_review_internal($1,$2,'restaurada','Restaurar após teste de média')",[target.id,target.reviews[0].sequence+1]);
 ws=await scalar('select public.internship_score_workspace()');check(ws.averages.includedCount,currentValid.length,'revalidação reinclui sem duplicar');
 check(ws.averages.students[0].modalities.usb.average,usbBefore.average,'média restaurada');
 await scalar("select public.internship_score_review_internal($1,$2,'pendente','Questionamento em análise')",[target.id,target.reviews[0].sequence+2]);
 check((await scalar('select public.internship_score_workspace()')).averages.includedCount,currentValid.length-1,'pendência manual suspende média');
 for(const i of forbidden){
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`]);
  await deny('select public.internship_score_workspace()');await deny('select internship_scoring.workspace()');await deny('select internship_scoring.modality_averages($1)',[avgRows]);
 }
 await db.exec('reset role;set role anon');await deny('select public.internship_score_workspace()');await db.exec('reset role');
 check(await scalar("select md5(string_agg(to_jsonb(c)::text,'' order by id)) from internship_score_conversions c"),priorHash,'consultas de média não modificam conversões');

 // Diagnóstico dinâmico das combinações sem média, sem tocar notas ou participações.
 await db.exec(`alter table internship_assignments add student_id uuid, add shift_id uuid, add status text;
   alter table internship_evaluations add expires_at timestamptz;
   create table internship_activity_types(id uuid primary key,name text);
   create table internship_shifts(id uuid primary key,activity_type_id uuid,status text,starts_at timestamptz,ends_at timestamptz);`);
 await db.exec(await readFile('supabase/migrations/20261016002925_internship_score_missing_averages.sql','utf8'));
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[coord]);
 const missingInput={students:[{studentId:student,studentNumber:'1',warName:'CADETE',modalities:{usb:{count:0,excludedCount:0}}}],excluded:[]};
 const diagnose=(input=missingInput)=>scalar('select internship_scoring.missing_averages($1::jsonb)',[input]);
 check((await diagnose())[0].reasonCode,'no_service','sem participação não inventa avaliação');
 const activity='00000000-0000-4000-8000-000000009001',shift='00000000-0000-4000-8000-000000009002',assignmentMissing='00000000-0000-4000-8000-000000009003',evalMissing='00000000-0000-4000-8000-000000009004';
 await db.query("insert into internship_activity_types values($1,'USB — APH')",[activity]);
 await db.query("insert into internship_shifts values($1,$2,'publicado',now()-interval '2 days',now()-interval '1 day')",[shift,activity]);
 await db.query("insert into internship_assignments(id,student_id,shift_id,status) values($1,$2,$3,'prevista')",[assignmentMissing,student,shift]);
 check((await diagnose())[0].reasonCode,'evaluation','plantão encerrado sem convite');
 await db.query("update internship_assignments set status='substituida' where id=$1",[assignmentMissing]);
 check((await diagnose())[0].reasonCode,'inactive','substituição não vira cobrança de avaliação');
 await db.query("update internship_assignments set status='prevista' where id=$1",[assignmentMissing]);
 await db.query("update internship_shifts set status='cancelado' where id=$1",[shift]);
 check((await diagnose())[0].reasonCode,'inactive','cancelamento não vira cobrança de avaliação');
 await db.query("update internship_shifts set status='rascunho' where id=$1",[shift]);
 check((await diagnose())[0].reasonCode,'no_service','rascunho não equivale a participação publicada');
 await db.query("update internship_shifts set status='publicado',starts_at=now()+interval '1 day',ends_at=now()+interval '2 days' where id=$1",[shift]);
 check((await diagnose())[0].reasonCode,'scheduled','serviço futuro não é avaliação atrasada');
 await db.query("update internship_shifts set starts_at=now()-interval '1 hour',ends_at=now()+interval '1 hour' where id=$1",[shift]);
 let diagnosis=(await diagnose())[0];check(diagnosis.reasonCode,'ongoing','serviço em andamento separado do futuro');check(diagnosis.assignmentId,assignmentMissing,'link na participação correta');
 await db.query("update internship_shifts set starts_at=now()-interval '2 days',ends_at=now()-interval '1 day' where id=$1",[shift]);
 await db.query("insert into internship_evaluations(id,assignment_id,student_id,version,status,expires_at) values($1,$2,$3,1,'aguardando',now()+interval '1 day')",[evalMissing,assignmentMissing,student]);
 check((await diagnose())[0].reasonCode,'response','convite ainda válido');
 await db.query("update internship_evaluations set expires_at=now()-interval '1 day' where id=$1",[evalMissing]);
 check((await diagnose())[0].reasonCode,'expired','convite expirado pede renovação');
 for(const [status,code] of [['respondida','release'],['devolvida','returned'],['liberada','conversion'],['revogada','evaluation']]) {
   await db.query('update internship_evaluations set status=$1 where id=$2',[status,evalMissing]);
   check((await diagnose())[0].reasonCode,code,`diagnóstico ${status}`);
 }
 await db.query("insert into internship_evaluations(id,assignment_id,student_id,version,status,expires_at) values('00000000-0000-4000-8000-000000009005',$1,$2,2,'aguardando',now()+interval '1 day')",[assignmentMissing,student]);
 check((await diagnose())[0].reasonCode,'response','usa último convite, sem cobrar versão revogada');
 // Dispensa vigente com zero horas encerra a cobrança, sem criar nota ou apagar a origem.
 await db.exec(`create table internship_execution_records(
   id uuid primary key, assignment_id uuid, revision_of_id uuid,
   validation_status text, attendance_status text, approved_minutes integer);`);
 const dispensedRecord='00000000-0000-4000-8000-000000009010';
 await db.query("insert into internship_execution_records values($1,$2,null,'homologado','dispensa',0)",[dispensedRecord,assignmentMissing]);
 check((await diagnose())[0].reasonCode,'response','reproduz cobrança antiga antes da correção');
 await db.exec(await readFile('supabase/migrations/20261019201431_internship_score_missing_ignore_dispensed.sql','utf8'));
 diagnosis=(await diagnose())[0];
 check(diagnosis.reasonCode,'no_service','dispensa zero deixa de cobrar avaliação');
 check(diagnosis.assignmentId,null,'não aponta para a ficha dispensada');
 check(diagnosis.startsAt,null,'não mantém data da dispensa como pendência');
 for(const status of ['aguardando','respondida','liberada','devolvida','revogada']) {
   await db.query("update internship_evaluations set status=$1 where id='00000000-0000-4000-8000-000000009005'",[status]);
   check((await diagnose())[0].reasonCode,'no_service',`dispensa prevalece sobre avaliação ${status}`);
 }
 await db.query("update internship_evaluations set status='aguardando' where id='00000000-0000-4000-8000-000000009005'");
 for(const [validation,attendance,minutes] of [['pendente','dispensa',0],['revogado','dispensa',0],['homologado','presenca',0],['homologado','dispensa',60],['homologado','dispensa',null]]) {
   await db.query('update internship_execution_records set validation_status=$1,attendance_status=$2,approved_minutes=$3 where id=$4',[validation,attendance,minutes,dispensedRecord]);
   check((await diagnose())[0].reasonCode,'response',`não encerra sem dispensa homologada zero: ${validation}/${attendance}/${minutes}`);
 }
 await db.query("update internship_execution_records set validation_status='homologado',attendance_status='dispensa',approved_minutes=0 where id=$1",[dispensedRecord]);
 const attendanceRevision='00000000-0000-4000-8000-000000009011';
 await db.query("insert into internship_execution_records values($1,$2,$3,'homologado','presenca',480)",[attendanceRevision,assignmentMissing,dispensedRecord]);
 check((await diagnose())[0].reasonCode,'response','revisão vigente pode desfazer a dispensa');
 await db.query("insert into internship_execution_records values('00000000-0000-4000-8000-000000009012',$1,$2,'homologado','dispensa',0)",[assignmentMissing,attendanceRevision]);
 check((await diagnose())[0].reasonCode,'no_service','segunda revisão volta a encerrar a obrigação');
 const futureShift='00000000-0000-4000-8000-000000009013',futureAssignment='00000000-0000-4000-8000-000000009014';
 await db.query("insert into internship_shifts values($1,$2,'publicado',now()+interval '7 days',now()+interval '8 days')",[futureShift,activity]);
 await db.query("insert into internship_assignments(id,student_id,shift_id,status) values($1,$2,$3,'prevista')",[futureAssignment,student,futureShift]);
 diagnosis=(await diagnose())[0];
 check(diagnosis.reasonCode,'scheduled','nova participação válida continua no diagnóstico');
 check(diagnosis.assignmentId,futureAssignment,'seleciona a oportunidade futura, não a dispensa antiga');
 const sourcesBefore=await scalar("select jsonb_build_object('records',(select jsonb_agg(to_jsonb(r) order by id) from internship_execution_records r),'evaluations',(select jsonb_agg(to_jsonb(e) order by id) from internship_evaluations e))");
 await diagnose();
 check(await scalar("select jsonb_build_object('records',(select jsonb_agg(to_jsonb(r) order by id) from internship_execution_records r),'evaluations',(select jsonb_agg(to_jsonb(e) order by id) from internship_evaluations e))"),sourcesBefore,'diagnóstico preserva fichas e avaliações');
 // Limpa somente fixtures locais para os demais cenários do teste.
 await db.query('delete from internship_assignments where id=$1',[futureAssignment]);
 await db.query('delete from internship_shifts where id=$1',[futureShift]);
 await db.exec('delete from internship_execution_records');
 const excludedInput=structuredClone(missingInput);excludedInput.students[0].modalities.usb.excludedCount=1;
 excludedInput.excluded=[{studentId:student,modality:'usb',reason:'Conversão revogada.'}];
 diagnosis=(await diagnose(excludedInput))[0];check(diagnosis.reasonCode,'excluded','decisão da Coordenação tem precedência');
 check(diagnosis.exclusionReasons,['Conversão revogada.'],'motivo concreto de exclusão');check(diagnosis.assignmentId,null,'não sugere recriar avaliação revogada');
 const presentInput=structuredClone(missingInput);presentInput.students[0].modalities.usb.count=1;
 check(await diagnose(presentInput),[],'primeira nota remove a pendência');check(await diagnose({students:[],excluded:[]}),[],'acervo vazio');
 await db.exec('set role authenticated');
 ws=await scalar('select public.internship_score_workspace()');
 check(ws.averages.possibleGroups,ws.averages.students.length*3,'total calculado pelo quadro real');
 check(ws.averages.missing.length,ws.averages.possibleGroups-ws.averages.groupsWithScores,'fechamento calculadas + ausentes');
 await deny('select internship_scoring.missing_averages($1)',[missingInput],'helper privado mesmo para Coordenação');
 for(const i of forbidden){
   await db.query("select set_config('request.jwt.claim.sub',$1,false)",[`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`]);
   await deny('select public.internship_score_workspace()');await deny('select internship_scoring.workspace()');await deny('select internship_scoring.missing_averages($1)',[missingInput]);
 }
 await db.exec('reset role;set role anon');await deny('select public.internship_score_workspace()');await deny('select internship_scoring.missing_averages($1)',[missingInput]);await db.exec('reset role');
 check(await scalar("select md5(string_agg(to_jsonb(c)::text,'' order by id)) from internship_score_conversions c"),priorHash,'diagnóstico preserva conversões');
 // Média geral parcial: peso igual por serviço, nunca média simples das três modalidades.
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[coord]);
 const beforeGeneral=await scalar('select public.internship_score_workspace()');
 const generalConversionsHash=await scalar("select md5(string_agg(to_jsonb(c)::text,'' order by id)) from internship_score_conversions c");
 await db.exec(await readFile('supabase/migrations/20261016130357_internship_score_overall_partial.sql','utf8'));
 const overall=rows=>scalar('select internship_scoring.with_overall_partial(internship_scoring.modality_averages($1::jsonb))',[rows]);
 const weightedRows=[makeRow('ar1','a','ar',8),makeRow('ar2','a','ar',9),makeRow('ar3','a','ar',10),makeRow('usb1','a','usb',5)];
 let general=await overall(weightedRows),g=general.students[0].overall;
 check(g.average,8,'(8+9+10+5)/4=8, não (9+5)/2=7');check(g.count,4,'quatro serviços com peso 1');check(g.sum,32,'soma de todas as notas elegíveis');
 check(g.members.map(m=>m.modality).sort(),['ar','ar','ar','usb'],'modalidade identificada em cada nota');
 check(general.students[0].modalities.guarda_vida.average,null,'modalidade ausente não vira zero');
 check(general.groupsWithScores,2,'média geral não altera a cobertura por modalidade');
 general=await overall([...avgRows,...excludedRows]);g=general.students.find(s=>s.studentId==='a').overall;
 check(g.average,7.875,'exceção usa recordScore, sem reponderar 40/60');check(g.count,4,'desfeitas, pendentes, alteradas e duplicadas excluídas');
 check(g.historicalCommonCount,1,'exceção histórica identificada na média geral');check(g.historicalCount,4,'referências históricas preservadas');check(g.excludedCount,9,'motivos de todas as exclusões, inclusive modalidade desconhecida');
 check(general.students.find(s=>s.studentId==='b').overall.average,0,'zero válido participa');
 const invalidGeneral=await overall([makeRow('only-invalid','a','usb',null)]);
 check(invalidGeneral.students[0].overall.average,null,'sem nota elegível, média geral nula');check(invalidGeneral.students[0].overall.count,0,'sem notas, denominador zero');
 check((await overall([])).students,[],'vazio não inventa cadetes ou médias');
 const one=await overall([makeRow('one','a','usb',8.3333333333)]);check(one.students[0].overall.average,8.3333333333,'sem arredondamento intermediário');
 await db.exec('set role authenticated');
 let generalWorkspace=await scalar('select public.internship_score_workspace()');
 check(generalWorkspace.rows,beforeGeneral.rows,'não altera decisões nem conversões');
 check(generalWorkspace.averages.students.map(({overall,...s})=>s),beforeGeneral.averages.students,'médias por modalidade integralmente preservadas');
 check(generalWorkspace.averages.missing,beforeGeneral.averages.missing,'diagnóstico preservado');
 check(generalWorkspace.averages.possibleGroups,beforeGeneral.averages.possibleGroups,'75/90 não inclui as médias gerais');
 const generalReview=generalWorkspace.rows.find(r=>!r.superseded&&!r.sourceChanged&&r.result.status==='calculada'&&r.reviews[0]?.decision==='conferida');
 const studentBefore=generalWorkspace.averages.students.find(s=>s.studentId===generalReview.studentId).overall;
 await scalar("select public.internship_score_review_internal($1,$2,'desfeita','Teste de revogação na média geral')",[generalReview.id,generalReview.reviews[0].sequence]);
 generalWorkspace=await scalar('select public.internship_score_workspace()');
 const studentAfter=generalWorkspace.averages.students.find(s=>s.studentId===generalReview.studentId).overall;
 check(studentAfter.count,studentBefore.count-1,'revogação remove um serviço da média geral');
 check(studentAfter.members.some(m=>m.conversionId===generalReview.id),false,'nota revogada sai da composição');
 await scalar("select public.internship_score_review_internal($1,$2,'restaurada','Teste de revalidação na média geral')",[generalReview.id,generalReview.reviews[0].sequence+1]);
 generalWorkspace=await scalar('select public.internship_score_workspace()');
 check(generalWorkspace.averages.students.find(s=>s.studentId===generalReview.studentId).overall.average,studentBefore.average,'revalidação restaura média');
 await deny('select internship_scoring.with_overall_partial($1)',[{}],'helper sem execução direta pela Coordenação');
 for(const i of forbidden){
   await db.query("select set_config('request.jwt.claim.sub',$1,false)",[`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`]);
   await deny('select public.internship_score_workspace()');await deny('select internship_scoring.workspace()');await deny('select internship_scoring.with_overall_partial($1)',[{}]);
 }
 await db.exec('reset role;set role anon');await deny('select public.internship_score_workspace()');await deny('select internship_scoring.with_overall_partial($1)',[{}]);await db.exec('reset role');
 check(await scalar("select md5(string_agg(to_jsonb(c)::text,'' order by id)) from internship_score_conversions c"),generalConversionsHash,'média geral não altera notas');
 await (await import('./test-internship-evaluation-v3.mjs')).testEvaluationV3({db,scalar,check,deny,coord,student});
 await (await import('./test-internship-score-release-db.mjs')).testScoreRelease({db,scalar,check,deny,coord});
 console.log(`${count} verificações aprovadas: cálculos, lacunas, cobertura, versões, idempotência, revisão, reversão, diagnóstico, média geral parcial e perfis.`);
 if(process.env.CFO_SCORE_SOURCES){
  const sources=JSON.parse(await readFile(process.env.CFO_SCORE_SOURCES,'utf8'));const output=[];
  for(const s of sources)output.push({id:s.id,student_id:s.student_id,assignment_id:s.assignment_id,context:s.context,result:await calc(s)});
  await writeFile(process.env.CFO_SCORE_OUTPUT??'/private/tmp/cfo-score-simulation.json',JSON.stringify(output,null,2),{mode:0o600});
  const calculated=output.filter(x=>x.result.status==='calculada').length;
  console.log(JSON.stringify({total:output.length,calculated,pending:output.length-calculated,reasons:output.filter(x=>x.result.status==='pendente').map(x=>({id:x.id,reasons:x.result.reasons}))}));
 }
} finally {await db.close();}
