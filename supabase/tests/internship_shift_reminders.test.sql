begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
select set_config('request.jwt.claims','{}',true);
create function pg_temp.wid(label text) returns uuid language sql immutable as $$select md5('shift-reminder-test-'||label)::uuid$$;
insert into auth.users(id,email) values
 (pg_temp.wid('coord'),'sr-coord@test.invalid'),(pg_temp.wid('aluno'),'sr-aluno@test.invalid'),
 (pg_temp.wid('outro'),'sr-outro@test.invalid');
insert into public.profiles(id,role,full_name,active) values
 (pg_temp.wid('coord'),'coordenacao','Coordenação teste',true),
 (pg_temp.wid('aluno'),'aluno','Cadete lembrete',true),
 (pg_temp.wid('outro'),'aluno','Outro cadete',true);
insert into public.courses(id,code,name,year) values(pg_temp.wid('course'),'SR-TEST','Curso lembrete',2099);
insert into public.classes(id,course_id,name) values(pg_temp.wid('class'),pg_temp.wid('course'),'Turma lembrete');
insert into public.students(id,class_id,student_number,war_name,full_name,pelotao)
select pg_temp.wid('student'||n),pg_temp.wid('class'),n,'LEMBRETE '||n,'Cadete lembrete '||n,'CFO I' from generate_series(1,2)n;
update public.profiles set student_id=pg_temp.wid('student1') where id=pg_temp.wid('aluno');
update public.profiles set student_id=pg_temp.wid('student2') where id=pg_temp.wid('outro');
insert into public.internship_programs(id,class_id,course_phase,name,starts_on,ends_on,required_minutes,target_minutes,status,published_by,published_at)
values(pg_temp.wid('program'),pg_temp.wid('class'),'CFO I','Programa lembrete','2026-10-01','2026-12-31',15000,15120,'publicado',pg_temp.wid('coord'),now());
insert into public.internship_activity_types(id,program_id,code,name,training_axis,default_minutes,requires_operation_plan)
values(pg_temp.wid('usb'),pg_temp.wid('program'),'usb','USB','aph',720,false);
insert into public.internship_sites(id,program_id,site_type,code,name,gbm_number) values(pg_temp.wid('gbm'),pg_temp.wid('program'),'gbm','gbm1','GBM lembrete',1);
insert into public.internship_resources(id,site_id,code,display_name,resource_type,capacity_per_shift) values(pg_temp.wid('res'),pg_temp.wid('gbm'),'usb','USB','usb',2);

create function pg_temp.as_user(actor text, cmd text) returns text language plpgsql as $$begin
 perform set_config('request.jwt.claims',json_build_object('sub',pg_temp.wid(actor),'role','authenticated')::text,true);
 set local role authenticated;
 execute cmd;
 reset role;perform set_config('request.jwt.claims','{}',true);return 'ok';
 exception when others then reset role;perform set_config('request.jwt.claims','{}',true);return sqlstate;end$$;

-- Preferência: somente o próprio cadete ativo.
select is(pg_temp.as_user('aluno',$q$insert into public.internship_shift_reminder_preferences(profile_id,lead_minutes) values(auth.uid(),90)$q$),'ok','Cadete grava a própria antecedência');
select is(pg_temp.as_user('aluno',$q$insert into public.internship_shift_reminder_preferences(profile_id,lead_minutes) values(md5('shift-reminder-test-outro')::uuid,90)$q$),'42501','Cadete não grava preferência de outro');
select is(pg_temp.as_user('coord',$q$insert into public.internship_shift_reminder_preferences(profile_id,lead_minutes) values(auth.uid(),90)$q$),'42501','Coordenação não usa a preferência de cadete');
select is(pg_temp.as_user('outro',$q$insert into public.internship_shift_reminder_preferences(profile_id,lead_minutes) values(auth.uid(),4)$q$),'23514','Antecedência mínima de 5 minutos');
select is(pg_temp.as_user('outro',$q$insert into public.internship_shift_reminder_preferences(profile_id,lead_minutes) values(auth.uid(),10081)$q$),'23514','Antecedência máxima de 7 dias');
select is(pg_temp.as_user('outro',$q$do $d$ begin if (select count(*) from public.internship_shift_reminder_preferences)<>0 then raise exception 'vazamento' using errcode='P0001'; end if; end $d$$q$),'ok','Cadete não lê a preferência de outro');
select is(pg_temp.as_user('aluno',$q$update public.internship_shift_reminder_preferences set lead_minutes=1590$q$),'ok','Cadete altera a própria antecedência');
select is((select lead_minutes from public.internship_shift_reminder_preferences where profile_id=pg_temp.wid('aluno')),1590,'Valor de 1 dia, 2 horas e 30 minutos gravado');
update public.internship_shift_reminder_preferences set lead_minutes=90 where profile_id=pg_temp.wid('aluno');

