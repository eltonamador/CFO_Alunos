begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
select set_config('request.jwt.claims', '{}', true);

select ok(not has_function_privilege('anon',
  'public.internship_request_pair_swap(uuid,uuid,text)', 'EXECUTE'),
  'Usuário anônimo não pode solicitar permuta');
select ok(not has_function_privilege('anon',
  'public.internship_homologate_pair_swap(uuid,uuid,text)', 'EXECUTE'),
  'Usuário anônimo não pode homologar permuta');

create function pg_temp.cross_id(label text) returns uuid language sql immutable
as $$ select md5('cross-service-swap-' || label)::uuid $$;
create function pg_temp.cross_time(offset_from_base interval) returns timestamptz language sql stable
as $$ select (((now() at time zone 'America/Belem')::date + 14)::timestamp
  + offset_from_base) at time zone 'America/Belem' $$;
create function pg_temp.cross_as(actor text, statement text) returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.cross_id(actor))::text, true);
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
  (pg_temp.cross_id('coord'), 'cross-swap-coord@test.invalid'),
  (pg_temp.cross_id('admin'), 'cross-swap-admin@test.invalid'),
  (pg_temp.cross_id('cadet'), 'cross-swap-cadet@test.invalid');
insert into public.profiles(id, role, full_name, active) values
  (pg_temp.cross_id('coord'), 'coordenacao', 'Coordenação teste permuta', true),
  (pg_temp.cross_id('admin'), 'aluno', 'Administração teste permuta', true),
  (pg_temp.cross_id('cadet'), 'aluno', 'Cadete teste permuta', true);
insert into public.courses(id, code, name, year)
values (pg_temp.cross_id('course'), 'CROSS-SWAP', 'Teste permuta entre serviços', 2026);
insert into public.classes(id, course_id, name)
values (pg_temp.cross_id('class'), pg_temp.cross_id('course'), 'Teste permuta entre serviços');
insert into public.students(id, class_id, student_number, war_name, full_name, pelotao)
select pg_temp.cross_id('student' || n), pg_temp.cross_id('class'), n,
  'PERMUTA ' || n, 'Cadete teste permuta ' || n, 'CFO I'
from generate_series(1, 14) n;
update public.profiles set student_id = pg_temp.cross_id('student2') where id = pg_temp.cross_id('admin');
update public.profiles set student_id = pg_temp.cross_id('student14') where id = pg_temp.cross_id('cadet');
insert into public.internship_administrators(student_id, reason, created_by)
values (pg_temp.cross_id('student2'), 'Delegação para testar permutas', pg_temp.cross_id('coord'));
insert into public.internship_programs(
  id, class_id, course_phase, name, starts_on, ends_on, required_minutes, target_minutes,
  status, published_by, published_at
) values (
  pg_temp.cross_id('program'), pg_temp.cross_id('class'), 'CFO I', 'Teste permuta entre serviços',
  (now() at time zone 'America/Belem')::date, (now() at time zone 'America/Belem')::date + 60,
  15000, 15120, 'publicado', pg_temp.cross_id('coord'), now()
);
insert into public.internship_activity_types(
  id, program_id, code, name, training_axis, default_minutes, requires_operation_plan
) values
  (pg_temp.cross_id('gbm'), pg_temp.cross_id('program'), 'usb', 'USB', 'aph', 720, false),
  (pg_temp.cross_id('gv'), pg_temp.cross_id('program'), 'guarda_vida', 'Guarda-vida', 'integrado', 480, true),
  (pg_temp.cross_id('event'), pg_temp.cross_id('program'), 'evento', 'Evento', 'integrado', 480, false);
insert into public.internship_sites(id, program_id, site_type, code, name, gbm_number) values
  (pg_temp.cross_id('site-gbm'), pg_temp.cross_id('program'), 'gbm', 'gbm1', 'GBM teste', 1),
  (pg_temp.cross_id('site-gv'), pg_temp.cross_id('program'), 'praia', 'praia_teste', 'Praia teste', null),
  (pg_temp.cross_id('site-event'), pg_temp.cross_id('program'), 'evento', 'evento_teste', 'Evento teste', null);

-- Cada vaga mantém sua configuração. Somente as participações são permutadas.
create function pg_temp.cross_service(
  label text, cadet integer, kind text, starts interval, duration interval
) returns uuid language plpgsql as $$
declare
  plan_id uuid;
