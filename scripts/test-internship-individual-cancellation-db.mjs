/** PostgreSQL descartável: RPCs/migrations reais, identidades e escalas inteiramente fictícias. */
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const runtime = createRequire('/private/tmp/cfo-cancellation-db-runtime/package.json');
const { PGlite } = runtime('@electric-sql/pglite');
const db = new PGlite();
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let checks = 0;
const check = (a,b,label) => { assert.deepEqual(a,b,label); checks++; };
const scalar = async (q,p=[]) => Object.values((await db.query(q,p)).rows[0])[0];
const deny = async (fn, codes=['42501','23514','23505','40001']) => { await assert.rejects(fn,e=>codes.includes(e.code)); checks++; };
const migrations='supabase/migrations/';
const old=await readFile(migrations+'20261010125732_internship_schedule_cancellation.sql','utf8');
const functionSql = (source,name) => { const start=source.indexOf('create function public.'+name+'('); return source.slice(start,source.indexOf('$$;',start)+3); };
try {
 await db.exec(`create role anon; create role authenticated;
 create schema auth; create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table profiles(id uuid primary key, role text, active boolean, full_name text, delegated boolean default false);
 create table students(id uuid primary key,student_number integer,war_name text);
 create table internship_programs(id uuid primary key,status text,timezone text);
 create table internship_sites(id uuid primary key,site_type text,name text);
 create table internship_activity_types(id uuid primary key,code text,name text);
 create table internship_shifts(id uuid primary key,program_id uuid,site_id uuid,activity_type_id uuid,status text,starts_at timestamptz,ends_at timestamptz,change_reason text);
 create table internship_assignments(id uuid primary key,shift_id uuid,student_id uuid,status text,reason text,updated_by uuid);
 create table internship_execution_records(assignment_id uuid);
 create table internship_attendance_points(assignment_id uuid);
 create table internship_cadet_reports(assignment_id uuid);
 create table internship_evaluations(assignment_id uuid,status text,reviewed_at timestamptz,reviewed_by uuid,review_note text);
 create table internship_handovers(outgoing_shift_id uuid,incoming_shift_id uuid);
 create table internship_change_requests(id uuid,assignment_id uuid,other_assignment_id uuid,status text);
 create table audit_logs(actor_id uuid,actor_role text,entity text,entity_id uuid,action text,before_data jsonb,after_data jsonb,reason text);
 create function public.current_role() returns text language sql stable security definer as $$select role from profiles where id=auth.uid()$$;
 create function internship_is_coordinator() returns boolean language sql stable security definer as $$select exists(select 1 from profiles where id=auth.uid() and active and role='coordenacao')$$;
 create function internship_can_manage() returns boolean language sql stable security definer as $$select exists(select 1 from profiles where id=auth.uid() and active and (role='coordenacao' or (role='aluno' and delegated)))$$;
 create function internship_audit_change() returns trigger language plpgsql security definer as $$begin insert into audit_logs(actor_id,entity,entity_id,after_data) values(auth.uid(),tg_table_name,new.id,to_jsonb(new)); return new; end$$;
 create function internship_cancel_batch(uuid,uuid[],uuid[],text,jsonb) returns integer language sql as $$select 0$$;
 grant usage on schema public,auth to anon,authenticated;
 `);
 await db.exec(functionSql(old,'internship_lock_cancellation_scope'));
 await db.exec(functionSql(old,'internship_assert_cancellable_shift'));
 await db.exec(functionSql(old,'internship_revoke_cancelled_assignment_invites'));
 await db.exec(await readFile(migrations+'20261010134330_internship_cancellation_approval.sql','utf8'));
 await db.exec(await readFile(migrations+'20261010140939_fix_internship_cancellation_item_audit.sql','utf8'));
 await db.exec(await readFile(migrations+'20261018171518_internship_individual_cancellation_approval.sql','utf8'));
 await db.exec(await readFile(migrations+'20261018172100_internship_coordination_dispense_assignment.sql','utf8'));
 await db.exec(`create trigger guard_cancel before update of status on internship_assignments for each row when(new.status='cancelada') execute function internship_guard_delegated_cancellation();
 create trigger revoke_cancelled_invites after update of status on internship_assignments for each row when(old.status is distinct from new.status and new.status='cancelada') execute function internship_revoke_cancelled_assignment_invites();
 create trigger assignment_audit after update on internship_assignments for each row execute function internship_audit_change();
 alter table internship_assignments enable row level security;
 grant select,update on internship_assignments to authenticated;
 grant select on internship_shifts to authenticated;
 create policy assignment_read on internship_assignments for select to authenticated using(internship_can_manage());
 create policy assignment_update on internship_assignments for update to authenticated using(internship_can_manage()) with check(internship_can_manage());`);
 for (const [n,role,active,delegated] of [[1,'coordenacao',true,false],[2,'aluno',true,true],[3,'aluno',true,false],[4,'aluno',false,true],[5,'instrutor',true,false],[6,'coordenacao',false,false]]) {
  await db.query('insert into auth.users values($1)',[id(n)]);
  await db.query('insert into profiles values($1,$2,$3,$4,$5)',[id(n),role,active,'Usuário fictício '+n,delegated]);
 }
 for (const n of [11,12]) await db.query('insert into students values($1,$2,$3)',[id(n),n,'Cadete fictício '+n]);
 await db.query("insert into internship_programs values($1,'publicado','America/Belem')",[id(20)]);
 for (const [n,kind] of [[21,'gbm'],[22,'praia']]) await db.query('insert into internship_sites values($1,$2,$3)',[id(n),kind,kind]);
 for (const [n,code] of [[23,'usb'],[24,'ar'],[25,'guarda_vida'],[26,'outro']]) await db.query('insert into internship_activity_types values($1,$2,$2)',[id(n),code]);
 const actor = async n => { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]); await db.exec('set role authenticated'); };
 let next=100;
 const fixture=async(offset=1,activity=23) => {
  await db.exec('reset role'); const shift=id(next++),assignment=id(next++),other=id(next++);
  const start=await scalar("select (date_trunc('day',now() at time zone 'America/Belem') + $1 * interval '1 day') at time zone 'America/Belem'",[offset]);
  const end=await scalar("select $1::timestamptz+interval '8 hours'",[start]);
  await db.query("insert into internship_shifts values($1,$2,$3,$4,'publicado',$5,$6,null)",[shift,id(20),id(activity===25?22:21),id(activity),start,end]);
  for (const [a,s] of [[assignment,11],[other,12]]) await db.query("insert into internship_assignments values($1,$2,$3,'prevista',null,null)",[a,shift,id(s)]);
  return {shift,assignment,other,start,end};
 };
 const request=async(f,reason='forca_maior',student=id(11),start=f.start) => scalar('select internship_request_individual_cancellation($1,$2,$3,$4,$5,$6)',[f.assignment,student,start,f.end,reason,'Suspensão fictícia para teste']);
 const decide=async(r,yes=true) => scalar('select internship_decide_cancellation($1,$2,$3)',[r,yes,yes?null:'Recusa fictícia para teste']);
 const state=async f => scalar('select jsonb_build_object(\'assignment\',a.status,\'shift\',s.status,\'other\',o.status) from internship_assignments a join internship_shifts s on s.id=a.shift_id join internship_assignments o on o.id=$2 where a.id=$1',[f.assignment,f.other]);
 let f=await fixture();
 for(const n of [3,4,5,6]) { await actor(n); await deny(()=>request(f)); }
 await db.exec('reset role; set role anon'); await deny(()=>request(f));
 await actor(2); const r=await request(f);
 check(await state(f),{assignment:'prevista',shift:'publicado',other:'prevista'},'solicitação não altera escala');
 check(await scalar('select count(*)::int from internship_cancellation_request_items where request_id=$1',[r]),1,'somente um cadete');
 await deny(()=>request(f)); await deny(()=>decide(r));
 await deny(()=>db.query("update internship_assignments set status='cancelada' where id=$1",[f.assignment]));
 await deny(()=>scalar('select internship_cancel_assignment($1,$2)',[f.assignment,'Atalho proibido']));
 await deny(()=>scalar('select internship_assert_cancellable_assignment($1)',[f.assignment]));
 await actor(3); check(await scalar('select count(*)::int from internship_cancellation_requests'),0,'aluno comum não consulta pedidos');
 await actor(1); check(await decide(r),1,'Coordenação homologa');
 check(await state(f),{assignment:'cancelada',shift:'publicado',other:'prevista'},'preserva outro cadete no turno compartilhado');
 await deny(()=>decide(r));
 await db.exec('reset role'); check(await scalar("select count(*)::int from audit_logs where entity='internship_assignments' and entity_id=$1",[f.assignment]),1,'cancelamento auditado uma vez');
 check(await scalar("select count(*)::int from audit_logs where entity='internship_cancellation_request_items' and entity_id=$1",[f.assignment]),1,'item auditado');
 // Última participação ativa cancela o turno, preservando seus registros.
 await actor(2); const rr=await request({...f,assignment:f.other},'outro',id(12)); await actor(1); await decide(rr);
 check((await state(f)).shift,'cancelado','turno vazio cancelado');
 // Próprio dia, nos dois tipos de serviço; a data local evita retroatividade por UTC.
 for(const activity of [23,24,25]) {
  f=await fixture(0,activity); await actor(2);
  await deny(()=>request(f,'outro'));
  const current=await request(f); check(await scalar('select status from internship_cancellation_requests where id=$1',[current]),'pendente','força maior no dia aceita');
  await actor(1); await decide(current,false); check((await state(f)).assignment,'prevista','recusa preserva escala');
 }
 f=await fixture(-1); await actor(2); await deny(()=>request(f));
 f=await fixture(1,26); await actor(2); await deny(()=>request(f));
 f=await fixture(); await actor(2); await deny(()=>request(f,'forca_maior',id(12))); await deny(()=>request(f,'forca_maior',id(11),'2099-01-01T00:00:00Z'));
 // Cada evidência impede o pedido individual.
 for(const table of ['internship_execution_records','internship_attendance_points','internship_cadet_reports','internship_evaluations']) {
  f=await fixture(0); await db.query(`insert into ${table} values($1${table==='internship_evaluations'?",'respondida'":''})`,[f.assignment]);
  await actor(2); await deny(()=>request(f));
 }
 f=await fixture(); await db.query('insert into internship_handovers values($1,null)',[f.shift]); await actor(2); await deny(()=>request(f));
 f=await fixture(); await db.query("insert into internship_change_requests values($1,$2,null,'pendente')",[id(next++),f.assignment]); await actor(2); await deny(()=>request(f));
 // Novo ponto após solicitação impede homologação; recusar continua possível.
 f=await fixture(); await actor(2); const late=await request(f); await db.exec('reset role'); await db.query('insert into internship_attendance_points values($1)',[f.assignment]);
 await actor(1); await deny(()=>decide(late)); check((await state(f)).assignment,'prevista','execução posterior impede aprovação'); await decide(late,false);
 // Horário alterado exige nova conferência.
 f=await fixture(); await actor(2); const stale=await request(f); await db.exec('reset role'); await db.query("update internship_shifts set starts_at=starts_at+interval '1 hour' where id=$1",[f.shift]);
 await actor(1); await deny(()=>decide(stale)); await decide(stale,false);
 // Execução de outro cadete não elimina o direito de cancelar só a participação não executada.
 f=await fixture(); await db.query('insert into internship_execution_records values($1)',[f.other]); await actor(2); const separate=await request(f); await actor(1); await decide(separate); check((await state(f)).other,'prevista','preserva participação executada de colega');
 // Fluxo em lote existente permanece compatível.
 f=await fixture(1,25); await actor(2);
 const batch=await scalar('select internship_request_cancellation_batch($1,$2,$3,$4,$5,$6)',[id(20),[f.shift],[f.assignment,f.other],'outro','Suspensão fictícia em lote',[{id:f.shift,starts_at:f.start,ends_at:f.end}]]);
 check((await state(f)).assignment,'prevista','lote não altera escala antes da decisão');
 await actor(1); await decide(batch); check(await state(f),{assignment:'cancelada',other:'cancelada',shift:'cancelado'},'homologação de lote mantida');

 // Dispensa da Coordenação não cria execução nem crédito e revoga convite aberto.
 f=await fixture(); await db.query("insert into internship_evaluations values($1,'aguardando',null,null,null)",[f.assignment]);
 await actor(2); await deny(()=>scalar('select internship_dispense_assignment($1)',[f.assignment]));
 await db.exec('reset role; set role anon'); await deny(()=>scalar('select internship_dispense_assignment($1)',[f.assignment]));
 await actor(1); check(await scalar('select internship_dispense_assignment($1)',[f.assignment]),f.assignment,'Coordenação registra dispensa');
 check(await state(f),{assignment:'cancelada',shift:'publicado',other:'prevista'},'dispensa cancela somente a participação escolhida');
 await db.exec('reset role');
 check(await scalar('select status from internship_evaluations where assignment_id=$1',[f.assignment]),'revogada','dispensa revoga convite sem resposta');
 check(await scalar('select count(*)::int from internship_execution_records where assignment_id=$1',[f.assignment]),0,'dispensa não cria avaliação ou registro de execução');
 check(await scalar("select reason from internship_assignments where id=$1",[f.assignment]),'Dispensa administrativa homologada pela Coordenação. Sem horas e sem avaliação.','motivo administrativo auditável');
 check(await scalar("select count(*)::int from audit_logs where entity='internship_assignments' and entity_id=$1",[f.assignment]),1,'dispensa auditada uma vez');
 for(const table of ['internship_execution_records','internship_attendance_points','internship_cadet_reports']) {
  f=await fixture(); await db.query(`insert into ${table} values($1)`,[f.assignment]); await actor(1);
  await deny(()=>scalar('select internship_dispense_assignment($1)',[f.assignment]));
 }
 f=await fixture(); await db.query("insert into internship_evaluations(assignment_id,status) values($1,'respondida')",[f.assignment]); await actor(1);
 await deny(()=>scalar('select internship_dispense_assignment($1)',[f.assignment]));
 f=await fixture(); await db.query("insert into internship_change_requests values($1,$2,null,'pendente')",[id(next++),f.assignment]); await actor(1);
 await deny(()=>scalar('select internship_dispense_assignment($1)',[f.assignment]));
 console.log(JSON.stringify({checks,productionWrites:0,result:'passed'}));
} catch (error) { console.error(JSON.stringify({message:error.message,code:error.code,where:error.where,checks})); process.exitCode=1; } finally { await db.close(); }
