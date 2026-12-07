begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
select set_config('request.jwt.claims', '{}', true);

create function pg_temp.cancel_id(label text) returns uuid language sql immutable
as $$ select md5('schedule-cancellation-' || label)::uuid $$;
create function pg_temp.cancel_time(offset_from_base interval) returns timestamptz language sql stable
as $$ select (((now() at time zone 'America/Belem')::date + 14)::timestamp
  + offset_from_base) at time zone 'America/Belem' $$;
create function pg_temp.cancel_as(actor text, statement text) returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.cancel_id(actor))::text, true);
  set local role authenticated;
  execute statement;
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  return 'ok';
exception when others then
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  return sqlstate || ': ' || sqlerrm;
end $$;

insert into auth.users(id, email) values
  (pg_temp.cancel_id('coord'), 'cancel-service-coord@test.invalid'),
  (pg_temp.cancel_id('admin'), 'cancel-service-admin@test.invalid'),
  (pg_temp.cancel_id('cadet'), 'cancel-service-cadet@test.invalid'),
  (pg_temp.cancel_id('secretary'), 'cancel-service-secretary@test.invalid');
insert into public.profiles(id, role, full_name, active) values
  (pg_temp.cancel_id('coord'), 'coordenacao', 'Coordenação teste cancelamento', true),
  (pg_temp.cancel_id('admin'), 'aluno', 'Administração teste cancelamento', true),
  (pg_temp.cancel_id('cadet'), 'aluno', 'Cadete teste cancelamento', true),
  (pg_temp.cancel_id('secretary'), 'secretaria', 'Secretaria teste cancelamento', true);
insert into public.courses(id, code, name, year)
values (pg_temp.cancel_id('course'), 'CANCEL-SERVICE', 'Teste cancelamento entre serviços', 2026);
insert into public.classes(id, course_id, name)
values (pg_temp.cancel_id('class'), pg_temp.cancel_id('course'), 'Teste cancelamento entre serviços');
insert into public.students(id, class_id, student_number, war_name, full_name, pelotao)
select pg_temp.cancel_id('student' || n), pg_temp.cancel_id('class'), n,
  'PERMUTA ' || n, 'Cadete teste cancelamento ' || n, 'CFO I'
from generate_series(1, 40) n;
update public.profiles set student_id = pg_temp.cancel_id('student2') where id = pg_temp.cancel_id('admin');
update public.profiles set student_id = pg_temp.cancel_id('student40') where id = pg_temp.cancel_id('cadet');
insert into public.internship_administrators(student_id, reason, created_by)
values (pg_temp.cancel_id('student2'), 'Delegação para testar cancelamentos', pg_temp.cancel_id('coord'));
insert into public.internship_programs(
  id, class_id, course_phase, name, starts_on, ends_on, required_minutes, target_minutes,
  status, published_by, published_at
) values (
  pg_temp.cancel_id('program'), pg_temp.cancel_id('class'), 'CFO I', 'Teste cancelamento entre serviços',
  (now() at time zone 'America/Belem')::date - 30, (now() at time zone 'America/Belem')::date + 90,
  15000, 15120, 'publicado', pg_temp.cancel_id('coord'), now()
);
insert into public.internship_activity_types(
  id, program_id, code, name, training_axis, default_minutes, requires_operation_plan
) values
  (pg_temp.cancel_id('gbm'), pg_temp.cancel_id('program'), 'usb', 'USB', 'aph', 720, false),
  (pg_temp.cancel_id('gv'), pg_temp.cancel_id('program'), 'guarda_vida', 'Guarda-vida', 'integrado', 480, true),
  (pg_temp.cancel_id('event'), pg_temp.cancel_id('program'), 'evento', 'Evento', 'integrado', 480, false);
insert into public.internship_sites(id, program_id, site_type, code, name, gbm_number) values
  (pg_temp.cancel_id('site-gbm'), pg_temp.cancel_id('program'), 'gbm', 'gbm1', 'GBM teste', 1),
  (pg_temp.cancel_id('site-gv'), pg_temp.cancel_id('program'), 'praia', 'praia_teste', 'Praia teste', null),
  (pg_temp.cancel_id('site-event'), pg_temp.cancel_id('program'), 'evento', 'evento_teste', 'Evento teste', null);

-- Cada vaga mantém sua configuração. Somente as participações são cancelamentodas.
create function pg_temp.cancel_service(
  label text, cadet integer, kind text, starts interval, duration interval
) returns uuid language plpgsql as $$
declare
  plan_id uuid;