begin
  if kind = 'gv' then
    plan_id := pg_temp.cross_id(label || '-plan');
    insert into public.internship_operation_plans(
      id, program_id, code, title, status, starts_at, ends_at, document_reference,
      officer_name, authorized_by, authorized_at
    ) values (
      plan_id, pg_temp.cross_id('program'), label, 'Plano guarda-vida teste', 'autorizado',
      pg_temp.cross_time(starts), pg_temp.cross_time(starts + duration), 'ORDEM TESTE',
      'Oficial teste', pg_temp.cross_id('coord'), now()
    );
  end if;
  insert into public.internship_resources(id, site_id, code, display_name, resource_type)
  values (pg_temp.cross_id(label || '-resource'), pg_temp.cross_id('site-' || kind),
    label, label, case kind when 'gv' then 'posto_guarda_vida' when 'gbm' then 'usb' else 'equipe_operacional' end);
  insert into public.internship_shifts(
    id, program_id, activity_type_id, site_id, resource_id, operation_plan_id,
    starts_at, ends_at, status, capacity, planned_supervisor_name, created_by
  ) values (
    pg_temp.cross_id(label || '-shift'), pg_temp.cross_id('program'), pg_temp.cross_id(kind),
    pg_temp.cross_id('site-' || kind), pg_temp.cross_id(label || '-resource'), plan_id,
    pg_temp.cross_time(starts), pg_temp.cross_time(starts + duration),
    'rascunho', 1, 'Oficial teste', pg_temp.cross_id('coord')
  );
  insert into public.internship_assignments(id, shift_id, student_id, assignment_source, created_by)
  values (pg_temp.cross_id(label), pg_temp.cross_id(label || '-shift'),
    pg_temp.cross_id('student' || cadet), 'manual', pg_temp.cross_id('coord'));
  update public.internship_shifts set status = 'publicado',
    published_by = pg_temp.cross_id('coord'), published_at = now()
  where id = pg_temp.cross_id(label || '-shift');
  return pg_temp.cross_id(label);
end $$;
create function pg_temp.cross_request(first_label text, second_label text, actor text default 'admin')
returns text language sql as $$
  select pg_temp.cross_as(actor, format('select public.internship_request_pair_swap(%L,%L,%L)',
    pg_temp.cross_id(first_label), pg_temp.cross_id(second_label), 'Permuta consensual entre serviços'))
$$;
create function pg_temp.cross_decide(first_label text, actor text default 'coord')
returns text language sql as $$
  select pg_temp.cross_as(actor, format('select public.internship_decide_change(%L,true,%L)',
    (select id from public.internship_change_requests where assignment_id = pg_temp.cross_id(first_label)),
    'Descanso, carga e distribuição conferidos pela Coordenação'))
$$;

select pg_temp.cross_service('gbm-main', 1, 'gbm', interval '18 hours', interval '12 hours');
select pg_temp.cross_service('gv-main', 2, 'gv', interval '10 hours', interval '8 hours');
create temporary table cross_original_shifts as
select id, to_jsonb(sh) as snapshot from public.internship_shifts sh
where program_id = pg_temp.cross_id('program');
select alike(pg_temp.cross_request('gbm-main', 'gv-main', 'cadet'), '42501:%',
  'Cadete comum não solicita permuta GBM e guarda-vida');
select is(pg_temp.cross_request('gbm-main', 'gv-main'), 'ok',
  'Administração delegada propõe GBM noturno de 12h com guarda-vida diurno de 8h');
select is((select count(*)::integer from public.internship_assignments
  where id in (pg_temp.cross_id('gbm-main'), pg_temp.cross_id('gv-main')) and status = 'prevista'),
  2, 'Solicitar permuta não altera escala publicada');
select alike(pg_temp.cross_decide('gbm-main', 'admin'), '42501:%',
  'Administração delegada não homologa a permuta entre serviços');
select alike(pg_temp.cross_as('admin', format('select public.internship_homologate_pair_swap(%L,%L,%L)',
  pg_temp.cross_id('gbm-main'), pg_temp.cross_id('gv-main'), 'Tentativa de homologação direta')), '42501:%',
  'RPC direta também reserva a homologação à Coordenação');

-- A primeira inserção leva o cadete 2 ao GBM; a indisponibilidade do cadete 1
-- impede a segunda inserção no GV e deve desfazer também a primeira.
insert into public.internship_student_blackouts(
  program_id, student_id, starts_on, ends_on, blocked_weekdays, reason
) values (
  pg_temp.cross_id('program'), pg_temp.cross_id('student1'),
  (pg_temp.cross_time(interval '0') at time zone 'America/Belem')::date,
  (pg_temp.cross_time(interval '0') at time zone 'America/Belem')::date,
  array[0,1,2,3,4,5,6], 'Indisponibilidade após proposta para testar atomicidade'
);
select alike(pg_temp.cross_decide('gbm-main'), '23514:%restrição operacional%',
  'Indisponibilidade na segunda vaga bloqueia a homologação');
