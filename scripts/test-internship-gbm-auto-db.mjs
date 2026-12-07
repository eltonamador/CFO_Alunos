/** Disposable PostgreSQL only. No .env, URL, token or production connection. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire('/tmp/cfo-t4-db-runtime/package.json');
const {PGlite}=require('@electric-sql/pglite');
const db=new PGlite();
const root=new URL('../supabase/migrations/',import.meta.url);
const sql=n=>readFile(new URL(n,root),'utf8');
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
let checks=0,seq=1000;
const check=(a,b,label)=>{assert.deepEqual(a,b,label);checks++;};
const scalar=async(q,args=[])=>Object.values((await db.query(q,args)).rows[0])[0];
const deny=async fn=>{await assert.rejects(fn);checks++;};
async function actor(n,role='authenticated'){
  await db.exec(`reset role; set role ${role}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[n?id(n):'']);
}
function definition(source,name){const start=source.search(new RegExp(`create(?: or replace)? function public\\.${name}\\(`));assert.ok(start>=0,name);return source.slice(start,source.indexOf('$$;',start)+3);}
try{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create schema auth; create schema extensions;
 create function extensions.gen_random_bytes(n integer) returns bytea language sql as $$select decode(repeat('ab',n),'hex')$$;
 create function extensions.digest(value text,algorithm text) returns bytea language sql as $$select decode(md5(value),'hex')$$;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table profiles(id uuid primary key references auth.users,role text,active boolean,student_id uuid);
 create table courses(id uuid primary key,code text);
 create table classes(id uuid primary key,course_id uuid,name text);
 create table students(id uuid primary key,class_id uuid,student_number integer,war_name text,full_name text,
 pelotao text default 'CFO I',course_status text default 'matriculado',deleted_at timestamptz,birth_date date);
 create function public.current_role() returns text language sql stable as $$select role from profiles where id=auth.uid() and active$$;
 create function public.current_student_id() returns uuid language sql stable as $$select student_id from profiles where id=auth.uid() and active$$;
 create table audit_logs(actor_id uuid,actor_role text,entity text,entity_id uuid,action text,before_data jsonb,after_data jsonb,reason text);
 create table duty_roles(id uuid primary key,code text,name text,sort_order integer);
 create table duty_rosters(id uuid primary key,class_id uuid,status text,period_start date,period_end date);
 create table duty_assignments(id uuid primary key,student_id uuid,roster_id uuid,role_id uuid,class_id uuid,duty_date date,status text);
 create table duty_permanence_services(roster_id uuid primary key,starts_at timestamptz,ends_at timestamptz,location text,uniform_code text);
 create table duty_impediments(id uuid primary key,student_id uuid,active boolean,starts_on date,ends_on date,affected_role_ids uuid[]);
 create table schedule_documents(id uuid primary key,class_id uuid,publication_status text,processing_status text);
 create table schedule_assignments(id uuid primary key,document_id uuid,student_id uuid,duty_date date,duty_function text,status text,published_at timestamptz default now());
 create table qts_activities(id uuid primary key,document_id uuid,activity_date date,starts_at time,ends_at time,is_break boolean);
 grant usage on schema auth,public to authenticated,anon;grant select on profiles,students,classes,courses to authenticated;
 create schema cron; create table cron.job(jobid bigint generated always as identity,jobname text unique,schedule text,command text);
 create function cron.schedule(text,text,text) returns bigint language sql as $$insert into cron.job(jobname,schedule,command) values($1,$2,$3) returning jobid$$;
 `);
 for(const name of ['0068_internship_foundation.sql','0069_internship_weekly_planning.sql','0070_internship_module_administrators.sql','0071_internship_weekend_hours.sql','0080_internship_evaluations.sql','0074_internship_attendance_points.sql'])await db.exec(await sql(name));
 await db.exec(definition(await sql('0073_internship_simplified_execution.sql'),'internship_guard_shift'));
 await db.exec(definition(await sql('0073_internship_simplified_execution.sql'),'internship_guard_execution'));
 await db.exec(`create table internship_handovers(outgoing_shift_id uuid,incoming_shift_id uuid);
 create table internship_instruction_blocks(id uuid primary key,program_id uuid,starts_at timestamptz,ends_at timestamptz,active boolean);
 grant select on schedule_documents,schedule_assignments to authenticated;`);
 for(const [n,role,active] of [[1,'coordenacao',true],[2,'aluno',true],[3,'secretaria',true],[4,'instrutor',true],[5,'coordenacao',false]]){
 await db.query('insert into auth.users values($1)',[id(n)]);await db.query('insert into profiles values($1,$2,$3,null)',[id(n),role,active]);}
 await db.query("insert into courses values($1,'CFO-2026')",[id(7)]);await db.query("insert into classes values($1,$2,'CFO 2026.1')",[id(8),id(7)]);
 for(let n=100;n<350;n++)await db.query('insert into students(id,class_id,student_number,war_name,full_name)values($1,$2,$3,$4,$4)',[id(n),id(8),n-99,`Cadete fictício ${n}`]);
 await db.query("insert into internship_programs(id,class_id,course_phase,name,starts_on,ends_on,required_minutes,target_minutes,status,published_by,published_at) values($1,$2,'CFO I','Programa fictício',current_date-120,current_date+120,15000,15120,'publicado',$3,now())",[id(10),id(8),id(1)]);
 await actor(1);await db.query('select public.internship_initialize_cfo_2026()');
 await db.exec('reset role');
 await actor(null,'none');
 await db.exec(await sql('0072_internship_ar_nomenclature.sql'));
 await db.exec(await readFile(new URL('../tests/fixtures/pending-homologation-2026-11-20/native-rpc-and-guard.sql',import.meta.url),'utf8'));
 await db.exec(`alter table internship_evaluations add column details jsonb not null default '{}';
 create table internship_change_requests(id uuid primary key,assignment_id uuid,other_assignment_id uuid,status text);
 create table internship_cancellation_requests(id uuid primary key,status text);
 create table internship_cancellation_request_items(request_id uuid,assignment_id uuid);
 alter table internship_attendance_points drop constraint internship_attendance_points_location_status_check;
 alter table internship_attendance_points add constraint internship_attendance_points_location_status_check check(location_status in('dentro','fora','impreciso','sem_configuracao','praia_livre'));`);
 await db.exec(await readFile(new URL('../tests/fixtures/gbm-automatic-credit/evaluation-validators.sql',import.meta.url),'utf8'));
 const beach=(await sql('20261115154212_internship_beach_mobilization_automatic_credit.sql')).replace('create extension if not exists pg_cron with schema pg_catalog;','-- cron fixture');
 await db.exec(beach);
 await db.exec(await readFile(new URL('../tests/fixtures/gbm-automatic-credit/global-coordinator.sql',import.meta.url),'utf8'));
 const guardHash=await scalar("select md5(string_agg(pg_get_functiondef(oid),'' order by proname)) from pg_proc where proname in ('internship_guard_execution','internship_homologate_execution','process_beach_credits','normalize_beach_execution')");
 await db.exec(await sql('20261120213759_internship_gbm_automatic_credit.sql'));
 check(await scalar('select count(*)::int from internship_execution_records'),0,'migration creates no hours');
 check(await scalar('select count(*)::int from internship_gbm_credit_authorizations'),0,'migration does not activate rule');
 check(await scalar("select count(*)::int from cron.job where jobname='internship-gbm-auto-credit' and schedule='*/5 * * * *'"),1,'one permanent cron job');
 check(await scalar("select md5(string_agg(pg_get_functiondef(oid),'' order by proname)) from pg_proc where proname in ('internship_guard_execution','internship_homologate_execution','process_beach_credits','normalize_beach_execution')"),guardHash,'existing guards and beach unchanged');
 const base=await scalar("select (current_date-extract(isodow from current_date)::int-28)::text");
 const time=(offset,hour='18:00')=>new Date(Date.parse(`${base}T${hour}:00-03:00`)+offset*86400000).toISOString();
 const reference='Determinação da Coordenação para serviços regulares comprovados de USB/AR.';
 await actor(1);
 const authorization=await scalar('select public.internship_authorize_gbm_automatic($1,$2,$3,$4)',[id(10),base,reference,id(500)]);
 check(await scalar('select public.internship_authorize_gbm_automatic($1,$2,$3,$4)',[id(10),base,reference,id(500)]),authorization,'activation idempotent');
 await deny(()=>db.query('select public.internship_authorize_gbm_automatic($1,$2,$3,$4)',[id(10),base,reference,id(501)]));
 for(const n of [2,3,4,5]){
  await actor(n); await deny(()=>db.query('select public.internship_authorize_gbm_automatic($1,$2,$3,$4)',[id(10),base,reference,id(501)]));
  await deny(()=>db.query('select internship_private.process_gbm_credits(true)'));
  check(await scalar('select count(*)::int from internship_gbm_credit_authorizations'),0,'only global coordinator sees authorization');
 }
 for(const role of ['anon','service_role']){await actor(null,role);await deny(()=>db.query('select internship_private.process_gbm_credits(true)'));}
 await actor(1);await deny(()=>db.query('select internship_private.process_gbm_credits(true)'));
 await actor(null,'none');
 const site=await scalar("select id from internship_sites where program_id=$1 and site_type='gbm' limit 1",[id(10)]);
 const types=Object.fromEntries((await db.query('select code,id from internship_activity_types where program_id=$1',[id(10)])).rows.map(r=>[r.code,r.id]));
 let studentSeq=100;
 const ratings=Object.fromEntries(['pontualidade','seguranca','tecnica','equipe','postura','aprendizagem'].map(k=>[k,'esperado']));
 function details(code='usb',patch={}){return {formVersion:3,evaluatorFunction:'comandante',evaluatorFunctionOther:'',vehiclePrefix:code.toUpperCase()+' 101',occurrenceCount:2,activities:['apoio'],technicalRatings:code==='ar'?{ar_preparo:'esperado',ar_apoio:'esperado'}:{usb_abordagem:'esperado',usb_cuidado:'esperado'},positiveNote:'',feedbackGiven:'sim',coordinationNotified:false,observedFact:'',...patch};}
 async function service({code='usb',hours=12,offset=0,points=true,evaluation=true,entryOffset=0,exitOffset=0,location='dentro',travel=false}={}){
  await actor(null,'none');
  const shift=id(seq++),assignment=id(seq++),student=id(studentSeq++),resource=id(seq++),evaluationId=id(seq++);
  const start=time(offset),end=new Date(Date.parse(start)+hours*3600000).toISOString();let template=null;
  await db.query("insert into internship_resources(id,site_id,code,display_name,resource_type,capacity_per_shift) values($1,$2,$3,'Viatura fictícia',$4,1)",[resource,site,`t-${seq}`,code]);
  if(travel)template=await scalar("select id from internship_shift_templates where program_id=$1 and code=$2 and active",[id(10),code==='usb'?'DU-USB-12':'DU-AR-12']);
  await actor(1);
  await db.query("insert into internship_shifts(id,program_id,activity_type_id,site_id,resource_id,template_id,starts_at,ends_at,capacity,status,created_by) values($1,$2,$3,$4,$5,$6,$7,$8,1,'rascunho',$9)",[shift,id(10),types[code],site,resource,template,start,end,id(1)]);
  await db.query("insert into internship_assignments(id,shift_id,student_id,assignment_source,created_by) values($1,$2,$3,'manual',$4)",[assignment,shift,student,id(1)]);
  await db.query("update internship_shifts set status='publicado',published_at=now(),published_by=$2 where id=$1",[shift,id(1)]);
  await actor(null,'none');
  if(points)for(const [kind,at,delta]of [['entrada',start,entryOffset+(travel?30:0)],['saida',end,exitOffset-(travel?30:0)]])await db.query('insert into internship_attendance_points(assignment_id,student_id,point_type,recorded_at,recorded_by,latitude,longitude,accuracy_m,location_status)values($1,$2,$3,$4,$5,0,0,1,$6)',[assignment,student,kind,new Date(Date.parse(at)+delta*60000).toISOString(),id(1),location]);
  if(evaluation)await db.query("insert into internship_evaluations(id,assignment_id,version,student_id,context,source,status,recipient_name,recipient_contact,created_by,evaluator_name,evaluator_unit,ratings,details,incident,submitted_at) values($1,$2,1,$3,public.internship_evaluation_context($2),'digital','respondida','Oficial fictício','Contato fictício',$4,'Oficial fictício','Unidade fictícia',$5,$6,false,now())",[evaluationId,assignment,student,id(1),JSON.stringify(ratings),JSON.stringify(details(code))]);
  return {assignment,shift,student,resource,evaluation:evaluationId,start,end,code};
 }
 const run=async(apply=true)=>{await actor(null,'none');return scalar('select internship_private.process_gbm_credits($1)',[apply]);};
 const recordCount=s=>scalar('select count(*)::int from internship_execution_records where assignment_id=$1',[s.assignment]);
 const sources=async()=>scalar("select jsonb_build_object('shifts',(select md5(jsonb_agg(to_jsonb(s) order by id)::text) from internship_shifts s),'assignments',(select md5(jsonb_agg(to_jsonb(s) order by id)::text) from internship_assignments s),'points',(select md5(jsonb_agg(to_jsonb(s) order by id)::text) from internship_attendance_points s),'evaluations',(select md5(jsonb_agg(to_jsonb(s) order by id)::text) from internship_evaluations s),'reports',(select md5(jsonb_agg(to_jsonb(s) order by id)::text) from internship_cadet_reports s))");
 for(const code of ['usb','ar'])for(const hours of [12,24]){
  const s=await service({code,hours});const before=await sources();const preview=await run(false);
  check(preview.ready.some(r=>r.assignmentId===s.assignment&&r.approvedMinutes===hours*60),true,'preview exact scheduled credit');
  check(await recordCount(s),0,'preview creates no execution');
  check((await run()).applied,1,'regular service accepted');
  const rec=await scalar('select to_jsonb(r) from internship_execution_records r where assignment_id=$1',[s.assignment]);
  check(rec.approved_minutes,hours*60,'12/24h, no beach bonus');
  check(Date.parse(rec.actual_starts_at),Date.parse(s.start),'original planned start credited');
  check(/autom.tic/i.test(rec.paper_reference+' '+rec.decision_reason),false,'no extra visible automation wording');
  check(await sources(),before,'points, evaluation, report, schedule preserved');
  check((await run()).applied,0,'repeat produces no credit');check(await recordCount(s),1,'one execution root');
 }
 for(const code of ['usb','ar']){
  const s=await service({code,travel:true,offset:1});check((await run()).applied,1,'weekday OBM arrival/relief with existing travel template');
  check(await scalar('select approved_minutes from internship_official_workload where assignment_id=$1',[s.assignment]),720,'travel already included once');
 }
 const n=await service();await db.query("update internship_evaluations set details=jsonb_set(details,'{technicalRatings}','{\"usb_abordagem\":\"nao_observado\",\"usb_cuidado\":\"nao_observado\"}') where id=$1",[n.evaluation]);
 check((await run()).applied,1,'N is not absence and does not invent a grade');
 const v2=await service();await db.query("update internship_evaluations set details=jsonb_set(details-'observedFact','{formVersion}','2'),source='papel',status='liberada' where id=$1",[v2.evaluation]);
 check((await run()).applied,1,'valid released paper v2 accepted');
 const blocked=[];
 async function block(label,options={},mutate=async()=>{}){
  const s=await service(options);await mutate(s);const before=await sources();await run();
  check(await recordCount(s),0,label);check(await sources(),before,`${label}: sources preserved`);blocked.push(s);return s;
 }
 for(const [label,options]of [
  ['missing points',{points:false}],['missing evaluation',{evaluation:false}],['late arrival',{entryOffset:1}],['early exit',{exitOffset:-1}],
  ['outside radius',{location:'fora'}],['inaccurate GPS',{location:'impreciso'}],['unconfigured location',{location:'sem_configuracao'}],['beach location on GBM',{location:'praia_livre'}],
  ['excessively early entry',{entryOffset:-241}],['excessively late exit',{exitOffset:241}],['future service',{offset:70}],['before authorization',{offset:-1}],
  ['weekday late OBM arrival',{travel:true,offset:1,entryOffset:1}],['weekday premature OBM relief',{travel:true,offset:1,exitOffset:-1}],['nonstandard six-hour service',{hours:6}]
 ])await block(label,options);
 for(const status of ['aguardando','devolvida','revogada'])await block(`latest ficha ${status}`,{},s=>db.query('update internship_evaluations set status=$1 where id=$2',[status,s.evaluation]));
 await block('new invite does not reuse old response',{},s=>db.query("insert into internship_evaluations(assignment_id,student_id,version,context,source,status,recipient_name,recipient_contact,created_by) values($1,$2,2,public.internship_evaluation_context($1),'digital','aguardando','Oficial fictício','Contato fictício',$3)",[s.assignment,s.student,id(1)]));
 await block('evaluation context changed',{},s=>db.query("update internship_evaluations set context=context||'{\"site_name\":\"Outro local\"}' where id=$1",[s.evaluation]));
 await block('wrong evaluation cadet',{},s=>db.query('update internship_evaluations set student_id=$1 where id=$2',[id(349),s.evaluation]));
 await block('wrong point cadet',{},s=>db.query("update internship_attendance_points set student_id=$1 where assignment_id=$2 and point_type='entrada'",[id(349),s.assignment]));
 await block('missing exit',{},s=>db.query("delete from internship_attendance_points where assignment_id=$1 and point_type='saida'",[s.assignment]));
 await block('incident',{},s=>db.query("update internship_evaluations set incident=true,incident_note='Ocorrência para conferência' where id=$1",[s.evaluation]));
 await block('coordination notified',{},s=>db.query("update internship_evaluations set details=jsonb_set(details,'{coordinationNotified}','true') where id=$1",[s.evaluation]));
 await block('incomplete common ratings',{},s=>db.query("update internship_evaluations set ratings=ratings-'seguranca' where id=$1",[s.evaluation]));
 await block('malformed legacy ratings do not abort other cases',{},s=>db.query("update internship_evaluations set ratings='[]' where id=$1",[s.evaluation]));
 await block('missing technical answer',{},s=>db.query("update internship_evaluations set details=details #- '{technicalRatings,usb_cuidado}' where id=$1",[s.evaluation]));
 await block('reinforcement needs human review',{},s=>db.query("update internship_evaluations set ratings=jsonb_set(ratings,'{tecnica}','\"reforco\"'),guidance='Orientação fornecida',details=jsonb_set(details,'{observedFact}','\"Fato relatado pelo oficial\"') where id=$1",[s.evaluation]));
 await block('USB ficha identifies AR',{},s=>db.query("update internship_evaluations set details=jsonb_set(details,'{vehiclePrefix}','\"AR 049\"') where id=$1",[s.evaluation]));
 await block('unknown vehicle family',{},s=>db.query("update internship_evaluations set details=jsonb_set(details,'{vehiclePrefix}','\"101\"') where id=$1",[s.evaluation]));
 await block('evaluation submitted before service ends',{},s=>db.query("update internship_evaluations set submitted_at=$1::timestamptz-interval '1 minute' where id=$2",[s.end,s.evaluation]));
 await block('future evaluation timestamp',{},s=>db.query("update internship_evaluations set submitted_at=now()+interval '1 day' where id=$1",[s.evaluation]));
 await block('no supervisor',{},s=>db.query("update internship_evaluations set evaluator_name='' where id=$1",[s.evaluation]));
 await block('no operational details',{},s=>db.query("update internship_evaluations set details='{}' where id=$1",[s.evaluation]));
 await block('inactive cadet',{},s=>db.query('update students set deleted_at=now() where id=$1',[s.student]));
 await block('handover',{},s=>db.query('insert into internship_handovers values($1,$1)',[s.shift]));
 await block('pending change',{},s=>db.query("insert into internship_change_requests values($1,$2,null,'pendente')",[id(seq++),s.assignment]));
 await block('other side of pending swap',{},s=>db.query("insert into internship_change_requests values($1,null,$2,'pendente')",[id(seq++),s.assignment]));
 await block('pending cancellation',{},async s=>{const r=id(seq++);await db.query("insert into internship_cancellation_requests values($1,'pendente')",[r]);await db.query('insert into internship_cancellation_request_items values($1,$2)',[r,s.assignment]);});
 for(const type of ['saida_antecipada','presenca'])await block(`cadet report ${type}`,{},async s=>{
  await db.query('update profiles set student_id=$1 where id=$2',[s.student,id(2)]);await actor(2);
  await db.query('insert into internship_cadet_reports(assignment_id,student_id,report_type,reported_exit_at,reason,reported_by) values($1,$2,$3,$4,$5,$6)',[s.assignment,s.student,type,type==='saida_antecipada'?new Date(Date.parse(s.end)-60000).toISOString():null,'Ordem exige conferência',id(2)]);
  await actor(null,'none');
 });
 const waiting=await service({evaluation:false});check((await run()).applied,0,'no premature approval while waiting');
 await db.query("insert into internship_evaluations(id,assignment_id,version,student_id,context,source,status,recipient_name,recipient_contact,created_by,evaluator_name,evaluator_unit,ratings,details,incident,submitted_at) values($1,$2,1,$3,public.internship_evaluation_context($2),'digital','respondida','Oficial fictício','Contato fictício',$4,'Oficial fictício','Unidade fictícia',$5,$6,false,now())",[waiting.evaluation,waiting.assignment,waiting.student,id(1),JSON.stringify(ratings),JSON.stringify(details())]);
 check((await run()).applied,1,'late received ficha completes ordinary service next cycle');
 const qts=await block('QTS conflict',{offset:7},async s=>{await db.query("insert into schedule_documents values($1,$2,'published','processed')",[id(600),id(8)]);await db.query("insert into qts_activities values($1,$2,$3,'18:00','19:00',false)",[id(601),id(600),s.start.slice(0,10)]);});
 await db.query("update schedule_documents set processing_status='superseded' where id=$1",[id(600)]);
 check((await run()).applied,1,'superseded QTS no longer blocks');
 await block('active instruction',{offset:14},s=>db.query('insert into internship_instruction_blocks values($1,$2,$3,$4,true)',[id(seq++),id(10),s.start,s.end]));
 for(const attendance of ['integral','parcial','dispensa','falta','pendente']){
  const s=await service();await actor(1);
  if(attendance==='pendente')await db.query("insert into internship_execution_records(assignment_id,validation_status,attendance_status,entered_by)values($1,'pendente','integral',$2)",[s.assignment,id(1)]);
  else await db.query("select internship_homologate_execution($1,$2,$3,$4,$5,'Oficial fictício','Documento já analisado',null,true,'Decisão anterior preservada')",[s.assignment,attendance,['dispensa','falta'].includes(attendance)?null:s.start,['dispensa','falta'].includes(attendance)?null:s.end,attendance==='integral'?720:attendance==='parcial'?300:0]);
  const before=await scalar('select to_jsonb(r) from internship_execution_records r where assignment_id=$1',[s.assignment]);await run();
  check(await recordCount(s),1,`existing ${attendance} not duplicated`);
  check(await scalar('select to_jsonb(r) from internship_execution_records r where assignment_id=$1',[s.assignment]),before,`existing ${attendance} immutable`);
 }
 const paused=await service();await actor(1);await db.query('update internship_gbm_credit_authorizations set active=false where id=$1',[authorization]);
 check((await run()).applied,0,'disabled authorization stops worker');check(await recordCount(paused),0,'no credit while paused');
 await actor(1);await db.query('update internship_gbm_credit_authorizations set active=true where id=$1',[authorization]);
 await deny(()=>db.query("update internship_gbm_credit_authorizations set reference='Alteração indevida de regra já autorizada' where id=$1",[authorization]));
 await deny(()=>db.query('delete from internship_gbm_credit_authorizations where id=$1',[authorization]));
 await actor(null,'none');await db.query('update profiles set active=false where id=$1',[id(1)]);
 check((await run()).applied,0,'inactive author stops standing authority');
 await db.query('update profiles set active=true where id=$1',[id(1)]);
 check((await run()).applied,1,'re-enabled active authority');
 check((await run()).applied,0,'final repetition no additions');
 check(await scalar('select count(*)::int-count(distinct assignment_id)::int from internship_official_workload'),0,'ledger has no duplicate participation');
 check(await scalar("select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='internship_private' and p.proname like '%gbm%' and p.prosecdef"),0,'new private functions do not bypass caller privileges');
 check(await scalar("select has_function_privilege('authenticated','internship_private.process_gbm_credits(boolean)','execute')"),false,'worker inaccessible by API');
 check(await scalar("select has_table_privilege('authenticated','internship_private.gbm_credit_applications','insert')"),false,'receipt cannot be forged');
 check(await scalar("select bool_and(relrowsecurity) from pg_class where relname in ('internship_gbm_credit_authorizations','gbm_credit_applications')"),true,'RLS enabled');
 check(await scalar("select count(*)::int from cron.job where jobname='internship-beach-auto-credit'"),1,'beach scheduler preserved');
 const atomic=await service();
 await db.exec(`create function fail_test_receipt() returns trigger language plpgsql as $$begin if new.assignment_id='${atomic.assignment}' then raise exception 'Conflito simulado de recibo' using errcode='23505'; end if; return new; end$$;
 create trigger fail_test_receipt before insert on internship_private.gbm_credit_applications for each row execute function fail_test_receipt();`);
 const atomicBefore=await scalar("select jsonb_build_array((select count(*) from internship_execution_records),(select count(*) from internship_private.gbm_credit_applications),(select count(*) from audit_logs where entity='internship_gbm_credit'))");
 check((await run()).applied,0,'receipt conflict does not claim success');
 check(await scalar("select jsonb_build_array((select count(*) from internship_execution_records),(select count(*) from internship_private.gbm_credit_applications),(select count(*) from audit_logs where entity='internship_gbm_credit'))"),atomicBefore,'execution, receipt and audit roll back together');
 await db.exec('drop trigger fail_test_receipt on internship_private.gbm_credit_applications;drop function fail_test_receipt()');
 check((await run()).applied,1,'safe retry after concurrent receipt conflict');
 await actor(1);
 await deny(()=>db.query("insert into internship_execution_records(assignment_id,validation_status,attendance_status,actual_starts_at,actual_ends_at,approved_minutes,supervisor_name,paper_reference,entered_by,validated_by,validated_at) values($1,'homologado','integral',$2,$3,720,'Oficial fictício','Ficha concorrente',$4,$4,now())",[atomic.assignment,atomic.start,atomic.end,id(1)]));
 check(await recordCount(atomic),1,'database unique root prevents competing second credit');
 await actor(null,'none');
 await db.query('update profiles set student_id=$1 where id=$2',[id(348),id(2)]);
 await actor(1);await db.query("insert into internship_administrators(student_id,created_by,reason) values($1,$2,'Delegação fictícia para teste de isolamento')",[id(348),id(1)]);
 await actor(2);
 check(await scalar('select internship_can_manage()'),true,'delegated manager fixture');
 check(await scalar('select count(*)::int from internship_gbm_credit_authorizations'),0,'delegated manager cannot access curricular authorization');
 await deny(()=>db.query('select public.internship_authorize_gbm_automatic($1,$2,$3,$4)',[id(10),base,reference,id(502)]));
 await actor(null,'none');
 console.log(JSON.stringify({checks,database:'Disposable PostgreSQL',productionWrites:0,blockedCases:blocked.length}));
}catch(e){console.error(JSON.stringify({checks,error:e.message,code:e.code,where:e.where,stack:e.stack}));process.exitCode=1;}finally{await db.close();}