begin
  if kind = 'gv' then
    plan_id := pg_temp.cancel_id(label || '-plan');
    insert into public.internship_operation_plans(
      id, program_id, code, title, status, starts_at, ends_at, document_reference,
      officer_name, authorized_by, authorized_at
    ) values (
      plan_id, pg_temp.cancel_id('program'), label, 'Plano guarda-vida teste', 'autorizado',
      pg_temp.cancel_time(starts), pg_temp.cancel_time(starts + duration), 'ORDEM TESTE',
      'Oficial teste', pg_temp.cancel_id('coord'), now()
    );
  end if;
  insert into public.internship_resources(id, site_id, code, display_name, resource_type)
  values (pg_temp.cancel_id(label || '-resource'), pg_temp.cancel_id('site-' || case when kind = 'ar' then 'gbm' else kind end),
    label, label, case kind when 'gv' then 'posto_guarda_vida' when 'gbm' then 'usb' when 'ar' then 'ar' else 'equipe_operacional' end);
  insert into public.internship_shifts(
    id, program_id, activity_type_id, site_id, resource_id, operation_plan_id,
    starts_at, ends_at, status, capacity, planned_supervisor_name, created_by
  ) values (
    pg_temp.cancel_id(label || '-shift'), pg_temp.cancel_id('program'), pg_temp.cancel_id(kind),
    pg_temp.cancel_id('site-' || case when kind = 'ar' then 'gbm' else kind end), pg_temp.cancel_id(label || '-resource'), plan_id,
    pg_temp.cancel_time(starts), pg_temp.cancel_time(starts + duration),
    'rascunho', 1, 'Oficial teste', pg_temp.cancel_id('coord')
  );
  insert into public.internship_assignments(id, shift_id, student_id, assignment_source, created_by)
  values (pg_temp.cancel_id(label), pg_temp.cancel_id(label || '-shift'),
    pg_temp.cancel_id('student' || cadet), 'manual', pg_temp.cancel_id('coord'));
  update public.internship_shifts set status = 'publicado',
    published_by = pg_temp.cancel_id('coord'), published_at = now()
  where id = pg_temp.cancel_id(label || '-shift');
  return pg_temp.cancel_id(label);
end $$;

create function pg_temp.cancel_one(label text, actor text default 'admin', reason text default 'Cancelamento motivado de teste')
returns text language sql as $$
  select pg_temp.cancel_as(actor, format('select public.internship_cancel_assignment(%L,%L)',
    pg_temp.cancel_id(label), reason))
$$;
create function pg_temp.cancel_snapshot(labels text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('id', sh.id, 'starts_at', sh.starts_at, 'ends_at', sh.ends_at) order by sh.id)
  from public.internship_shifts sh where sh.id in (
    select pg_temp.cancel_id(label || '-shift') from unnest(labels) label)
$$;
create function pg_temp.cancel_batch_sql(labels text[], snapshot jsonb default null, assignment_ids uuid[] default null)
returns text language sql as $$
  select format('select public.internship_cancel_batch(%L,%L::uuid[],%L::uuid[],%L,%L::jsonb)',
    pg_temp.cancel_id('program'),
    array(select pg_temp.cancel_id(label || '-shift') from unnest(labels) label),
    coalesce(assignment_ids, array(select pg_temp.cancel_id(label) from unnest(labels) label)),
    'Cancelamento motivado de teste', coalesce(snapshot, pg_temp.cancel_snapshot(labels)))
$$;
create function pg_temp.cancel_batch(labels text[], actor text default 'admin', snapshot jsonb default null, assignment_ids uuid[] default null)
returns text language sql as $$
  select pg_temp.cancel_as(actor, pg_temp.cancel_batch_sql(labels,snapshot,assignment_ids))
$$;
create function pg_temp.cancel_evaluation(label text, evaluation_status text) returns uuid language plpgsql as $$
declare evaluation_id uuid;
begin
  insert into public.internship_evaluations(assignment_id,version,student_id,context,source,status,
    recipient_name,recipient_contact,created_by)
  select a.id,1,a.student_id,'{}','digital',evaluation_status,'Oficial teste','Contato teste',pg_temp.cancel_id('coord')
  from public.internship_assignments a where a.id=pg_temp.cancel_id(label)
  returning id into evaluation_id;
  return evaluation_id;
end $$;

