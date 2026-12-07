-- Testes transacionais: nenhum dado fictício permanece no banco.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
select set_config('request.jwt.claims', '{}', true);

create function pg_temp.it_id(label text) returns uuid language sql immutable
as $$ select md5('internship-test-' || label)::uuid $$;

create function pg_temp.it_try(p_actor text, p_cmd text) returns text
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.it_id(p_actor))::text, true);
  set local role authenticated;
  execute p_cmd;
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  return 'ok';
exception when others then
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  return sqlstate;
end $$;

create function pg_temp.it_count(p_actor text, p_query text) returns integer
language plpgsql as $$
declare v_count integer;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.it_id(p_actor))::text, true);
  set local role authenticated;
  execute p_query into v_count;
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  return v_count;
end $$;

insert into auth.users(id, email)
select pg_temp.it_id(label), label || '@internship-test.invalid'
from unnest(array['coord','secretaria','instrutor','inativo','aluno1','aluno2']) label;
insert into public.profiles(id,role,full_name,active) values
  (pg_temp.it_id('coord'),'coordenacao','Coordenação de teste',true),
  (pg_temp.it_id('secretaria'),'secretaria','Secretaria de teste',true),
  (pg_temp.it_id('instrutor'),'instrutor','Instrutor de teste',true),
  (pg_temp.it_id('inativo'),'coordenacao','Coordenação inativa',false),
  (pg_temp.it_id('aluno1'),'aluno','Cadete de teste 1',true),
  (pg_temp.it_id('aluno2'),'aluno','Cadete de teste 2',true);
insert into public.courses(id,code,name,year)
values (pg_temp.it_id('course'),'INTERNSHIP-TEST','Curso de teste',2099);
insert into public.classes(id,course_id,name)
values (pg_temp.it_id('class'),pg_temp.it_id('course'),'Turma de teste');
insert into public.students(id,class_id,student_number,war_name,full_name,pelotao) values
  (pg_temp.it_id('student1'),pg_temp.it_id('class'),1,'CADETE A','Cadete de teste A','CFO I'),
  (pg_temp.it_id('student2'),pg_temp.it_id('class'),2,'CADETE B','Cadete de teste B','CFO I');
update public.profiles set student_id = pg_temp.it_id('student1') where id = pg_temp.it_id('aluno1');
update public.profiles set student_id = pg_temp.it_id('student2') where id = pg_temp.it_id('aluno2');

select is(pg_temp.it_try('coord', $q$
  insert into public.internship_programs(id,class_id,course_phase,name,starts_on,ends_on,
    required_minutes,target_minutes,status,created_by,published_by,published_at)
  values (pg_temp.it_id('program'),pg_temp.it_id('class'),'CFO I','Estágio de teste',
    '2026-09-01','2026-12-31',15000,15120,'publicado',pg_temp.it_id('coord'),
    pg_temp.it_id('coord'),now())
$q$), 'ok', 'Coordenação cria programa');
select is(pg_temp.it_try('secretaria', $q$
  insert into public.internship_programs(class_id,course_phase,name,starts_on,ends_on,
    required_minutes,target_minutes)
  values (pg_temp.it_id('class'),'CFO II','Estágio negado','2026-09-01','2026-12-31',15000,15120)
$q$), '42501', 'Secretaria não cria programa');

insert into public.internship_activity_types(id,program_id,code,name,training_axis,default_minutes)
values (pg_temp.it_id('activity'),pg_temp.it_id('program'),'usb','USB','aph',720);
insert into public.internship_sites(id,program_id,site_type,code,name,gbm_number)
values (pg_temp.it_id('site'),pg_temp.it_id('program'),'gbm','gbm1','1º GBM',1);
insert into public.internship_resources(id,site_id,code,display_name,resource_type)
values (pg_temp.it_id('resource'),pg_temp.it_id('site'),'usb1','USB 1','usb');
insert into public.internship_shifts(id,program_id,activity_type_id,site_id,resource_id,
  starts_at,ends_at,capacity,status,planned_supervisor_name,created_by,published_by,published_at)
values (pg_temp.it_id('shift'),pg_temp.it_id('program'),pg_temp.it_id('activity'),
  pg_temp.it_id('site'),pg_temp.it_id('resource'),'2026-09-10 08:00-03',
  '2026-09-10 20:00-03',1,'publicado','Oficial de teste',pg_temp.it_id('coord'),
  pg_temp.it_id('coord'),now());

