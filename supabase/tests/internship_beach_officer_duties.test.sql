begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
select set_config('request.jwt.claims','{}',true);
create function pg_temp.wid(label text) returns uuid language sql immutable as $$select md5('beach-officer-test-'||label)::uuid$$;
insert into auth.users(id,email) values
 (pg_temp.wid('coord'),'bo-coord@test.invalid'),(pg_temp.wid('aluno'),'bo-aluno@test.invalid'),
 (pg_temp.wid('instrutor'),'bo-instrutor@test.invalid'),(pg_temp.wid('admin'),'bo-admin@test.invalid');
insert into public.profiles(id,role,full_name,active) values
 (pg_temp.wid('coord'),'coordenacao','Coordenação teste',true),
 (pg_temp.wid('aluno'),'aluno','Cadete praia',true),
 (pg_temp.wid('instrutor'),'instrutor','Instrutor praia',true),
 (pg_temp.wid('admin'),'aluno','Cadete delegado',true);

create function pg_temp.as_user(actor text, cmd text) returns text language plpgsql as $$begin
 perform set_config('request.jwt.claims',json_build_object('sub',pg_temp.wid(actor),'role','authenticated')::text,true);
 set local role authenticated;
 execute cmd;
 reset role;perform set_config('request.jwt.claims','{}',true);return 'ok';
 exception when others then reset role;perform set_config('request.jwt.claims','{}',true);return sqlstate;end$$;
create function pg_temp.visible(actor text) returns integer language plpgsql as $$declare n integer;begin
 perform set_config('request.jwt.claims',json_build_object('sub',pg_temp.wid(actor),'role','authenticated')::text,true);
 set local role authenticated;
 select count(*) into n from public.internship_beach_officer_duties;
 reset role;perform set_config('request.jwt.claims','{}',true);return n;end$$;

create temp table shift_hash as select md5(coalesce(string_agg(to_jsonb(s)::text,'' order by id),'')) h from public.internship_shifts s;
create temp table plan_hash as select md5(coalesce(string_agg(to_jsonb(p)::text,'' order by id),'')) h from public.internship_operation_plans p;
grant select on shift_hash, plan_hash to authenticated;

select is(pg_temp.as_user('coord',$q$insert into public.internship_beach_officer_duties(duty_date,officer_name,phone) values('2026-12-19','  CAP PRAIA ','5596991234567')$q$),'ok','Coordenação cadastra o oficial do dia');
select ok((select officer_name='CAP PRAIA' and updated_by=pg_temp.wid('coord') from public.internship_beach_officer_duties where duty_date='2026-12-19'),'Nome aparado e autoria registrada');
select is(pg_temp.as_user('coord',$q$insert into public.internship_beach_officer_duties(duty_date,officer_name,phone) values('2026-12-19','MAJ OUTRO','5596990000000')$q$),'23505','Somente um oficial por dia');
select is(pg_temp.as_user('coord',$q$insert into public.internship_beach_officer_duties(duty_date,officer_name,phone) values('2026-12-19','MAJ OUTRO','5596990000000') on conflict (duty_date) do update set officer_name=excluded.officer_name, phone=excluded.phone$q$),'ok','Coordenação substitui o oficial da data');
select is((select officer_name from public.internship_beach_officer_duties where duty_date='2026-12-19'),'MAJ OUTRO','Substituição vigente');
select is(pg_temp.as_user('coord',$q$insert into public.internship_beach_officer_duties(duty_date,officer_name,phone) values('2026-12-20','CAP PRAIA','96991234567')$q$),'23514','Telefone exige o formato 55 + DDD');
select is(pg_temp.as_user('coord',$q$insert into public.internship_beach_officer_duties(duty_date,officer_name,phone) values('2026-12-20','  ','5596991234567')$q$),'23514','Nome obrigatório');

select is(pg_temp.as_user('aluno',$q$insert into public.internship_beach_officer_duties(duty_date,officer_name,phone) values('2026-12-20','CAP PRAIA','5596991234567')$q$),'42501','Aluno não cadastra');
select is(pg_temp.as_user('aluno',$q$update public.internship_beach_officer_duties set officer_name='TROCA'$q$),'ok','Atualização de aluno não alcança linhas');
select is((select officer_name from public.internship_beach_officer_duties where duty_date='2026-12-19'),'MAJ OUTRO','Aluno não altera o oficial');
select is(pg_temp.as_user('aluno',$q$delete from public.internship_beach_officer_duties$q$),'ok','Exclusão de aluno não alcança linhas');
select is((select count(*)::int from public.internship_beach_officer_duties),1,'Aluno não remove o oficial');
select is(pg_temp.visible('aluno'),1,'Aluno consulta a escala do oficial de praia');
select is(pg_temp.visible('coord'),1,'Coordenação consulta');
select is(pg_temp.visible('instrutor'),0,'Instrutor não consulta contatos da escala');
select is(pg_temp.as_user('instrutor',$q$insert into public.internship_beach_officer_duties(duty_date,officer_name,phone) values('2026-12-20','CAP PRAIA','5596991234567')$q$),'42501','Instrutor não cadastra');
select is(pg_temp.as_user('admin',$q$insert into public.internship_beach_officer_duties(duty_date,officer_name,phone) values('2026-12-20','CAP PRAIA','5596991234567')$q$),'42501','Cadete comum não cadastra');
select is(pg_temp.as_user('coord',$q$select 1 from public.internship_beach_officer_duties limit 1$q$),'ok','Leitura autenticada');
select throws_ok($q$insert into public.internship_beach_officer_duties(duty_date,officer_name,phone) values('2026-12-21','CAP PRAIA','5596991234567')$q$,'42501',null,'Sem usuário autenticado não grava');

select is(pg_temp.as_user('coord',$q$delete from public.internship_beach_officer_duties where duty_date='2026-12-19'$q$),'ok','Coordenação remove a data');
select is((select count(*)::int from public.audit_logs where entity='internship_beach_officer_duties' and action in ('insert','update','delete')),3,'Inclusão, substituição e remoção auditadas');
select ok((select h from shift_hash)=(select md5(coalesce(string_agg(to_jsonb(s)::text,'' order by id),'')) from public.internship_shifts s),'Turnos publicados intactos');
select ok((select h from plan_hash)=(select md5(coalesce(string_agg(to_jsonb(p)::text,'' order by id),'')) from public.internship_operation_plans p),'Planos de praia intactos');

select * from finish();
rollback;