select ok(not has_function_privilege('anon', 'public.internship_cancel_batch(uuid,uuid[],uuid[],text,jsonb)', 'EXECUTE'),
  'Anônimo não pode cancelar lote');
select ok(not has_function_privilege('anon', 'public.internship_cancel_assignment(uuid,text)', 'EXECUTE'),
  'Anônimo não pode cancelar individualmente');
select ok(not has_function_privilege('authenticated', 'public.internship_assert_cancellable_shift(uuid,boolean)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.internship_lock_cancellation_scope()', 'EXECUTE'),
  'Helpers internos não são RPCs expostas');

select pg_temp.cancel_service('individual-gbm', 1, 'gbm', interval '6 hours', interval '12 hours');
select pg_temp.cancel_service('individual-gv', 2, 'gv', interval '10 hours', interval '8 hours');
select pg_temp.cancel_evaluation('individual-gv','aguardando');
select alike(pg_temp.cancel_one('individual-gbm','cadet'), '42501:%', 'Cadete comum não cancela participação');
select alike(pg_temp.cancel_one('individual-gbm','secretary'), '42501:%', 'Secretaria não cancela participação');
select alike(pg_temp.cancel_batch(array['individual-gbm'],'cadet'), '42501:%', 'Cadete comum não cancela lote');
select alike(pg_temp.cancel_batch(array['individual-gbm'],'secretary'), '42501:%', 'Secretaria não cancela lote');
select alike(pg_temp.cancel_one('individual-gbm','admin','  '), '23514:%', 'Cancelamento individual exige motivo');
select alike(pg_temp.cancel_one('individual-gbm','admin',repeat('x',1001)), '23514:%', 'Motivo individual tem limite');
select alike(pg_temp.cancel_one('inexistente'), '23514:%', 'Participação inexistente não pode ser cancelada');
select is(pg_temp.cancel_one('individual-gbm'), 'ok', 'Ian delegado cancela GBM individualmente');
select is(pg_temp.cancel_one('individual-gv'), 'ok', 'Ian delegado cancela guarda-vida individualmente');
select is((select count(*)::integer from public.internship_shifts
  where id in (pg_temp.cancel_id('individual-gbm-shift'),pg_temp.cancel_id('individual-gv-shift')) and status='cancelado'),
  2, 'Última participação cancelada encerra cada turno');
select is((select status from public.internship_evaluations where assignment_id=pg_temp.cancel_id('individual-gv')),
  'revogada','Convite pendente é revogado no cancelamento');
select ok(exists(select 1 from public.audit_logs where entity='internship_assignments'
  and entity_id=pg_temp.cancel_id('individual-gbm') and actor_id=pg_temp.cancel_id('admin')
  and actor_role='aluno' and reason='Cancelamento motivado de teste' and after_data->>'status'='cancelada'),
  'Auditoria identifica Ian com papel global aluno, motivo e histórico');
select alike(pg_temp.cancel_one('individual-gbm'), '23514:%', 'Cancelamento não se aplica duas vezes');

-- Um único lote aceita GBM USB, GBM AR e praia, sem apagar o passado.
insert into public.internship_activity_types(id,program_id,code,name,training_axis,default_minutes)
values(pg_temp.cancel_id('ar'),pg_temp.cancel_id('program'),'ar','AR','salvamento',1440);
select pg_temp.cancel_service('batch-gbm',3,'gbm',interval '3 days 6 hours',interval '12 hours');
select pg_temp.cancel_service('batch-ar',4,'ar',interval '3 days 6 hours',interval '24 hours');
select pg_temp.cancel_service('batch-gv',5,'gv',interval '3 days 10 hours',interval '8 hours');
select pg_temp.cancel_evaluation('batch-gv','aguardando');
create temporary table cancellation_original as
select sh.id, to_jsonb(sh)-'status'-'change_reason' as snapshot
from public.internship_shifts sh where sh.id in
  (pg_temp.cancel_id('batch-gbm-shift'),pg_temp.cancel_id('batch-ar-shift'),pg_temp.cancel_id('batch-gv-shift'));
