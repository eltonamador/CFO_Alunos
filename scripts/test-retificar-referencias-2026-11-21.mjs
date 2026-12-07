/** Cenários transacionais em PostgreSQL descartável. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire('/private/tmp/cfo-display-test/package.json');
const {PGlite}=require('@electric-sql/pglite');
const source=JSON.parse(readFileSync('docs/evidencias/retificacao-referencias-21-11-2026-planejamento.json','utf8'));
const template=readFileSync('scripts/retificar-referencias-avaliacao-2026-11-21.template.sql','utf8');
const native=readFileSync('tests/fixtures/pending-homologation-2026-11-20/native-rpc-and-guard.sql','utf8');
const uid=n=>`aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12,'0')}`;
let checks=0;
for(const scenario of ['apply_repeat','stale_record','revoked_evaluation','different_context','inactive_coordinator']) {
 const db=new PGlite(),p=structuredClone(source);
 try {
  await db.exec(`create role authenticated; create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create table profiles(id uuid primary key,active boolean,role text);
   create function internship_has_role(text[]) returns boolean language sql stable as $$select exists(select 1 from profiles where id=auth.uid() and active and role=any($1))$$;
   create table internship_shifts(id uuid primary key,program_id uuid,status text,starts_at timestamptz,ends_at timestamptz,planned_minutes int);
   create table internship_assignments(id uuid primary key,student_id uuid,shift_id uuid,status text);
   create table internship_evaluations(id uuid primary key,assignment_id uuid,student_id uuid,version int,status text,context jsonb);
   create function internship_evaluation_assignment(uuid) returns jsonb language sql stable as $$select jsonb_build_object('assignmentId',$1)$$;
   create table internship_handovers(outgoing_shift_id uuid,incoming_shift_id uuid);
   create table internship_execution_records(id uuid primary key default gen_random_uuid(),assignment_id uuid,revision_of_id uuid,validation_status text,attendance_status text,actual_starts_at timestamptz,actual_ends_at timestamptz,approved_minutes int,supervisor_name text,supervisor_unit text,paper_reference text,occurrence_reason text,occurrence_justified boolean,decision_reason text,entered_by uuid,entered_at timestamptz default now(),validated_by uuid,validated_at timestamptz);
   create view internship_official_workload as select r.id record_id,r.assignment_id,a.student_id,r.approved_minutes from internship_execution_records r join internship_assignments a on a.id=r.assignment_id where r.validation_status='homologado' and not exists(select 1 from internship_execution_records child where child.revision_of_id=r.id and child.validation_status='homologado');`);
  const tables=template.match(/names text\[\]:=array\[([^\]]+)\]/)[1].match(/'[^']+'/g).map(x=>x.slice(1,-1));
  for(const table of tables)if(!(await db.query('select to_regclass($1) x',[table])).rows[0].x)await db.exec(`create table ${table}(id uuid primary key)`);
  await db.exec(native);
  await db.exec('create trigger guard_execution before insert on internship_execution_records for each row execute function internship_guard_execution();grant usage on schema public,auth to authenticated;grant select on all tables in schema public to authenticated;grant update on internship_assignments to authenticated');
  await db.query("insert into profiles values($1,true,'coordenacao')",[p.actorId]);
  for(let i=0;i<p.rows.length;i++){
   const row=p.rows[i],student=uid(100+i),shift=uid(200+i),bad=uid(300+i),own=uid(400+i),record=uid(500+i);
   row.assignment_id=uid(600+i);row.record_id=record;row.ref=bad;row.own_id=own;row.own_version=1;row.approved_minutes=720;
   await db.query("insert into internship_shifts values($1,$2,'publicado','2026-11-15 21:00Z','2026-11-16 09:00Z',720)",[shift,uid(1)]);
   await db.query("insert into internship_assignments values($1,$2,$3,'prevista')",[row.assignment_id,student,shift]);
   await db.query("insert into internship_evaluations values($1,$2,$3,1,'liberada',internship_evaluation_assignment($2))",[own,row.assignment_id,student]);
   await db.query("insert into internship_evaluations values($1,$2,$3,1,'liberada',internship_evaluation_assignment($2))",[bad,uid(800+i),uid(900+i)]);
   await db.query("insert into internship_execution_records(id,assignment_id,validation_status,attendance_status,actual_starts_at,actual_ends_at,approved_minutes,supervisor_name,paper_reference,entered_by,validated_by) values($1,$2,'homologado','integral','2026-11-15 21:00Z','2026-11-16 09:00Z',720,'Oficial fictício',$3,$4,$4)",[record,row.assignment_id,`Avaliação digital ${bad}`,p.actorId]);
   row.record_hash=(await db.query('select md5(to_jsonb(r)::text) h from internship_execution_records r where id=$1',[record])).rows[0].h;
   row.evaluation_hash=(await db.query('select md5(to_jsonb(e)::text) h from internship_evaluations e where id=$1',[own])).rows[0].h;
  }
  if(scenario==='stale_record')await db.query("update internship_execution_records set supervisor_name='Outro oficial' where id=$1",[p.rows[21].record_id]);
  if(scenario==='revoked_evaluation')await db.query("update internship_evaluations set status='revogada' where id=$1",[p.rows[21].own_id]);
  if(scenario==='different_context')await db.query("update internship_evaluations set context='{}' where id=$1",[p.rows[21].own_id]);
  if(scenario==='inactive_coordinator')await db.exec('update profiles set active=false');
  const sql=template.replace('__PAYLOAD__',JSON.stringify(p));
  if(scenario==='apply_repeat'){
   await db.exec(sql);
   let r=(await db.query('select count(*)::int n,sum(approved_minutes)::int total from internship_official_workload')).rows[0];assert.deepEqual(r,{n:22,total:15840});checks++;
   assert.equal((await db.query('select count(*)::int n from internship_execution_records')).rows[0].n,44);checks++;
   await db.exec(sql);assert.equal((await db.query('select count(*)::int n from internship_execution_records')).rows[0].n,44);checks++;
  } else {
   await assert.rejects(()=>db.exec(sql));checks++;await db.exec('rollback;reset role');
   assert.equal((await db.query('select count(*)::int n from internship_execution_records')).rows[0].n,22);checks++;
  }
 }catch(e){console.error(JSON.stringify({scenario,error:e.message,code:e.code,where:e.where}));process.exitCode=1;break;}finally{await db.close();}
}
console.log(JSON.stringify({checks,passed:!process.exitCode,productionWrites:0}));