select is(pg_temp.it_try('coord', $q$
  insert into public.internship_assignments(id,shift_id,student_id,created_by)
  values (pg_temp.it_id('assignment'),pg_temp.it_id('shift'),pg_temp.it_id('student1'),
    pg_temp.it_id('coord'))
$q$), 'ok', 'Coordenação atribui cadete');

create function pg_temp.ev_call(actor text, query text) returns jsonb language plpgsql as $$
declare result jsonb;
begin
 perform set_config('request.jwt.claims',case when actor='anon' then '{}' else json_build_object('sub',pg_temp.it_id(actor))::text end,true);
 if actor='anon' then set local role anon; else set local role authenticated; end if;
 execute query into result;
 reset role;
 perform set_config('request.jwt.claims','{}',true);
 return result;
end$$;
create function pg_temp.ev_try(actor text, query text) returns text language plpgsql as $$
begin
 perform pg_temp.ev_call(actor,query); return 'ok';
exception when others then reset role; perform set_config('request.jwt.claims','{}',true); return sqlstate;
end$$;
create function pg_temp.ratings() returns jsonb language sql as $$
 select '{"pontualidade":"esperado","seguranca":"nao_observado","tecnica":"esperado","equipe":"acima","postura":"esperado","aprendizagem":"esperado"}'::jsonb;
$$;
create function pg_temp.invite() returns jsonb language sql as $$ select current_setting('test.invite')::jsonb $$;
create function pg_temp.submit_sql(r jsonb default pg_temp.ratings(), guidance text default '', incident boolean default false, note text default '', confirmed boolean default true) returns text language sql as $$
 select format('select to_jsonb(public.internship_submit_evaluation(%L,%L,%L,%L::jsonb,%L,%L,%L,%L))',pg_temp.invite()->>'token','Cap. Teste','1º GBM',r,guidance,incident,note,confirmed);
$$;

insert into public.internship_evaluations(id,assignment_id,version,student_id,context,source,status,
 recipient_name,recipient_contact,evaluator_name,ratings,created_by,submitted_at,whatsapp_targets)
values(pg_temp.it_id('fast'),pg_temp.it_id('assignment'),1,pg_temp.it_id('student1'),
 public.internship_evaluation_context(pg_temp.it_id('assignment')),'digital','respondida',
 'Cap. Teste','5596999999999','Cap. Teste',pg_temp.ratings(),pg_temp.it_id('coord'),now(),array['5596988888888']);
create function pg_temp.fast_sql(
 p_identity boolean default true, p_phone text default '5596999999999',
 p_minutes integer default 720, p_reason text default null,
 p_end timestamptz default '2026-09-10 20:00-03', p_assignment uuid default pg_temp.it_id('assignment'),
 p_id uuid default pg_temp.it_id('fast'), p_decision text default 'liberada'
) returns text language sql as $$
 select format('select to_jsonb(public.internship_review_and_homologate(%L,%L,%L,%L,%L,%L,%L,%L,%L,%L,%L,%L,%L,%L))',
 p_id,p_assignment,p_decision,'',p_identity,p_phone,'integral','2026-09-10 08:00-03',p_end,
 p_minutes,'Cap. Teste',null,null,p_reason);