select set_config('request.jwt.claims',json_build_object('sub',pg_temp.cancel_id('admin'))::text,true);
set local role authenticated;
select is(public.internship_cancel_batch(pg_temp.cancel_id('program'),
  array[pg_temp.cancel_id('batch-gbm-shift'),pg_temp.cancel_id('batch-ar-shift'),pg_temp.cancel_id('batch-gv-shift')],
  array[pg_temp.cancel_id('batch-gbm'),pg_temp.cancel_id('batch-ar'),pg_temp.cancel_id('batch-gv')],
  'Cancelamento dos três serviços conferidos',pg_temp.cancel_snapshot(array['batch-gbm','batch-ar','batch-gv'])),
  3,'Lote de Ian retorna três turnos cancelados');
reset role;
select set_config('request.jwt.claims','{}',true);
select is((select count(*)::integer from public.internship_assignments where id in
  (pg_temp.cancel_id('batch-gbm'),pg_temp.cancel_id('batch-ar'),pg_temp.cancel_id('batch-gv')) and status='cancelada'),
  3,'Lote conserva as três participações canceladas no histórico');
select ok(not exists(select 1 from cancellation_original original join public.internship_shifts sh using(id)
  where original.snapshot <> to_jsonb(sh)-'status'-'change_reason'),
  'Cancelamento preserva horários, modalidades, plano, local e publicação originais');
select is((select count(*)::integer from public.internship_evaluations where assignment_id=pg_temp.cancel_id('batch-gv')
  and status='revogada'),1,'Lote revoga convite aguardando');
select is((select count(*)::integer from public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id
  where sh.program_id=pg_temp.cancel_id('program') and a.status='prevista' and sh.status='publicado'),
  0,'Participações canceladas deixam de reservar carga curricular');
select is((select count(*)::integer from public.internship_execution_records r join public.internship_assignments a on a.id=r.assignment_id
  join public.internship_shifts sh on sh.id=a.shift_id where sh.program_id=pg_temp.cancel_id('program')),
  0,'Cancelamento não cria execução ou crédito homologado');

select pg_temp.cancel_service('validation-gbm',6,'gbm',interval '6 days 6 hours',interval '12 hours');
select pg_temp.cancel_service('validation-gv',7,'gv',interval '6 days 10 hours',interval '8 hours');
select alike(pg_temp.cancel_batch(array['validation-gbm','validation-gv'], 'admin', null,
  array[pg_temp.cancel_id('validation-gbm')]), '40001:%', 'Lote rejeita prévia com cadete omitido');
select alike(pg_temp.cancel_batch(array['validation-gbm'], 'admin', null,
  array[pg_temp.cancel_id('validation-gbm'),pg_temp.cancel_id('validation-gv')]), '40001:%', 'Lote rejeita participação de outro turno');
select alike(pg_temp.cancel_batch(array['validation-gbm','validation-gbm']), '23514:%', 'Lote rejeita turnos duplicados');
select alike(pg_temp.cancel_batch(array['validation-gbm'], 'admin', null,
  array[pg_temp.cancel_id('validation-gbm'),pg_temp.cancel_id('validation-gbm')]), '23514:%', 'Lote rejeita participações duplicadas');
select alike(pg_temp.cancel_batch(array['validation-gbm'], 'admin',
  jsonb_build_array(jsonb_build_object('id',pg_temp.cancel_id('validation-gbm-shift'),
    'starts_at',pg_temp.cancel_time(interval '6 days 7 hours'),'ends_at',pg_temp.cancel_time(interval '6 days 18 hours')))),
  '40001:%', 'Lote detecta horário alterado desde a prévia');
select alike(pg_temp.cancel_batch(array['validation-gbm'],'admin','[]'), '23514:%', 'Lote exige um horário conferido por turno');
select alike(pg_temp.cancel_batch(array['validation-gbm'],'admin','{}'), '23514:%', 'Snapshot deve ser array JSON');
select alike(pg_temp.cancel_batch(array['validation-gbm'],'admin','[{"id":"inválido"}]'), '23514:%', 'Snapshot malformado não altera a escala');
select alike(pg_temp.cancel_as('admin',replace(pg_temp.cancel_batch_sql(array['validation-gbm']),
  pg_temp.cancel_id('program')::text,pg_temp.cancel_id('other-program')::text)), '23514:%', 'Programa inexistente é recusado');
select alike(pg_temp.cancel_as('admin',replace(pg_temp.cancel_batch_sql(array['validation-gbm']),
  'Cancelamento motivado de teste','')), '23514:%', 'Lote exige motivo');
select alike(pg_temp.cancel_as('admin',replace(pg_temp.cancel_batch_sql(array['validation-gbm']),
  'Cancelamento motivado de teste',repeat('x',1001))), '23514:%', 'Lote limita motivo a mil caracteres');
