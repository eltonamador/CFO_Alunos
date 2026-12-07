import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const require = createRequire('/private/tmp/cfo-invite-validation/package.json');
const { PGlite } = require('@electric-sql/pglite');
const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated;
  create schema auth; create table auth.users(id uuid primary key);
  create table public.students(id uuid primary key);
  create table public.internship_shifts(id uuid primary key,status text,starts_at timestamptz,ends_at timestamptz);
  create table public.internship_assignments(id uuid primary key,shift_id uuid,student_id uuid,status text,assignment_source text,replaces_assignment_id uuid);
  create function public.internship_is_coordinator() returns boolean language sql as 'select true';
  create function public.internship_audit_change() returns trigger language plpgsql as 'begin return new; end';
  create function public.internship_cfsd_t5_history_rest_allowed(uuid,uuid,uuid) returns boolean language sql as 'select false';
  create function public.internship_check_assignment(p_assignment_id uuid,p_student_id uuid,p_shift_id uuid,p_source text)
  returns void language plpgsql as $body$
  declare v_shift public.internship_shifts;
  begin
    select * into v_shift from public.internship_shifts where id=p_shift_id;
    if exists (select 1 from public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id
      where a.student_id=p_student_id and a.id<>p_assignment_id and a.status='prevista' and sh.status='publicado'
      and sh.starts_at < v_shift.ends_at + interval '24 hours'
      and sh.ends_at > v_shift.starts_at - interval '24 hours'
      and not public.internship_cfsd_t5_history_rest_allowed(p_student_id,p_shift_id,a.id)
    ) then raise exception 'descanso'; end if;
  end $body$;
  insert into auth.users values ('00000000-0000-0000-0000-000000000001');
  insert into students values ('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003');
  insert into internship_shifts values
  ('10000000-0000-0000-0000-000000000001','publicado','2026-12-02 18:00-03','2026-12-03 06:00-03'),
  ('10000000-0000-0000-0000-000000000002','publicado','2026-12-03 18:00-03','2026-12-04 06:00-03'),
  ('10000000-0000-0000-0000-000000000003','publicado','2026-12-03 19:00-03','2026-12-04 07:00-03');
  insert into internship_assignments values
  ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003','substituida','normal',null),
  ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002','prevista','normal',null);
`);
await db.exec(await readFile('supabase/migrations/20261202175858_internship_rest_exception_scoped.sql','utf8'));
const check = "select public.internship_check_assignment('20000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','substituicao')";
await assert.rejects(db.exec(check), /descanso/);
await db.exec(`insert into internship_specific_rest_exceptions(student_id,outgoing_assignment_id,earlier_shift_id,later_assignment_id,earlier_starts_at,earlier_ends_at,later_starts_at,later_ends_at,reason,authorized_by)
values ('00000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002','2026-12-02 18:00-03','2026-12-03 06:00-03','2026-12-03 18:00-03','2026-12-04 06:00-03','Autorização expressa para este par de turnos.','00000000-0000-0000-0000-000000000001')`);
await db.exec(check);
await db.exec(`insert into internship_assignments values ('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','prevista','substituicao','20000000-0000-0000-0000-000000000001')`);
await db.exec("select public.internship_check_assignment('20000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','normal')");
const f=async (student,shift,other)=> (await db.query('select public.internship_specific_rest_allowed($1,$2,$3) as ok',[student,shift,other])).rows[0].ok;
assert.equal(await f('00000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002'),false);
assert.equal(await f('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000002'),false);
assert.equal(await f('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000003'),false);
await assert.rejects(db.exec("update internship_specific_rest_exceptions set reason='Outra justificativa suficientemente longa para teste'"), /imutável/);
await db.exec("update internship_shifts set starts_at=starts_at+interval '1 minute' where id='10000000-0000-0000-0000-000000000002'");
await assert.rejects(db.exec(check), /descanso/);
await db.close();
console.log('Exceção de descanso: guarda geral, par autorizado, ambos os sentidos, identidade, horários e imutabilidade verificados.');