select is((select count(*)::integer from public.internship_assignments
  where shift_id in (pg_temp.cross_id('gbm-main-shift'), pg_temp.cross_id('gv-main-shift'))),
  2, 'Falha na segunda inserção não deixa nenhuma participação nova');
select is((select count(*)::integer from public.internship_assignments
  where id in (pg_temp.cross_id('gbm-main'), pg_temp.cross_id('gv-main')) and status = 'prevista'),
  2, 'Falha na segunda inserção restaura as duas participações originais');
select is((select status from public.internship_change_requests
  where assignment_id = pg_temp.cross_id('gbm-main')), 'pendente',
  'Falha atômica mantém solicitação pendente');
delete from public.internship_student_blackouts where program_id = pg_temp.cross_id('program');

select is(pg_temp.cross_decide('gbm-main'), 'ok', 'Coordenação homologa GBM e guarda-vida juntos');
select is((select student_id from public.internship_assignments
  where shift_id = pg_temp.cross_id('gbm-main-shift') and status = 'prevista'),
  pg_temp.cross_id('student2'), 'Cadete do GV assume a vaga GBM');
select is((select student_id from public.internship_assignments
  where shift_id = pg_temp.cross_id('gv-main-shift') and status = 'prevista'),
  pg_temp.cross_id('student1'), 'Cadete do GBM assume a vaga GV');
select is((select planned_minutes from public.internship_shifts sh
  join public.internship_assignments a on a.shift_id = sh.id
  where a.student_id = pg_temp.cross_id('student1') and a.status = 'prevista'),
  480, 'Carga reservada acompanha a nova vaga GV de 8h');
select is((select planned_minutes from public.internship_shifts sh
  join public.internship_assignments a on a.shift_id = sh.id
  where a.student_id = pg_temp.cross_id('student2') and a.status = 'prevista'),
  720, 'Carga reservada acompanha a nova vaga GBM de 12h');
select ok(not exists (select 1 from cross_original_shifts original
  join public.internship_shifts sh using (id) where original.snapshot <> to_jsonb(sh)),
  'Horários, duração, atividade, recurso, plano e demais campos das vagas são preservados');
select is((select count(*)::integer from public.internship_assignments
  where id in (pg_temp.cross_id('gbm-main'), pg_temp.cross_id('gv-main')) and status = 'substituida'),
  2, 'Permuta preserva participações anteriores no histórico');
select is((select count(*)::integer from public.internship_assignments
  where replaces_assignment_id in (pg_temp.cross_id('gbm-main'), pg_temp.cross_id('gv-main'))
    and assignment_source = 'substituicao' and status = 'prevista'),
  2, 'Cada nova participação referencia a vaga substituída');
select is((select status from public.internship_change_requests
  where assignment_id = pg_temp.cross_id('gbm-main')), 'homologada', 'Decisão fica registrada');
select is((select count(*)::integer from public.internship_execution_records r
  join public.internship_assignments a on a.id = r.assignment_id
  join public.internship_shifts sh on sh.id = a.shift_id
  where sh.program_id = pg_temp.cross_id('program')), 0,
  'Permuta de reservas não gera ficha de execução ou crédito homologado');
select alike(pg_temp.cross_decide('gbm-main'), '23514:%',
  'Solicitação homologada não pode ser aplicada uma segunda vez');

select pg_temp.cross_service('gv-short', 3, 'gv', interval '3 days 14 hours', interval '4 hours');
select pg_temp.cross_service('gbm-long', 4, 'gbm', interval '3 days 6 hours', interval '24 hours');
select is(pg_temp.cross_request('gv-short', 'gbm-long'), 'ok',
  'Seleção inversa aceita guarda-vida com horário adaptado de 4h e GBM de 24h');
select is(pg_temp.cross_decide('gv-short'), 'ok', 'Homologa permuta iniciada pela vaga guarda-vida');
select is((select planned_minutes from public.internship_shifts sh
  join public.internship_assignments a on a.shift_id = sh.id
  where a.student_id = pg_temp.cross_id('student3') and a.status = 'prevista'),
  1440, 'Cadete que sai do GV recebe as 24h reservadas da vaga GBM');