select is((select count(*)::integer from public.internship_assignments where id in
  (pg_temp.cancel_id('validation-gbm'),pg_temp.cancel_id('validation-gv')) and status='prevista'),
  2,'Chamadas inválidas mantêm as duas participações');

-- O delegado não pode contornar pela escrita direta ou cancelar serviço iniciado.
select pg_temp.cancel_service('past',8,'gbm',interval '-15 days 6 hours',interval '12 hours');
select alike(pg_temp.cancel_one('past'), '23514:%', 'Ian não cancela serviço iniciado pela RPC individual');
select alike(pg_temp.cancel_batch(array['past']), '23514:%', 'Lote não cancela serviço iniciado');
select alike(pg_temp.cancel_as('admin',format('update public.internship_assignments set status=''cancelada'',reason=%L where id=%L',
  'Tentativa direta em serviço iniciado',pg_temp.cancel_id('past'))), '23514:%', 'Guarda impede cancelamento direto iniciado pelo delegado');
select alike(pg_temp.cancel_as('admin',format('update public.internship_shifts set status=''cancelado'',change_reason=%L where id=%L',
  'Tentativa direta sem cancelar participação',pg_temp.cancel_id('validation-gbm-shift'))), '23514:%',
  'Delegado não deixa participação ativa em turno cancelado por escrita direta');
select is(pg_temp.cancel_one('past','coord'),'ok','Coordenação preserva correção individual de passado sem evidências');
select pg_temp.cancel_service('event',9,'event',interval '9 days 6 hours',interval '8 hours');
select alike(pg_temp.cancel_one('event'), '23514:%', 'Delegado não amplia cancelamento para evento');
select alike(pg_temp.cancel_batch(array['event'],'coord'), '23514:%', 'Novo lote também limita Coordenação a GBM e praia');

select pg_temp.cancel_service('point',10,'gbm',interval '12 days 6 hours',interval '12 hours');
insert into public.internship_attendance_points(assignment_id,student_id,point_type,recorded_by,latitude,longitude,accuracy_m,location_status)
values(pg_temp.cancel_id('point'),pg_temp.cancel_id('student10'),'entrada',pg_temp.cancel_id('coord'),0,0,5,'sem_configuracao');
select alike(pg_temp.cancel_one('point'), '23514:%ponto%', 'Ponto preserva a participação');
select alike(pg_temp.cancel_batch(array['validation-gbm','point']), '23514:%ponto%', 'Uma evidência bloqueia todo lote misto');
select is((select status from public.internship_assignments where id=pg_temp.cancel_id('validation-gbm')),
  'prevista','Erro no lote não cancela a primeira participação saudável');
select alike(pg_temp.cancel_as('admin',format('update public.internship_assignments set status=''cancelada'',reason=%L where id=%L',
  'Tentativa direta com ponto',pg_temp.cancel_id('point'))),'23514:%ponto%','Escrita direta do delegado também preserva ponto');

select pg_temp.cancel_service('report',40,'gv',interval '12 days 10 hours',interval '8 hours');
select is(pg_temp.cancel_as('cadet',format('insert into public.internship_cadet_reports(assignment_id,student_id,report_type,reason,reported_by) values(%L,%L,%L,%L,%L)',
  pg_temp.cancel_id('report'),pg_temp.cancel_id('student40'),'outra_ocorrencia','Relato preservado de teste',pg_temp.cancel_id('cadet'))),
  'ok','Cadete registra relato da sua participação');
select alike(pg_temp.cancel_one('report'), '23514:%relato%', 'Relato impede cancelamento individual');
select alike(pg_temp.cancel_batch(array['report']), '23514:%relato%', 'Relato impede cancelamento em lote');

select pg_temp.cancel_service('execution',11,'gbm',interval '15 days 6 hours',interval '12 hours');
insert into public.internship_execution_records(assignment_id,validation_status,attendance_status,entered_by)
values(pg_temp.cancel_id('execution'),'pendente','integral',pg_temp.cancel_id('coord'));
select alike(pg_temp.cancel_one('execution','coord'), '23514:%execução%', 'Até execução pendente impede cancelamento da Coordenação');
select alike(pg_temp.cancel_batch(array['execution']), '23514:%execução%', 'Execução impede lote delegado');

