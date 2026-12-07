/** Banco descartável: testa o lote, usando a RPC e a guarda lidas de produção, sem acesso remoto. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire('/private/tmp/cfo-display-test/package.json');
const {PGlite}=require('@electric-sql/pglite');
const plan=JSON.parse(readFileSync('docs/evidencias/homologacoes-21-11-2026-atestos-planejamento.json','utf8'));
const template=readFileSync('scripts/homologate-atestos-2026-11-21.template.sql','utf8');
const expr=readFileSync('tests/fixtures/pending-homologation-2026-11-20/source-fingerprint.sql','utf8').trim().replaceAll('to_jsonb(e)','to_jsonb(ev_source)').replaceAll('to_jsonb(p)','to_jsonb(pt_src)').replaceAll('order by p.id','order by pt_src.id').replaceAll('internship_attendance_points p where p.assignment_id','internship_attendance_points pt_src where pt_src.assignment_id');
const native=readFileSync('tests/fixtures/pending-homologation-2026-11-20/native-rpc-and-guard.sql','utf8');
let checks=0;
const check=(a,b,label)=>{assert.deepEqual(a,b,label);checks++;};
for(const scenario of ['apply_repeat','stale_point','missing_evaluation','outside_location','prior_execution','inactive_coordination']){
 const db=new PGlite();const p=structuredClone(plan.payload);
 try{
  await db.exec(`create role authenticated;create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create table public.profiles(id uuid primary key,active boolean,role text);
   create function public.internship_has_role(text[]) returns boolean language sql stable as $$select exists(select 1 from profiles where id=auth.uid() and active and role=any($1))$$;
   create table students(id uuid primary key,deleted_at timestamptz,course_status text);
   create table internship_activity_types(id uuid primary key,code text);
   create table internship_shifts(id uuid primary key,program_id uuid,activity_type_id uuid,status text,starts_at timestamptz,ends_at timestamptz,planned_minutes integer);
   create table internship_assignments(id uuid primary key,student_id uuid,shift_id uuid,status text);
   create table internship_evaluations(id uuid primary key,assignment_id uuid,version integer,status text,context jsonb,incident boolean,submitted_at timestamptz,evaluator_name text);
   create function internship_evaluation_context(uuid) returns jsonb language sql stable as $$select jsonb_build_object('assignmentId',$1)$$;
   revoke all on function internship_evaluation_context(uuid) from public,authenticated;
   create function internship_evaluation_assignment(uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$begin if not internship_has_role(array['coordenacao']) then raise exception 'Acesso negado'; end if; return internship_evaluation_context($1);end$$;
   create table internship_attendance_points(id uuid primary key,assignment_id uuid,student_id uuid,point_type text,recorded_at timestamptz,location_status text);
   create table internship_cadet_reports(id uuid primary key,assignment_id uuid,reason text);
   create table internship_handovers(outgoing_shift_id uuid,incoming_shift_id uuid);
   create table internship_execution_records(id uuid primary key default gen_random_uuid(),assignment_id uuid,revision_of_id uuid,validation_status text,attendance_status text,actual_starts_at timestamptz,actual_ends_at timestamptz,approved_minutes integer,calculated_minutes integer generated always as ((extract(epoch from(actual_ends_at-actual_starts_at))/60)::integer) stored,supervisor_name text,paper_reference text,occurrence_reason text,occurrence_justified boolean,decision_reason text,entered_by uuid,entered_at timestamptz default now(),validated_by uuid,validated_at timestamptz);
   create unique index first_execution on internship_execution_records(assignment_id) where revision_of_id is null;
   create view internship_official_workload as select r.id record_id,r.assignment_id,a.student_id,s.program_id,r.approved_minutes from internship_execution_records r join internship_assignments a on a.id=r.assignment_id join internship_shifts s on s.id=a.shift_id where r.validation_status='homologado' and not exists(select 1 from internship_execution_records child where child.revision_of_id=r.id);
  `);
  const tables=template.match(/names text\[\]:=array\[([^\]]+)\]/)[1].match(/'[^']+'/g).map(x=>x.slice(1,-1));
  for(const table of tables){const exists=(await db.query('select to_regclass($1) x',[table])).rows[0].x;if(!exists)await db.exec(`create table ${table}(id uuid primary key)`);}
  await db.exec(native);
  await db.exec('create trigger guard_execution before insert on internship_execution_records for each row execute function internship_guard_execution();grant usage on schema public,auth to authenticated;grant select on all tables in schema public to authenticated;grant update on internship_assignments,internship_shifts to authenticated');
  await db.query('insert into profiles values($1,true,\'coordenacao\')',[p.actorId]);
  for(const row of p.rows){
   await db.query("insert into students values($1,null,'matriculado') on conflict do nothing",[row.student_id]);
   const type=(await db.query('insert into internship_activity_types(id,code) values(gen_random_uuid(),$1) returning id',[row.activity])).rows[0].id;
   const shift=(await db.query("insert into internship_shifts values(gen_random_uuid(),$1,$2,'publicado',$3,$4,$5) returning id",[p.programId,type,row.starts_at,row.ends_at,row.planned_minutes])).rows[0].id;
   await db.query("insert into internship_assignments values($1,$2,$3,'prevista')",[row.assignment_id,row.student_id,shift]);
   await db.query("insert into internship_evaluations values($1,$2,$3,'respondida',internship_evaluation_context($2),false,now(),$4)",[row.evaluation_id,row.assignment_id,row.evaluation_version,row.supervisor_name]);
   for(const point of [row.entry,row.exit].filter(Boolean)) await db.query('insert into internship_attendance_points values($1,$2,$3,$4,$5,$6)',[point.id,row.assignment_id,row.student_id,point.point_type,point.recorded_at,point.location_status]);
  }
  // Uma ficha anterior de outro serviço deve sobreviver intacta.
  const base=p.rows[0];const old=(await db.query('insert into internship_assignments select gen_random_uuid(),student_id,shift_id,status from internship_assignments where id=$1 returning id',[base.assignment_id])).rows[0].id;
  await db.query('select set_config(\'request.jwt.claim.sub\',$1,false)',[p.actorId]);
  await db.query("select internship_homologate_execution($1,'parcial',$2,$3,60,'Oficial fictício','Ficha anterior preservada',null,null,'Crédito fictício anterior')",[old,base.actual_starts_at,base.actual_ends_at]);
  const before=(await db.query('select sum(approved_minutes) minutes,count(*) n from internship_official_workload')).rows[0];
  for(const row of p.rows){row.source_fingerprint=(await db.query(`select ${expr} fingerprint from internship_assignments a join internship_shifts s on s.id=a.shift_id join lateral(select e0.* from internship_evaluations e0 where e0.assignment_id=a.id order by version desc limit 1) ev_source on true where a.id=$1`,[row.assignment_id])).rows[0].fingerprint;}
  if(scenario==='stale_point')await db.query("update internship_attendance_points set recorded_at=recorded_at+interval '1 minute' where id=$1",[p.rows[6].entry.id]);
  if(scenario==='missing_evaluation')await db.query("update internship_evaluations set status='aguardando' where id=$1",[p.rows[6].evaluation_id]);
  if(scenario==='outside_location')await db.query("update internship_attendance_points set location_status='incerto' where id=$1",[p.rows[6].exit.id]);
  if(scenario==='prior_execution')await db.query("select internship_homologate_execution($1,'parcial',$2,$3,60,'Outro oficial','Outra decisão',null,null,'Decisão concorrente fictícia')",[p.rows[6].assignment_id,p.rows[6].actual_starts_at,p.rows[6].actual_ends_at]);
  if(scenario==='inactive_coordination')await db.exec('update profiles set active=false');
  const batch=template.replace('__PAYLOAD__',JSON.stringify(p)).replace('__FINGERPRINT__',expr);
  if(scenario==='apply_repeat'){
   await db.exec(batch);
   const after=(await db.query('select sum(approved_minutes) minutes,count(*) n from internship_official_workload')).rows[0];
   check(Number(after.minutes)-Number(before.minutes),5400,'90h exatas');check(Number(after.n)-Number(before.n),7,'7 participações únicas');
   check((await db.query('select count(*)::int n from internship_execution_records where attendance_status=\'parcial\'')).rows[0].n,8,'Horários parciais preservados com carga autorizada');
   await db.exec(batch);check((await db.query('select count(*)::int n from internship_execution_records')).rows[0].n,8,'Repetição sem novo crédito');
   check((await db.query("select count(*)::int n from internship_evaluations where status='respondida'")).rows[0].n,7,'Avaliações não liberadas falsamente');
  }else{
   await assert.rejects(()=>db.exec(batch));checks++;
   await db.exec('rollback;reset role');
   check((await db.query('select count(*)::int n from internship_execution_records')).rows[0].n,scenario==='prior_execution'?2:1,'Falha reverte o lote inteiro');
  }
 }catch(e){console.error(JSON.stringify({scenario,error:e.message,code:e.code,where:e.where,position:e.position,internalQuery:e.internalQuery}));process.exitCode=1;break;}finally{await db.close();}
}
console.log(JSON.stringify({checks,passed:!process.exitCode,productionWrites:0,scope:'Lote atômico, frescor, pendências, autoridade e repetição; RPC e guarda atuais em esquema mínimo descartável.'}));