select is((select planned_minutes from public.internship_shifts sh
  join public.internship_assignments a on a.shift_id = sh.id
  where a.student_id = pg_temp.cross_id('student4') and a.status = 'prevista'),
  240, 'Horário de GV adaptado para 4h é respeitado na permuta');

select pg_temp.cross_service('rest-prior', 5, 'gbm', interval '5 days 6 hours', interval '12 hours');
select pg_temp.cross_service('rest-gbm', 5, 'gbm', interval '6 days 18 hours', interval '12 hours');
select pg_temp.cross_service('rest-gv', 6, 'gv', interval '6 days 10 hours', interval '8 hours');
select is(pg_temp.cross_request('rest-gbm', 'rest-gv'), 'ok', 'Permuta com proposta pendente de validação final');
select alike(pg_temp.cross_decide('rest-gbm'), '23514: Descanso mínimo de 24 horas%',
  'Início antecipado no GV não permite reduzir descanso de 24h para 16h');
select is((select count(*)::integer from public.internship_assignments
  where id in (pg_temp.cross_id('rest-gbm'), pg_temp.cross_id('rest-gv')) and status = 'prevista'),
  2, 'Recusa por descanso restaura os dois cadetes originais');

select pg_temp.cross_service('overlap-gbm', 7, 'gbm', interval '9 days 18 hours', interval '24 hours');
select pg_temp.cross_service('overlap-gv', 8, 'gv', interval '9 days 6 hours', interval '4 hours');
select pg_temp.cross_service('overlap-next', 8, 'gbm', interval '10 days 10 hours', interval '12 hours');
select is(pg_temp.cross_request('overlap-gbm', 'overlap-gv'), 'ok', 'Solicita permuta com GBM atravessando o dia');
select alike(pg_temp.cross_decide('overlap-gbm'), '23514: O cadete já possui estágio neste horário.%',
  'GBM de 24h não pode sobrepor outro serviço do cadete que estava no GV');
select is((select count(*)::integer from public.internship_assignments
  where id in (pg_temp.cross_id('overlap-gbm'), pg_temp.cross_id('overlap-gv')) and status = 'prevista'),
  2, 'Conflito de horário preserva os dois serviços originais');

select pg_temp.cross_service('frequency-1', 10, 'gbm', interval '14 days 6 hours', interval '12 hours');
select pg_temp.cross_service('frequency-2', 10, 'gbm', interval '15 days 18 hours', interval '12 hours');
select pg_temp.cross_service('frequency-3', 10, 'gbm', interval '17 days 6 hours', interval '12 hours');
select pg_temp.cross_service('frequency-4', 10, 'gbm', interval '18 days 18 hours', interval '12 hours');
select pg_temp.cross_service('frequency-gbm', 9, 'gbm', interval '20 days 6 hours', interval '12 hours');
select pg_temp.cross_service('frequency-gv', 10, 'gv', interval '20 days 14 hours', interval '4 hours');
select is(pg_temp.cross_request('frequency-gbm', 'frequency-gv'), 'ok', 'Solicita permuta com histórico de descansos');
select alike(pg_temp.cross_decide('frequency-gbm'), '23514: Limite de três descansos de 24 horas em 28 dias%',
  'Permuta não contorna limite de três intervalos de exatamente 24h');
select is((select count(*)::integer from public.internship_assignments
  where id in (pg_temp.cross_id('frequency-gbm'), pg_temp.cross_id('frequency-gv')) and status = 'prevista'),
  2, 'Limite de descanso preserva as participações e a carga reservada anteriores');

select pg_temp.cross_service('invalid-gbm', 11, 'gbm', interval '25 days 18 hours', interval '12 hours');
select pg_temp.cross_service('invalid-event', 12, 'event', interval '25 days 10 hours', interval '8 hours');
select pg_temp.cross_service('invalid-date', 13, 'gv', interval '26 days 10 hours', interval '8 hours');
select alike(pg_temp.cross_request('invalid-gbm', 'invalid-event'), '23514:%',
  'Ampliação para guarda-vida não autoriza evento de outra modalidade');
select alike(pg_temp.cross_request('invalid-gbm', 'invalid-date'), '23514:%',
  'Entre dias a modalidade e a duração precisam coincidir');
select alike(pg_temp.cross_as('coord', format('select public.internship_homologate_pair_swap(%L,%L,%L)',
  pg_temp.cross_id('invalid-gbm'), pg_temp.cross_id('invalid-event'), 'Teste guarda direta de modalidade')), '23514:%',
  'Homologação direta também rejeita modalidade fora de GBM e guarda-vida');