select pg_temp.cancel_service('answered',12,'gv',interval '15 days 10 hours',interval '8 hours');
select pg_temp.cancel_service('released',13,'gbm',interval '15 days 6 hours',interval '12 hours');
select pg_temp.cancel_service('returned',14,'gbm',interval '15 days 6 hours',interval '12 hours');
select pg_temp.cancel_evaluation('answered','respondida');
select pg_temp.cancel_evaluation('released','liberada');
select pg_temp.cancel_evaluation('returned','devolvida');
select alike(pg_temp.cancel_one('answered'), '23514:%avaliação respondida%', 'Avaliação respondida impede cancelamento');
select alike(pg_temp.cancel_batch(array['released']), '23514:%avaliação respondida%', 'Avaliação liberada impede lote');
select alike(pg_temp.cancel_batch(array['returned']), '23514:%avaliação respondida%', 'Avaliação devolvida impede lote');

select pg_temp.cancel_service('pending-main',15,'gbm',interval '18 days 6 hours',interval '12 hours');
select pg_temp.cancel_service('pending-other',16,'gv',interval '18 days 10 hours',interval '8 hours');
select is(pg_temp.cancel_as('admin',format('select public.internship_request_pair_swap(%L,%L,%L)',
  pg_temp.cancel_id('pending-main'),pg_temp.cancel_id('pending-other'),'Permuta pendente para teste de cancelamento')),
  'ok','Cria permuta pendente entre GBM e praia');
select alike(pg_temp.cancel_one('pending-main'), '23514:%pendente%', 'Proposta pendente bloqueia o primeiro serviço');
select alike(pg_temp.cancel_one('pending-other'), '23514:%pendente%', 'Proposta pendente também bloqueia o segundo serviço da permuta');
select alike(pg_temp.cancel_batch(array['pending-other']), '23514:%pendente%', 'Lote não contorna segundo vínculo da permuta');
select is((select status from public.internship_change_requests where assignment_id=pg_temp.cancel_id('pending-main')),
  'pendente','Cancelamento não decide a proposta no lugar da Coordenação');

select pg_temp.cancel_service('handover-out',17,'gbm',interval '21 days 6 hours',interval '6 hours');
select pg_temp.cancel_service('handover-in',18,'gbm',interval '21 days 12 hours',interval '6 hours');
insert into public.internship_handovers(outgoing_assignment_id,outgoing_shift_id,incoming_assignment_id,incoming_shift_id,
  original_starts_at,original_ends_at,handover_at,reason,created_by)
values(pg_temp.cancel_id('handover-out'),pg_temp.cancel_id('handover-out-shift'),
  pg_temp.cancel_id('handover-in'),pg_temp.cancel_id('handover-in-shift'),
  pg_temp.cancel_time(interval '21 days 6 hours'),pg_temp.cancel_time(interval '21 days 18 hours'),
  pg_temp.cancel_time(interval '21 days 12 hours'),'Passagem preservada de teste',pg_temp.cancel_id('coord'));
select alike(pg_temp.cancel_one('handover-out'), '23514:%passagem%', 'Passagem preserva o período de saída');
select alike(pg_temp.cancel_batch(array['handover-in']), '23514:%passagem%', 'Passagem preserva o período de entrada');

-- Uma falha posterior às atualizações deve reverter participações, convites e turno.
select pg_temp.cancel_service('atomic-gbm',19,'gbm',interval '24 days 6 hours',interval '12 hours');
select pg_temp.cancel_service('atomic-gv',20,'gv',interval '24 days 10 hours',interval '8 hours');
select pg_temp.cancel_evaluation('atomic-gv','aguardando');
create function pg_temp.reject_test_cancellation() returns trigger language plpgsql as $$
begin
  if new.id=pg_temp.cancel_id('atomic-gv-shift') and new.status='cancelado' then
    raise exception 'Falha controlada na gravação final.' using errcode='23514';
  end if;
  return new;
end $$;
create trigger test_cancellation_failure before update on public.internship_shifts
  for each row execute function pg_temp.reject_test_cancellation();
select alike(pg_temp.cancel_batch(array['atomic-gbm','atomic-gv']), '23514:%Falha controlada%', 'Falha ao finalizar o turno reverte o lote');
select is((select count(*)::integer from public.internship_assignments where id in
  (pg_temp.cancel_id('atomic-gbm'),pg_temp.cancel_id('atomic-gv')) and status='prevista'),2,
  'Rollback restaura as duas participações');