$$;
select ok(not has_function_privilege('anon','public.internship_review_and_homologate(uuid,uuid,text,text,boolean,text,text,timestamptz,timestamptz,integer,text,text,boolean,text)','execute'),'Anônimo não chama a confirmação única');
select ok(not (select prosecdef from pg_proc where oid='public.internship_review_and_homologate(uuid,uuid,text,text,boolean,text,text,timestamptz,timestamptz,integer,text,text,boolean,text)'::regprocedure),'Nova função preserva RLS com SECURITY INVOKER');
select is(pg_temp.ev_try('aluno1',pg_temp.fast_sql()),'42501','Cadete não homologa');
select is(pg_temp.ev_try('secretaria',pg_temp.fast_sql()),'42501','Secretaria não homologa');
select is(pg_temp.ev_try('instrutor',pg_temp.fast_sql()),'42501','Instrutor não homologa');
select is(pg_temp.ev_try('inativo',pg_temp.fast_sql()),'42501','Coordenação inativa não homologa');
select is(pg_temp.ev_try('coord',pg_temp.fast_sql(p_assignment:=pg_temp.it_id('outro'))),'23514','Avaliação deve pertencer à participação');
select is(pg_temp.ev_try('coord',pg_temp.fast_sql(p_decision:='devolvida')),'23514','Devolução não homologa horas');
select is(pg_temp.ev_try('coord',pg_temp.fast_sql(p_identity:=false)),'23514','Conferência de identidade obrigatória');
select is(pg_temp.ev_try('coord',pg_temp.fast_sql(p_phone:=null)),'23514','Remetente do WhatsApp obrigatório');
select is(pg_temp.ev_try('coord',pg_temp.fast_sql(p_minutes:=600)),'23514','Diferença de carga exige justificativa');
select is((select status from public.internship_evaluations where id=pg_temp.it_id('fast')),'respondida','Falha nas horas reverte a liberação');
select ok((select whatsapp_verified_at is null from public.internship_evaluations where id=pg_temp.it_id('fast')),'Falha reverte a conferência do WhatsApp');
select is((select count(*)::integer from public.internship_verified_officer_contacts),0,'Falha reverte o contato confirmado');
select is((select count(*)::integer from public.internship_execution_records),0,'Falha não lança horas');
select is(pg_temp.ev_try('coord',pg_temp.fast_sql(p_end:='2099-01-01 20:00-03',p_reason:='Teste de período futuro')),'23514','Recusa horário ainda não realizado');
update public.internship_evaluations set context=context||'{"site_name":"Local alterado"}'::jsonb where id=pg_temp.it_id('fast');
select is(pg_temp.ev_try('coord',pg_temp.fast_sql()),'23514','Recusa avaliação de contexto diferente do plantão vigente');
update public.internship_evaluations set context=public.internship_evaluation_context(assignment_id) where id=pg_temp.it_id('fast');
select is(pg_temp.it_try('aluno1', $q$insert into public.internship_cadet_reports(assignment_id,student_id,report_type,reported_exit_at,reason,reported_by)
values(pg_temp.it_id('assignment'),pg_temp.it_id('student1'),'saida_antecipada','2026-09-10 18:00-03','Instrução na ABM',pg_temp.it_id('aluno1'))$q$),'ok','Cadete informa saída antecipada');
select is(pg_temp.ev_try('coord',pg_temp.fast_sql()),'23514','Saída antecipada exige justificativa mesmo pelo atalho');
select is((select status from public.internship_evaluations where id=pg_temp.it_id('fast')),'respondida','Saída sem justificativa mantém avaliação pendente');
select is(pg_temp.ev_try('coord',pg_temp.fast_sql(p_reason:='Carga integral autorizada pela Coordenação para instrução')),'ok','Uma confirmação libera e homologa com justificativa');
select is((select status from public.internship_evaluations where id=pg_temp.it_id('fast')),'liberada','Avaliação fica liberada');
select is((select approved_minutes from public.internship_execution_records where assignment_id=pg_temp.it_id('assignment')),720,'Horas entram no extrato');
select ok((select paper_reference like '%digital '||pg_temp.it_id('fast')::text||' · versão 1' from public.internship_execution_records where assignment_id=pg_temp.it_id('assignment')),'Ficha mantém referência automática à versão conferida');
select is((select count(*)::integer from public.internship_verified_officer_contacts),1,'Contato do oficial confirmado');
select ok(exists(select 1 from public.audit_logs where entity='internship_evaluations' and after_data->>'status'='liberada' and actor_id=pg_temp.it_id('coord')),'Liberação mantém auditoria');
select is(pg_temp.ev_try('coord',pg_temp.fast_sql(p_reason:='Tentativa repetida')),'23514','Repetição não duplica a homologação');
select is((select count(*)::integer from public.internship_execution_records),1,'Há uma única ficha homologada');
insert into public.internship_evaluations(id,assignment_id,version,student_id,context,source,status,
 recipient_name,recipient_contact,evaluator_name,ratings,created_by,submitted_at)
select pg_temp.it_id('fast2'),assignment_id,2,student_id,context,source,'respondida',recipient_name,
 recipient_contact,evaluator_name,ratings,created_by,submitted_at from public.internship_evaluations where id=pg_temp.it_id('fast');
select is(pg_temp.ev_try('coord',pg_temp.fast_sql(p_id:=pg_temp.it_id('fast2'),p_reason:='Tentativa de alterar horas')),'23514','Nova avaliação não corrige automaticamente horas já homologadas');
select is((select status from public.internship_evaluations where id=pg_temp.it_id('fast2')),'respondida','Bloqueio preserva nova avaliação para conferência separada');
select * from finish();
rollback;
