/** Disposable PostgreSQL only. No .env, URL, token or production connection. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire('/tmp/cfo-modality-db-runtime/package.json');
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
 for(const name of ['0068_internship_foundation.sql','0070_internship_module_administrators.sql','0071_internship_weekend_hours.sql','0080_internship_evaluations.sql','0074_internship_attendance_points.sql'])await db.exec(await sql(name));
 await db.exec(definition(await sql('0073_internship_simplified_execution.sql'),'internship_guard_shift'));
 await db.exec(definition(await sql('0073_internship_simplified_execution.sql'),'internship_guard_execution'));
 await db.exec(`create table internship_handovers(outgoing_shift_id uuid,incoming_shift_id uuid);
 create table internship_instruction_blocks(id uuid primary key,program_id uuid,starts_at timestamptz,ends_at timestamptz,active boolean);
 grant select on schedule_documents,schedule_assignments to authenticated;`);
 for(const [n,role,active] of [[1,'coordenacao',true],[2,'aluno',true],[3,'secretaria',true],[4,'instrutor',true],[5,'coordenacao',false]]){
 await db.query('insert into auth.users values($1)',[id(n)]);await db.query('insert into profiles values($1,$2,$3,null)',[id(n),role,active]);}
 await db.query("insert into courses values($1,'CFO-2026')",[id(7)]);await db.query("insert into classes values($1,$2,'CFO 2026.1')",[id(8),id(7)]);
 for(let n=100;n<160;n++)await db.query('insert into students(id,class_id,student_number,war_name,full_name)values($1,$2,$3,$4,$4)',[id(n),id(8),n-99,`Cadete fictício ${n}`]);
 await db.query("insert into internship_programs(id,class_id,course_phase,name,starts_on,ends_on,required_minutes,target_minutes,status,published_by,published_at) values($1,$2,'CFO I','Programa fictício',current_date-120,current_date+120,15000,15120,'publicado',$3,now())",[id(10),id(8),id(1)]);
 await actor(1);await db.query('select public.internship_initialize_cfo_2026()');
 await db.exec('reset role');
 const oldGuard=await scalar("select md5(prosrc) from pg_proc where proname='internship_guard_execution'");
 const migration=(await sql('20261115154212_internship_beach_mobilization_automatic_credit.sql')).replace('create extension if not exists pg_cron with schema pg_catalog;','-- pg_cron scheduling is represented by the local fixture only.');
 await db.exec(migration);
 check(await scalar("select md5(prosrc) from pg_proc where proname='internship_guard_execution'"),oldGuard,'existing guard untouched');
 check(await scalar('select count(*)::int from internship_beach_credit_authorizations'),0,'DDL grants no credit or authorization');
 check(await scalar('select count(*)::int from internship_execution_records'),0,'no production-like backfill in migration');
 check(await scalar("select count(*)::int from cron.job where schedule='*/5 * * * *' and command='select internship_private.process_beach_credits();'"),1,'scheduled worker');
 const base=await scalar("select (current_date-extract(isodow from current_date)::int-28)::text");
 const time=(offset,hour)=>new Date(Date.parse(`${base}T${hour}:00:00-03:00`)+offset*86400000).toISOString();
 const reference='Determinação expressa da Coordenação para teste fictício.';
 await actor(1);await db.query('select public.internship_authorize_beach_automatic($1,$2,$3,$4)',[id(10),base,reference,id(500)]);
 check(await scalar('select public.internship_authorize_beach_automatic($1,$2,$3,$4)',[id(10),base,reference,id(500)]),id(10),'authorization idempotent');
 for(const n of [2,3,4,5]){await actor(n);await deny(()=>db.query('select public.internship_authorize_beach_automatic($1,$2,$3,$4)',[id(10),base,reference,id(501)]));await deny(()=>db.query('select internship_private.process_beach_credits()'));}
 await actor(null,'anon');await deny(()=>db.query('select public.internship_authorize_beach_automatic($1,$2,$3,$4)',[id(10),base,reference,id(501)]));
 await actor(1);await deny(()=>db.query('select internship_private.process_beach_credits()'));
 await db.exec('reset role');
 const type=await scalar("select id from internship_activity_types where program_id=$1 and code='guarda_vida'",[id(10)]);
 const site=await scalar("select id from internship_sites where program_id=$1 and site_type='praia' limit 1",[id(10)]);
 const resource=await scalar('select id from internship_resources where site_id=$1 limit 1',[site]);
 let studentSeq=100;
 async function service({offset=0,points=true,entryOffset=0,exitOffset=0,evaluation=true,incident=false,early=false,location='praia_livre'}={}){
  await db.exec('reset role');const shift=id(seq++),assignment=id(seq++),student=id(studentSeq++),ownResource=id(seq++);
  await db.query("insert into internship_resources(id,site_id,code,display_name,resource_type,capacity_per_shift)values($1,$2,$3,'Recurso fictício','posto_guarda_vida',1)",[ownResource,site,`r-${seq}`]);
  await actor(1);
  await db.query("insert into internship_operation_plans(id,program_id,code,title,status,officer_name,document_reference,starts_at,ends_at,created_by,authorized_by,authorized_at) values($1,$2,$3,'Operação fictícia','autorizado','Oficial fictício','Documento fictício',$4,$5,$6,$6,now())",[id(seq++),id(10),`test-${seq}`,time(offset,'10'),time(offset,'18'),id(1)]);
  const plan=id(seq-1);
  await db.query("insert into internship_shifts(id,program_id,activity_type_id,site_id,resource_id,operation_plan_id,starts_at,ends_at,capacity,status,created_by) values($1,$2,$3,$4,$5,$6,$7,$8,1,'rascunho',$9)",[shift,id(10),type,site,ownResource,plan,time(offset,'10'),time(offset,'18'),id(1)]);
  await db.query("insert into internship_assignments(id,shift_id,student_id,assignment_source,created_by)values($1,$2,$3,'manual',$4)",[assignment,shift,student,id(1)]);
  await db.query("update internship_shifts set status='publicado',published_at=now(),published_by=$2 where id=$1",[shift,id(1)]);
  await db.exec('reset role');
  if(points)for(const [kind,at,delta]of [['entrada',time(offset,'10'),entryOffset],['saida',time(offset,'18'),exitOffset]])await db.query('insert into internship_attendance_points(assignment_id,student_id,point_type,recorded_at,recorded_by,latitude,longitude,accuracy_m,location_status)values($1,$2,$3,$4,$5,0,0,1,$6)',[assignment,student,kind,new Date(Date.parse(at)+delta*60000).toISOString(),id(1),location]);
  if(evaluation)await db.query("insert into internship_evaluations(id,assignment_id,version,student_id,context,source,status,recipient_name,recipient_contact,created_by,evaluator_name,evaluator_unit,ratings,incident,submitted_at) values($1,$2,1,$3,public.internship_evaluation_context($2),'digital','respondida','Oficial fictício','Contato fictício',$4,'Oficial fictício','Unidade fictícia','{}',$5,now())",[id(seq++),assignment,student,id(1),incident]);
  if(early){await db.query('update profiles set student_id=$1 where id=$2',[student,id(2)]);await actor(2);
    await db.query("insert into internship_cadet_reports(assignment_id,student_id,report_type,reported_exit_at,reason,reported_by)values($1,$2,'saida_antecipada',$3,'Instrução fictícia',$4)",[assignment,student,time(offset,'17'),id(2)]);await db.exec('reset role');}
  return{assignment,shift,student,start:time(offset,'10'),end:time(offset,'18')};
 }
 // praia_livre was added after attendance migration; use the real current enum.
 await db.exec("alter table internship_attendance_points drop constraint internship_attendance_points_location_status_check;alter table internship_attendance_points add constraint internship_attendance_points_location_status_check check(location_status in('dentro','fora','impreciso','sem_configuracao','praia_livre'))");
 const good=await service();await actor(null,'none');
 check((await scalar('select internship_private.process_beach_credits()')).applied,1,'no coordination session needed');
 const rec=await scalar('select to_jsonb(r) from internship_execution_records r where assignment_id=$1',[good.assignment]);
 check(rec.approved_minutes,540,'full beach gets nine hours');check(rec.calculated_minutes,540,'considered interval includes mobilization');
 check(rec.decision_reason.includes('Por determinação da Coordenação'),true,'standing justification recorded');
 check((await scalar('select internship_private.process_beach_credits()')).applied,0,'worker replay cannot duplicate');
 check(await scalar('select count(*)::int from internship_execution_records where assignment_id=$1',[good.assignment]),1,'one official record');
 for(const opts of [{points:false},{evaluation:false},{incident:true},{early:true},{entryOffset:1},{exitOffset:-1},{location:'fora'},{location:'impreciso'},{offset:35}]){
  const s=await service(opts);await actor(null,'none');await db.query('select internship_private.process_beach_credits()');
  check(await scalar('select count(*)::int from internship_execution_records where assignment_id=$1',[s.assignment]),0,`blocked ${JSON.stringify(opts)}`);
 }
 const exam=await service({offset:7});
 await db.query("insert into schedule_documents values($1,$2,'published','processed')",[id(600),id(8)]);
 await db.query("insert into qts_activities values($1,$2,$3,'09:30','12:00',false)",[id(601),id(600),time(7,'10').slice(0,10)]);
 await actor(null,'none');await db.query('select internship_private.process_beach_credits()');
 check(await scalar('select count(*)::int from internship_execution_records where assignment_id=$1',[exam.assignment]),0,'QTS exam blocks automatic full credit');
 await db.query("update schedule_documents set processing_status='superseded' where id=$1",[id(600)]);await db.query('select internship_private.process_beach_credits()');
 check(await scalar('select count(*)::int from internship_execution_records where assignment_id=$1',[exam.assignment]),1,'superseded QTS does not block');
 const manual=await service({offset:14,points:false});await actor(1);
 const manualId=await scalar("select internship_homologate_execution($1,'integral',$2,$3,480,'Oficial fictício','Ficha fictícia',null,null,null)",[manual.assignment,manual.start,manual.end]);
 check(await scalar('select approved_minutes from internship_execution_records where id=$1',[manualId]),540,'normal manual path also includes bonus once');
 // Historical corrections predate the standing rule and retain their original rows.
 const historical=[];
 for(let i=0;i<3;i++){
  const s=await service({offset:-7,points:false});await actor(1);
  const recordId=await scalar("select internship_homologate_execution($1,'integral',$2,$3,480,'Oficial fictício','Ficha original',null,null,null)",[s.assignment,s.start,s.end]);
  historical.push({...s,recordId});
 }
 const expected=historical.map(s=>({assignmentId:s.assignment,recordId:s.recordId}));
 await actor(2);await deny(()=>db.query('select internship_correct_beach_mobilization($1,$2,$3)',[id(10),id(700),JSON.stringify(expected)]));
 await actor(1);await deny(()=>db.query('select internship_correct_beach_mobilization($1,$2,$3)',[id(10),id(700),JSON.stringify([expected[0],{...expected[1],recordId:id(999)}])]));
 check(await scalar('select count(*)::int from internship_execution_records where revision_of_id=$1',[historical[0].recordId]),0,'stale later entry rolls back whole batch');
 check(await scalar('select internship_correct_beach_mobilization($1,$2,$3)',[id(10),id(700),JSON.stringify(expected)]),{corrected:3,alreadyApplied:0,addedMinutes:180},'reviewed batch');
 check(await scalar('select internship_correct_beach_mobilization($1,$2,$3)',[id(10),id(700),JSON.stringify(expected)]),{corrected:0,alreadyApplied:3,addedMinutes:0},'batch replay');
 for(const s of historical){check(await scalar('select approved_minutes from internship_execution_records where id=$1',[s.recordId]),480,'old row preserved');check(await scalar('select approved_minutes from internship_official_workload where assignment_id=$1',[s.assignment]),540,'official ledger selects corrected version once');}
 const dispensed=await service({offset:21});await actor(1);await db.query("select internship_homologate_execution($1,'dispensa',null,null,0,'Oficial fictício','Dispensa fictícia','Ordem fictícia',true,'Dispensa determinada')",[dispensed.assignment]);await actor(null,'none');await db.query('select internship_private.process_beach_credits()');
 check(await scalar('select approved_minutes from internship_official_workload where assignment_id=$1',[dispensed.assignment]),0,'dispensation remains zero despite points and evaluation');
 check(await scalar('select count(*)::int from internship_execution_records where assignment_id=$1',[dispensed.assignment]),1,'dispensation not revised');
 const partial=await service({offset:21});await actor(1);
 await db.query("select internship_homologate_execution($1,'parcial',$2,$3,300,'Oficial fictício','Ficha parcial','Jornada parcial',true,'Prova e jornada parcial')",[partial.assignment,partial.start,new Date(Date.parse(partial.start)+300*60000).toISOString()]);
 await actor(null,'none');await db.query('select internship_private.process_beach_credits()');
 check(await scalar('select approved_minutes from internship_official_workload where assignment_id=$1',[partial.assignment]),300,'explicit partial credit unchanged');
 const inactive=await service({offset:21});await actor(1);
 await db.query('update internship_beach_credit_authorizations set active=false where program_id=$1',[id(10)]);
 await actor(null,'none');await db.query('select internship_private.process_beach_credits()');
 check(await scalar('select count(*)::int from internship_execution_records where assignment_id=$1',[inactive.assignment]),0,'disabled standing rule stops automation');
 await actor(1);await db.query('update internship_beach_credit_authorizations set active=true where program_id=$1',[id(10)]);
 await deny(()=>db.query('update internship_beach_credit_authorizations set mobilization_minutes=15 where program_id=$1',[id(10)]));
 await deny(()=>db.query('update internship_beach_credit_authorizations set reference=$2 where program_id=$1',[id(10),'Reescrita indevida da autorização original']));
 await actor(2);check((await db.query('update internship_beach_credit_authorizations set active=false where program_id=$1 returning program_id',[id(10)])).rows,[],'student cannot change activation through RLS');
 await actor(null,'none');await db.query('select internship_private.process_beach_credits()');
 check(await scalar('select approved_minutes from internship_official_workload where assignment_id=$1',[inactive.assignment]),540,'reenabled rule processes completed evidence');
 check(await scalar("select count(*)::int from audit_logs where entity='internship_beach_credit_correction'"),3,'historical corrections audited individually');
 check(await scalar("select has_function_privilege('authenticated','internship_private.process_beach_credits()','execute')"),false,'authenticated cannot invoke worker');
 check(await scalar("select has_function_privilege('service_role','internship_private.process_beach_credits()','execute')"),false,'worker not a service API');
 check(await scalar("select has_table_privilege('authenticated','internship_private.beach_credit_applications','insert')"),false,'receipts cannot be forged');
 await actor(null,'none');await db.exec(await sql('20261115161637_internship_beach_correction_operator_only.sql'));
 check(await scalar("select has_function_privilege('authenticated','public.internship_correct_beach_mobilization(uuid,uuid,jsonb)','execute')"),false,'completed batch is not left as a Data API endpoint');
 await actor(1);await deny(()=>db.query('select internship_correct_beach_mobilization($1,$2,$3)',[id(10),id(700),JSON.stringify(expected)]));
 await actor(1,'none');
 check(await scalar('select internship_correct_beach_mobilization($1,$2,$3)',[id(10),id(700),JSON.stringify(expected)]),{corrected:0,alreadyApplied:3,addedMinutes:0},'operator audit replay remains idempotent');
 await actor(null,'none');check((await scalar('select internship_private.process_beach_credits()')).applied,0,'scheduled automation remains operational after hardening');
 console.log(JSON.stringify({checks,database:'Disposable PostgreSQL',productionWrites:0}));
}catch(e){console.error(JSON.stringify({checks,error:e.message,code:e.code,where:e.where}));process.exitCode=1;}finally{await db.close();}