select is((select count(*)::integer from public.internship_shifts where id in
  (pg_temp.cancel_id('atomic-gbm-shift'),pg_temp.cancel_id('atomic-gv-shift')) and status='publicado'),2,
  'Rollback restaura os dois turnos publicados');
select is((select status from public.internship_evaluations where assignment_id=pg_temp.cancel_id('atomic-gv')),
  'aguardando','Rollback restaura convite revogado dentro da transação');
drop trigger test_cancellation_failure on public.internship_shifts;
select is(pg_temp.cancel_batch(array['atomic-gbm','atomic-gv']), 'ok', 'Mesmo lote pode ser confirmado após resolver a falha');

-- Revogar a delegação retira imediatamente as duas rotas de cancelamento.
update public.internship_administrators set active=false where student_id=pg_temp.cancel_id('student2');
select alike(pg_temp.cancel_one('validation-gbm'), '42501:%', 'Delegação revogada impede cancelamento individual');
select alike(pg_temp.cancel_batch(array['validation-gbm']), '42501:%', 'Delegação revogada impede lote');
update public.internship_administrators set active=true where student_id=pg_temp.cancel_id('student2');
update public.profiles set active=false where id=pg_temp.cancel_id('admin');
select alike(pg_temp.cancel_one('validation-gbm'), '42501:%', 'Conta inativa não cancela');
update public.profiles set active=true where id=pg_temp.cancel_id('admin');
select is(pg_temp.cancel_batch(array['validation-gbm','validation-gv'],'coord'), 'ok', 'Coordenação mantém cancelamento futuro em lote');



-- A publicação normal pode refazer uma escala de cinco praias cancelada.
insert into public.internship_sites(id,program_id,site_type,code,name)
select pg_temp.cancel_id('recreate-site-'||n),pg_temp.cancel_id('program'),'praia','praia_'||n,'Praia de teste '||n
from generate_series(1,5) n;
insert into public.internship_resources(id,site_id,code,display_name,resource_type,regular_team_size)
select pg_temp.cancel_id('recreate-resource-'||n),pg_temp.cancel_id('recreate-site-'||n),'posto','Posto teste '||n,'posto_guarda_vida',3
from generate_series(1,5) n;
create function pg_temp.cancel_beach_date() returns date language sql stable as $$
  select d + ((6 - extract(isodow from d)::integer + 7) % 7)
  from (select (pg_temp.cancel_time(interval '30 days') at time zone 'America/Belem')::date as d) day
$$;
create function pg_temp.recreate_beach() returns text language sql as $$
  select pg_temp.cancel_as('admin',format('select public.internship_schedule_lifeguard_day(%L,%L::date,%L::uuid[],%L,%L)',
    pg_temp.cancel_id('program'),pg_temp.cancel_beach_date(),
    array(select pg_temp.cancel_id('student'||n) from generate_series(21,25) n),
    'Ordem de operações de teste','Oficial teste'))
$$;
select is(pg_temp.recreate_beach(),'ok','Ian publica cinco postos de praia antes de cancelar');
create temporary table recreate_beach_preview as
select format('select public.internship_cancel_batch(%L,%L::uuid[],%L::uuid[],%L,%L::jsonb)',
  pg_temp.cancel_id('program'),array_agg(sh.id order by sh.id),array_agg(a.id order by a.id),
  'Cancelamento das cinco praias para refazer a escala',
  jsonb_agg(jsonb_build_object('id',sh.id,'starts_at',sh.starts_at,'ends_at',sh.ends_at) order by sh.id)) as statement
from public.internship_shifts sh join public.internship_assignments a on a.shift_id=sh.id and a.status='prevista'
join public.internship_operation_plans plan on plan.id=sh.operation_plan_id
where plan.program_id=pg_temp.cancel_id('program')
  and plan.code='guarda_vida_'||to_char(pg_temp.cancel_beach_date(),'YYYYMMDD');
select is(pg_temp.cancel_as('admin',(select statement from recreate_beach_preview)),'ok',
  'Ian cancela os cinco postos conferidos em um lote');
select is(pg_temp.recreate_beach(),'ok','Publicador recria praias depois do cancelamento sem alterar o plano histórico');
select is((select count(*)::integer from public.internship_shifts sh join public.internship_sites site on site.id=sh.site_id
  where site.code in ('praia_1','praia_2','praia_3','praia_4','praia_5') and sh.program_id=pg_temp.cancel_id('program')
    and sh.status='cancelado'),5,'Cinco turnos cancelados permanecem no histórico após recriar');
