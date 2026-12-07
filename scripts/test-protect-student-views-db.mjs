import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
const require=createRequire(resolve(process.env.CFO_DISPLAY_TEST_RUNTIME??'/private/tmp/cfo-display-test','package.json'));
const {PGlite}=require('@electric-sql/pglite');
const db=new PGlite();
try {
 await db.exec(`create role anon; create role authenticated; create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table profiles(id uuid, role text, active boolean, student_id uuid);
 create table students(id uuid, class_id uuid, war_name text);
 create table health_restrictions(student_id uuid, validation_status text);
 create view v_student_card_instructor as select id,class_id,war_name from students;
 create view v_student_class_basic as select id,class_id,war_name from students;
 create view v_health_indicator_secretaria as select student_id,validation_status from health_restrictions;
 grant usage on schema public,auth to anon,authenticated;
 grant all on v_student_card_instructor,v_student_class_basic,v_health_indicator_secretaria to anon,authenticated;
 insert into students values ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000000','A'),('00000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000000','B');
 insert into health_restrictions values ('00000000-0000-0000-0000-000000000001','validado');
 insert into profiles values
 ('00000000-0000-0000-0000-000000000011','aluno',true,'00000000-0000-0000-0000-000000000001'),
 ('00000000-0000-0000-0000-000000000012','instrutor',true,null),
 ('00000000-0000-0000-0000-000000000013','secretaria',true,null),
 ('00000000-0000-0000-0000-000000000014','coordenacao',true,null),
 ('00000000-0000-0000-0000-000000000015','coordenacao',false,null);`);
 await db.exec(await readFile(new URL('../supabase/migrations/20261122000648_protect_student_views.sql',import.meta.url),'utf8'));
 await db.exec('set role anon');
 for(const v of ['v_student_card_instructor','v_student_class_basic','v_health_indicator_secretaria']) await assert.rejects(db.query(`select * from ${v}`),e=>e.code==='42501');
 await db.exec('reset role; set role authenticated');
 for(const [id,basic,card,health] of [['11',1,0,0],['12',2,2,0],['13',2,2,1],['14',2,2,1],['15',0,0,0]]) {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[`00000000-0000-0000-0000-0000000000${id}`]);
  for(const [view,n] of [['v_student_class_basic',basic],['v_student_card_instructor',card],['v_health_indicator_secretaria',health]]) assert.equal((await db.query(`select * from ${view}`)).rows.length,n,`${id} ${view}`);
 }
 assert.equal((await db.query("select has_table_privilege('authenticated','public.v_health_indicator_secretaria','delete') as allowed")).rows[0].allowed,false);
 await db.exec(`reset role;
   create function public.current_role() returns text language sql stable security definer as $$select role from profiles where id=auth.uid()$$;
   create function public.current_student_id() returns uuid language sql stable security definer as $$select student_id from profiles where id=auth.uid()$$;
   create function public.is_admin() returns boolean language sql stable security definer as $$select coalesce(public.current_role() in ('coordenacao','secretaria'),false)$$;
   alter table students enable row level security;
   grant select on students to authenticated;
   create policy "students: instructor read (via view preferida)" on students for select using (public.current_role()='instrutor');
   create policy "students: admin read all" on students for select using (public.is_admin());
   create policy "students: self read" on students for select using (id=public.current_student_id());`);
 await db.exec(await readFile(new URL('../supabase/migrations/20261122001424_restrict_instructor_student_table.sql',import.meta.url),'utf8'));
 await db.exec('set role authenticated');
 for(const [id,expected] of [['11',1],['12',0],['13',2],['14',2]]) {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[`00000000-0000-0000-0000-0000000000${id}`]);
  assert.equal((await db.query('select * from students')).rows.length,expected,`cadastro direto ${id}`);
 }
 await db.exec(`reset role; create table student_contacts(student_id uuid,email_personal text);
   alter table student_contacts enable row level security; grant select on student_contacts to authenticated;
   create policy "contacts: instructor read" on student_contacts for select using (public.current_role()='instrutor');
   create policy "contacts: admin read" on student_contacts for select using (public.is_admin());
   create policy "contacts: self read" on student_contacts for select using (student_id=public.current_student_id());
   insert into student_contacts values ('00000000-0000-0000-0000-000000000001','a'),('00000000-0000-0000-0000-000000000002','b');`);
 await db.exec(await readFile(new URL('../supabase/migrations/20261122003602_restrict_instructor_private_contacts.sql',import.meta.url),'utf8'));
 await db.exec('set role authenticated');
 for(const [id,expected] of [['11',1],['12',0],['13',2],['14',2]]) {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[`00000000-0000-0000-0000-0000000000${id}`]);
  assert.equal((await db.query('select * from student_contacts')).rows.length,expected,`contatos privados ${id}`);
 }
 console.log('Visões: bloqueio anônimo, perfis, turma, conta inativa e proibição de escrita aprovados.');
} finally {await db.close()}
