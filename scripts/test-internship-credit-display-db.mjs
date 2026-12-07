/** Verificação isolada da consulta de horas; não acessa produção. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(resolve(process.env.CFO_DISPLAY_TEST_RUNTIME ?? '/private/tmp/cfo-display-test', 'package.json'));
const { PGlite } = require('@electric-sql/pglite');
const db = new PGlite();
try {
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.user',true),'')::uuid$$;
    create table profiles(id uuid, active boolean, role text, student_id uuid);
    create function current_student_id() returns uuid language sql stable as $$select student_id from profiles where id=auth.uid() and active$$;
    create function internship_has_role(roles text[]) returns boolean language sql stable as $$select exists(select 1 from profiles where id=auth.uid() and active and role=any(roles))$$;
    create table courses(id uuid,code text); create table classes(id uuid,course_id uuid,name text);
    create table students(id uuid, student_number int,war_name text,deleted_at timestamptz);
    create table internship_programs(id uuid,class_id uuid,timezone text,status text);
    create table internship_assignments(id uuid,student_id uuid,shift_id uuid,status text);
    create table internship_shifts(id uuid,program_id uuid, activity_type_id uuid,site_id uuid,resource_id uuid,starts_at timestamptz,ends_at timestamptz,planned_minutes int,status text);
    create table internship_execution_records(id uuid, assignment_id uuid,revision_of_id uuid,validation_status text,approved_minutes int);
    create table internship_activity_types(id uuid,name text,code text); create table internship_sites(id uuid,name text);
    create table internship_resources(id uuid,display_name text); create table internship_shift_uniforms(shift_id uuid,uniform_code text);
    create table internship_cfsd_activities(id uuid,program_id uuid);
    create table internship_cfsd_abm_links(id uuid,student_id uuid,activity_id uuid,status text,ends_at timestamptz,credit_minutes int);
    create table internship_cfsd_abm_executions(id uuid,link_id uuid,revision_of_id uuid,approved_minutes int);
    create function internship_cfsd_curricular_minutes(uuid) returns integer language sql stable as $$select planned_minutes from internship_shifts where id=$1$$;
  `);
  await db.exec(await readFile(new URL('../supabase/migrations/20261121234423_internship_credit_display.sql', import.meta.url),'utf8'));
  const id=(n)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
  await db.exec(`
    insert into courses values ('${id(1)}','CFO-2026'); insert into classes values ('${id(2)}','${id(1)}','CFO 2026.1');
    insert into students values ('${id(3)}',14,'ARIADNE',null),('${id(4)}',1,'OUTRO',null);
    insert into profiles values ('${id(10)}',true,'aluno','${id(3)}'),('${id(11)}',true,'aluno','${id(4)}'),('${id(12)}',false,'aluno','${id(3)}');
    insert into internship_programs values ('${id(5)}','${id(2)}','America/Belem','publicado');
    insert into internship_activity_types values ('${id(6)}','Praia','guarda_vida'); insert into internship_sites values ('${id(7)}','Praia'); insert into internship_resources values ('${id(8)}','GV');
    insert into internship_shifts values
      ('${id(20)}','${id(5)}','${id(6)}','${id(7)}','${id(8)}','2026-11-15 13:00Z','2026-11-15 21:00Z',480,'publicado'),
      ('${id(21)}','${id(5)}','${id(6)}','${id(7)}','${id(8)}','2026-11-21 13:00Z','2026-11-21 21:00Z',480,'publicado');
    insert into internship_assignments values ('${id(30)}','${id(3)}','${id(20)}','prevista'),('${id(31)}','${id(3)}','${id(21)}','prevista'),('${id(32)}','${id(4)}','${id(21)}','prevista');
    insert into internship_execution_records values ('${id(40)}','${id(30)}',null,'homologado',480),('${id(41)}','${id(30)}','${id(40)}','homologado',540);
    insert into internship_cfsd_activities values ('${id(50)}','${id(5)}');
    insert into internship_cfsd_abm_links values ('${id(51)}','${id(3)}','${id(50)}','confirmado','2026-10-28Z',720),('${id(52)}','${id(3)}','${id(50)}','confirmado','2026-11-20Z',720);
    insert into internship_cfsd_abm_executions values ('${id(53)}','${id(51)}',null,720);
    select set_config('test.user','${id(10)}',false);
  `);
  const schedule=(await db.query("select validated_minutes from internship_dashboard_schedule('2026-11-21','2026-11-21') where war_name='ARIADNE'")).rows;
  assert.equal(Number(schedule[0].validated_minutes),1260,'praia revisada e Liderança incluídas uma vez');
  const own=(await db.query('select source,planned_minutes,approved_minutes,homologated from internship_my_credit_breakdown() order by source, planned_minutes, homologated')).rows;
  assert.equal(own.length,4); assert.equal(own.filter(x=>x.homologated).length,2);
  assert.equal(own.find(x=>x.source==='plantao'&&x.homologated).approved_minutes,540);
  assert.equal(own.filter(x=>!x.homologated).reduce((n,x)=>n+x.planned_minutes,0),1200);
  await db.exec(`select set_config('test.user','${id(11)}',false)`);
  assert.equal((await db.query('select * from internship_my_credit_breakdown()')).rows.length,1,'cada aluno vê somente as próprias participações');
  await db.exec(`select set_config('test.user','${id(12)}',false)`);
  await assert.rejects(db.query('select * from internship_my_credit_breakdown()'), error=>error.code==='42501');
  console.log('Consulta isolada: totais, revisão, liderança, pendências e isolamento aprovados.');
} finally { await db.close(); }