select is((select count(*)::integer from public.internship_shifts sh join public.internship_sites site on site.id=sh.site_id
  where site.code in ('praia_1','praia_2','praia_3','praia_4','praia_5') and sh.program_id=pg_temp.cancel_id('program')
    and sh.status='publicado'),5,'Nova publicação cria somente os cinco postos vigentes');

-- Cenário de reinício com datas dinâmicas: gatilhos novos não impedem a operação
-- global já existente da Coordenação e não ampliam essa permissão para Ian.
insert into public.classes(id,course_id,name)
values(pg_temp.cancel_id('restart-class'),pg_temp.cancel_id('course'),'Turma teste de reinício');
insert into public.students(id,class_id,student_number,war_name,full_name,pelotao)
values(pg_temp.cancel_id('restart-student'),pg_temp.cancel_id('restart-class'),1,'REINÍCIO','Cadete teste de reinício','CFO I');
insert into public.internship_programs(id,class_id,course_phase,name,starts_on,ends_on,required_minutes,target_minutes,
  status,published_by,published_at)
values(pg_temp.cancel_id('restart-program'),pg_temp.cancel_id('restart-class'),'CFO I','Programa teste de reinício',
  (now() at time zone 'America/Belem')::date,(now() at time zone 'America/Belem')::date+60,
  15000,15120,'publicado',pg_temp.cancel_id('coord'),now());
insert into public.internship_activity_types(id,program_id,code,name,training_axis,default_minutes)
values(pg_temp.cancel_id('restart-activity'),pg_temp.cancel_id('restart-program'),'usb','USB','aph',720);
insert into public.internship_sites(id,program_id,site_type,code,name,gbm_number)
values(pg_temp.cancel_id('restart-site'),pg_temp.cancel_id('restart-program'),'gbm','gbm1','GBM reinício',1);
insert into public.internship_resources(id,site_id,code,display_name,resource_type)
values(pg_temp.cancel_id('restart-resource'),pg_temp.cancel_id('restart-site'),'USB','USB','usb');
insert into public.internship_shifts(id,program_id,activity_type_id,site_id,resource_id,starts_at,ends_at,
  capacity,status,planned_supervisor_name,published_by,published_at)
values(pg_temp.cancel_id('restart-shift'),pg_temp.cancel_id('restart-program'),pg_temp.cancel_id('restart-activity'),
  pg_temp.cancel_id('restart-site'),pg_temp.cancel_id('restart-resource'),pg_temp.cancel_time(interval '0'),
  pg_temp.cancel_time(interval '12 hours'),1,'publicado','Oficial teste',pg_temp.cancel_id('coord'),now());
insert into public.internship_assignments(id,shift_id,student_id,assignment_source)
values(pg_temp.cancel_id('restart-assignment'),pg_temp.cancel_id('restart-shift'),pg_temp.cancel_id('restart-student'),'manual');
select pg_temp.cancel_evaluation('restart-assignment','aguardando');
select alike(pg_temp.cancel_as('admin',format('select public.internship_schedule_restart_preview(%L)',pg_temp.cancel_id('restart-program'))),
  '42501:%','Ian continua sem acesso ao reinício global');
select set_config('request.jwt.claims',json_build_object('sub',pg_temp.cancel_id('coord'))::text,true);
create temporary table restart_preview as select public.internship_schedule_restart_preview(pg_temp.cancel_id('restart-program')) as snapshot;
select set_config('request.jwt.claims','{}',true);
select is(pg_temp.cancel_as('coord',format('select public.internship_schedule_restart(%L,%L,%L)',
  pg_temp.cancel_id('restart-program'),(select snapshot->>'snapshot' from restart_preview),'Reinício administrativo de teste')),
  'ok','Coordenação mantém reinício global com gatilhos de cancelamento novos');
select is((select status from public.internship_assignments where id=pg_temp.cancel_id('restart-assignment')),
  'cancelada','Reinício preserva participação cancelada');
select is((select status from public.internship_evaluations where assignment_id=pg_temp.cancel_id('restart-assignment')),
  'revogada','Reinício conserva revogação de convite');
select ok(exists(select 1 from public.internship_schedule_restarts where program_id=pg_temp.cancel_id('restart-program')
  and actor_id=pg_temp.cancel_id('coord') and cancelled_shifts=1 and cancelled_assignments=1 and revoked_invites=1),
  'Auditoria do reinício continua registrando autor e totais');

select * from finish();
rollback;
