/** Sem acesso a produção: autorização e escopo da rotina de prazos. */
import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';
const {PGlite}=createRequire('/private/tmp/cfo-display-test/package.json')('@electric-sql/pglite');
const migration=await readFile('supabase/migrations/20261122003306_scope_followup_deadline_execution.sql','utf8');
const source=await readFile('supabase/migrations/0033_cadet_followup.sql','utf8');
const begin=source.indexOf('create or replace function public.expire_follow_up_deadlines()');
const end=source.indexOf('$$;',begin)+3;assert.ok(begin>=0&&end>begin);const routine=source.slice(begin,end);
for(const [who,claimRole,expected] of [['aluno','authenticated',1],['inativo','authenticated',0],['coordenacao','authenticated',2],['service','service_role',2]]){
 const db=new PGlite();try{
 await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function auth.role() returns text language sql stable as $$select nullif(current_setting('test.role',true),'')$$;
 create table profiles(id uuid,active boolean,role text,student_id uuid);
 create table fo_reasons(id uuid,kind text,normalized_label text);
 create function public.normalize_label(text) returns text language sql immutable as $$select $1$$;
 create table follow_up_records(id uuid default gen_random_uuid(),student_id uuid,class_id uuid,type text,reason_id uuid,reason_text text,notes text,status text,requires_manifestation boolean,deadline_at timestamptz,occurred_at timestamptz,auto_generated boolean,origin_record_id uuid,created_by_name text);
 create table follow_up_events(record_id uuid,event_type text,description text,actor_name text);
 insert into profiles values ('00000000-0000-0000-0000-000000000011',true,'aluno','00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000012',false,'aluno','00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000013',true,'coordenacao',null);
 insert into follow_up_records(student_id,status,requires_manifestation,deadline_at,occurred_at) values ('00000000-0000-0000-0000-000000000001','aguardando_manifestacao',true,now()-interval '1 hour',now()-interval '2 days'),('00000000-0000-0000-0000-000000000002','aguardando_manifestacao',true,now()-interval '1 hour',now()-interval '2 days');`);
 await db.exec(routine);await db.exec(migration);
 const id=who==='aluno'?'11':who==='inativo'?'12':who==='coordenacao'?'13':null;
 await db.query("select set_config('test.uid',$1,false),set_config('test.role',$2,false)",[id?`00000000-0000-0000-0000-0000000000${id}`:'',claimRole]);
 await db.exec(`set role ${claimRole}`);
 assert.equal((await db.query('select public.expire_follow_up_deadlines() as n')).rows[0].n,expected,who);
 assert.equal((await db.query('select public.expire_follow_up_deadlines() as n')).rows[0].n,0,'idempotência');
 await db.exec('reset role');assert.equal(Number((await db.query("select count(*) n from follow_up_records where status='prazo_expirado'")).rows[0].n),expected,who);
 }finally{await db.close();}
}
console.log('Prazos: escopo do aluno, perfil inativo, Coordenação, serviço e repetição verificados.');