-- Plantão publicado com início em 2026-12-20 10:00 (Belém).
insert into public.internship_shifts(id,program_id,activity_type_id,site_id,resource_id,starts_at,ends_at,capacity,status,created_by)
values(pg_temp.wid('shift'),pg_temp.wid('program'),pg_temp.wid('usb'),pg_temp.wid('gbm'),pg_temp.wid('res'),'2026-12-20 10:00-03','2026-12-20 22:00-03',2,'rascunho',pg_temp.wid('coord'));
insert into public.internship_assignments(id,shift_id,student_id,created_by)
values(pg_temp.wid('a1'),pg_temp.wid('shift'),pg_temp.wid('student1'),pg_temp.wid('coord')),
      (pg_temp.wid('a2'),pg_temp.wid('shift'),pg_temp.wid('student2'),pg_temp.wid('coord'));
update public.internship_shifts set status='publicado',published_by=pg_temp.wid('coord'),published_at=now() where id=pg_temp.wid('shift');

select is((select count(*)::int from public.internship_due_shift_reminders('2026-12-20 08:30-03')),1,'Devido exatamente 1h30 antes, só para quem escolheu');
select is((select assignment_id from public.internship_due_shift_reminders('2026-12-20 08:30-03')),pg_temp.wid('a1'),'Lembrete do próprio plantão do cadete');
select is((select count(*)::int from public.internship_due_shift_reminders('2026-12-20 08:44-03')),1,'Tolera atraso do agendador dentro da janela');
select is((select count(*)::int from public.internship_due_shift_reminders('2026-12-20 08:29-03')),0,'Ainda não devido um minuto antes');
select is((select count(*)::int from public.internship_due_shift_reminders('2026-12-20 08:46-03')),0,'Fora da janela não envia atrasado');
select is((select count(*)::int from public.internship_due_shift_reminders('2026-12-20 10:00-03',600)),0,'Plantão iniciado não recebe lembrete');
update public.profiles set active=false where id=pg_temp.wid('aluno');
select is((select count(*)::int from public.internship_due_shift_reminders('2026-12-20 08:30-03')),0,'Conta inativa não recebe');
update public.profiles set active=true where id=pg_temp.wid('aluno');

-- Somente o serviço do aplicativo consulta e reserva.
select is(pg_temp.as_user('aluno',$q$select * from public.internship_due_shift_reminders()$q$),'42501','Cadete não consulta lembretes devidos');
select is(pg_temp.as_user('aluno',$q$select * from public.internship_reserve_shift_reminder(md5('shift-reminder-test-a1')::uuid,auth.uid(),90,'web_push',repeat('a',64))$q$),'42501','Cadete não reserva entrega');
select is(pg_temp.as_user('aluno',$q$select internship_private.request_shift_reminders()$q$),'42501','Cadete não aciona o agendador');

select is((select count(*)::int from public.internship_reserve_shift_reminder(pg_temp.wid('a1'),pg_temp.wid('aluno'),90,'web_push',repeat('a',64))),1,'Primeira reserva concedida');
select is((select count(*)::int from public.internship_reserve_shift_reminder(pg_temp.wid('a1'),pg_temp.wid('aluno'),90,'web_push',repeat('a',64))),0,'Reserva repetida não duplica');
update public.internship_shift_reminder_deliveries set status='failed' where assignment_id=pg_temp.wid('a1');
select is((select count(*)::int from public.internship_reserve_shift_reminder(pg_temp.wid('a1'),pg_temp.wid('aluno'),90,'web_push',repeat('a',64))),1,'Falha anterior pode ser retentada');
update public.internship_shift_reminder_deliveries set status='sent' where assignment_id=pg_temp.wid('a1');
select is((select count(*)::int from public.internship_reserve_shift_reminder(pg_temp.wid('a1'),pg_temp.wid('aluno'),90,'web_push',repeat('a',64))),0,'Entrega concluída nunca se repete');

select is(pg_temp.as_user('coord',$q$select public.internship_cancel_assignment(md5('shift-reminder-test-a1')::uuid,'Cancelamento fictício do teste de lembrete')$q$),'ok','Coordenação cancela a participação fictícia');
select is((select count(*)::int from public.internship_due_shift_reminders('2026-12-20 08:30-03')),0,'Participação cancelada não recebe');

select is((select count(*)::int from cron.job where jobname='internship-shift-reminders' and schedule='*/5 * * * *'),1,'Agendador a cada 5 minutos');
select lives_ok($q$select internship_private.request_shift_reminders()$q$,'Sem segredos no Vault, o agendador não faz nada');

select vault.create_secret('http://127.0.0.1:9/api/jobs/shift-reminders','shift_reminders_url');
select vault.create_secret('segredo-de-teste','cron_secret');
select lives_ok($q$select internship_private.request_shift_reminders()$q$,'Com os segredos, o agendador chama o aplicativo');
select ok((select count(*)=1 from net.http_request_queue where url='http://127.0.0.1:9/api/jobs/shift-reminders' and method='GET' and headers->>'Authorization'='Bearer segredo-de-teste'),'Chamada enfileirada com o segredo no cabeçalho');

select * from finish();
rollback;