select alike(pg_temp.cross_as('coord', format('select public.internship_homologate_pair_swap(%L,%L,%L)',
  pg_temp.cross_id('invalid-gbm'), pg_temp.cross_id('invalid-date'), 'Teste guarda direta de data')), '23514:%',
  'Homologação direta rejeita modalidade e duração divergentes entre dias');
select alike(pg_temp.cross_as('coord', format('select public.internship_homologate_pair_swap(%L,%L,%L)',
  pg_temp.cross_id('invalid-gbm'), pg_temp.cross_id('missing'), 'Teste participação inexistente')), '23514:%',
  'Homologação direta rejeita participação inexistente antes de alterar a escala');
select is((select status from public.internship_assignments where id = pg_temp.cross_id('invalid-gbm')),
  'prevista', 'Chamadas diretas inválidas preservam a participação original');

select pg_temp.cross_service('between-days-1', 11, 'gbm', interval '29 days 6 hours', interval '12 hours');
select pg_temp.cross_service('between-days-2', 12, 'gbm', interval '30 days 18 hours', interval '12 hours');
select is(pg_temp.cross_request('between-days-1', 'between-days-2'), 'ok',
  'Gestão delegada solicita permuta USB entre datas distintas com 12h iguais');
select alike(pg_temp.cross_as('coord', format('select public.internship_decide_change(%L,true)',
  (select id from public.internship_change_requests
    where assignment_id = pg_temp.cross_id('between-days-1')))), '23514:%Justifique%',
  'Homologação entre dias exige justificativa da Coordenação');
select is(pg_temp.cross_decide('between-days-1'), 'ok',
  'Coordenação homologa as duas datas na mesma transação');
select is((select student_id from public.internship_assignments
  where shift_id = pg_temp.cross_id('between-days-1-shift') and status = 'prevista'),
  pg_temp.cross_id('student12'), 'Primeira data passa ao segundo cadete');
select is((select student_id from public.internship_assignments
  where shift_id = pg_temp.cross_id('between-days-2-shift') and status = 'prevista'),
  pg_temp.cross_id('student11'), 'Segunda data passa ao primeiro cadete');
select is((select count(*)::integer from public.internship_assignments a
  join public.internship_shifts sh on sh.id = a.shift_id
  where a.student_id in (pg_temp.cross_id('student11'), pg_temp.cross_id('student12'))
    and a.status = 'prevista' and sh.id in
      (pg_temp.cross_id('between-days-1-shift'), pg_temp.cross_id('between-days-2-shift'))
    and sh.planned_minutes = 720), 2,
  'A reserva curricular de 12h de cada cadete permanece igual');

select pg_temp.cross_service('unequal-1', 13, 'gbm', interval '32 days 6 hours', interval '12 hours');
select pg_temp.cross_service('unequal-2', 14, 'gbm', interval '33 days 18 hours', interval '8 hours');
select alike(pg_temp.cross_request('unequal-1', 'unequal-2'), '23514:%',
  'Entre dias a mesma modalidade com duração diferente é recusada');
select alike(pg_temp.cross_as('coord', format('select public.internship_homologate_pair_swap(%L,%L,%L)',
  pg_temp.cross_id('unequal-1'), pg_temp.cross_id('unequal-2'), 'Teste de carga desigual')), '23514:%',
  'Chamada direta não contorna a igualdade de duração');

select pg_temp.cross_service('between-rest', 14, 'gbm', interval '36 days 6 hours', interval '12 hours');
select pg_temp.cross_service('between-rest-own', 14, 'gbm', interval '39 days 6 hours', interval '12 hours');
select pg_temp.cross_service('between-rest-other', 13, 'gbm', interval '37 days 6 hours', interval '12 hours');
select is(pg_temp.cross_request('between-rest-own', 'between-rest-other'), 'ok',
  'Solicitação entre dias não modifica a escala nem presume descanso futuro');
select alike(pg_temp.cross_decide('between-rest-own'), '23514: Descanso mínimo de 24 horas%',
  'A homologação entre dias rejeita apenas 12h de descanso');
select is((select count(*)::integer from public.internship_assignments
  where id in (pg_temp.cross_id('between-rest-own'), pg_temp.cross_id('between-rest-other'))
    and status = 'prevista'), 2,
  'Falha de descanso entre dias preserva as duas participações');

select * from finish();
rollback;
