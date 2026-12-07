-- Apenas estruturas e operações futuras. Não importa PDF, altera escala ou lança horas.
-- O vínculo ABM é curricular: não cria internship_shift nem outro compromisso operacional.
create table public.internship_cfsd_t5_authorizations (
  activity_id uuid primary key references public.internship_cfsd_activities(id) on delete restrict,
  program_id uuid not null references public.internship_programs(id) on delete restrict,
  policy text not null default 'cfsd_t5_semana_zero_2026_10_12h'
    check(policy='cfsd_t5_semana_zero_2026_10_12h'),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key(activity_id,program_id) references public.internship_operation_plans(id,program_id)
);
create index internship_cfsd_t5_authorizations_program on public.internship_cfsd_t5_authorizations(program_id);
create table public.internship_cfsd_abm_links (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.internship_cfsd_t5_authorizations(activity_id) on delete restrict,
  duty_assignment_id uuid not null references public.duty_assignments(id) on delete restrict,
  student_id uuid not null references public.students(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  credit_minutes integer not null default 720 check(credit_minutes=720),
  source_function text not null check(source_function in ('Cadete de Dia ao 1º Ano','Apoio ao Dia ao 1º Ano')),
  source_snapshot jsonb not null check(jsonb_typeof(source_snapshot)='object'),
  conciliation_reason text not null check(length(btrim(conciliation_reason)) between 10 and 500),
  status text not null default 'rascunho' check(status in ('rascunho','confirmado','cancelado')),
  decision_reason text,
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  request_id uuid not null unique,
  request_payload jsonb not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check(ends_at>starts_at),
  check(status='rascunho' or (length(btrim(coalesce(decision_reason,''))) between 5 and 500 and decided_by is not null and decided_at is not null))
);
create unique index internship_cfsd_abm_one_active_link on public.internship_cfsd_abm_links(duty_assignment_id)
  where status<>'cancelado';
create index internship_cfsd_abm_links_source on public.internship_cfsd_abm_links(duty_assignment_id);
create index internship_cfsd_abm_links_activity on public.internship_cfsd_abm_links(activity_id);
create index internship_cfsd_abm_links_student on public.internship_cfsd_abm_links(student_id);
create table public.internship_cfsd_abm_executions (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.internship_cfsd_abm_links(id) on delete restrict,
  revision_of_id uuid unique references public.internship_cfsd_abm_executions(id) on delete restrict,
  validation_status text not null default 'homologado' check(validation_status='homologado'),
  attendance_status text not null check(attendance_status in ('integral','parcial','falta','dispensa')),
  actual_starts_at timestamptz,
  actual_ends_at timestamptz,
  calculated_minutes integer generated always as
    (case when actual_starts_at is not null and actual_ends_at is not null then
      (extract(epoch from (actual_ends_at-actual_starts_at))/60)::integer else 0 end) stored,
  approved_minutes integer not null check(approved_minutes between 0 and 720),
  supervisor_name text not null check(length(btrim(supervisor_name)) between 3 and 120),
  paper_reference text not null check(length(btrim(paper_reference)) between 5 and 200),
  decision_reason text not null check(length(btrim(decision_reason)) between 5 and 500),
  entered_by uuid not null references auth.users(id),
  entered_at timestamptz not null default now(),
  validated_by uuid not null references auth.users(id),
  validated_at timestamptz not null default now(),
  check((actual_starts_at is null and actual_ends_at is null) or
    (actual_starts_at is not null and actual_ends_at is not null and actual_ends_at>actual_starts_at
      and mod(extract(epoch from (actual_ends_at-actual_starts_at)),60)=0))
);
create unique index internship_cfsd_abm_execution_root on public.internship_cfsd_abm_executions(link_id)
  where revision_of_id is null;
create index internship_cfsd_abm_execution_link on public.internship_cfsd_abm_executions(link_id,entered_at);
alter table public.internship_cfsd_t5_authorizations enable row level security;
alter table public.internship_cfsd_abm_links enable row level security;
alter table public.internship_cfsd_abm_executions enable row level security;
revoke all on public.internship_cfsd_t5_authorizations,public.internship_cfsd_abm_links,
  public.internship_cfsd_abm_executions from public,anon,authenticated;
grant select,insert on public.internship_cfsd_t5_authorizations,public.internship_cfsd_abm_links,
  public.internship_cfsd_abm_executions to authenticated;
grant update on public.internship_cfsd_abm_links to authenticated;
create policy cfsd_t5_authorization_read on public.internship_cfsd_t5_authorizations for select to authenticated
  using(public.internship_can_manage() or (public.current_role()='aluno' and exists(
    select 1 from public.internship_programs p join public.students s on s.class_id=p.class_id
    where p.id=program_id and s.id=public.current_student_id())));
create policy cfsd_t5_authorization_insert on public.internship_cfsd_t5_authorizations for insert to authenticated
  with check(public.internship_cfsd_can_manage());
create policy cfsd_abm_link_read on public.internship_cfsd_abm_links for select to authenticated
  using(public.internship_can_manage() or (public.current_role()='aluno' and student_id=public.current_student_id()));
create policy cfsd_abm_link_insert on public.internship_cfsd_abm_links for insert to authenticated
  with check(public.internship_cfsd_can_manage());
create policy cfsd_abm_link_update on public.internship_cfsd_abm_links for update to authenticated
  using(public.internship_cfsd_can_manage()) with check(public.internship_cfsd_can_manage());
create policy cfsd_abm_execution_read on public.internship_cfsd_abm_executions for select to authenticated
  using(public.internship_can_manage() or (public.current_role()='aluno' and exists(select 1 from public.internship_cfsd_abm_links l
    where l.id=link_id and l.student_id=public.current_student_id())));
create policy cfsd_abm_execution_insert on public.internship_cfsd_abm_executions for insert to authenticated
  with check(public.internship_cfsd_can_manage());

-- Auxiliar interno de gatilhos; nunca expõe uma consulta privilegiada como RPC pública.
create function public.internship_cfsd_abm_snapshot(p_duty_id uuid) returns jsonb
language sql stable security definer set search_path=public as $$
  select jsonb_build_object('assignmentId',d.id,'rosterId',d.roster_id,'studentId',d.student_id,
    'classId',d.class_id,'date',d.duty_date,'roleId',d.role_id,'roleCode',r.code,
    'status',d.status,'rosterStatus',dr.status,
    'start',to_char(ps.starts_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'end',to_char(ps.ends_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  from public.duty_assignments d join public.duty_rosters dr on dr.id=d.roster_id
  join public.duty_roles r on r.id=d.role_id
  join public.duty_permanence_services ps on ps.roster_id=d.roster_id
  where d.id=p_duty_id and d.status in ('prevista','confirmada') and dr.status='publicada'
    and r.code in ('aluno_dia','apoio_1')
    and d.duty_date between date '2026-10-26' and date '2026-10-30'
    and ps.starts_at=(d.duty_date+time '06:00') at time zone 'America/Belem'
    and ps.ends_at=((d.duty_date+1)+time '06:00') at time zone 'America/Belem';
$$;
revoke all on function public.internship_cfsd_abm_snapshot(uuid) from public,anon,authenticated;

create function public.internship_cfsd_t5_guard_authorization() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if tg_op<>'INSERT' then raise exception 'Preserve a autorização de Liderança no histórico.' using errcode='23514'; end if;
  if not public.internship_cfsd_can_manage() or new.created_by is distinct from auth.uid() then
    raise exception 'Somente a Coordenação autoriza o enquadramento CFSD T5.' using errcode='42501'; end if;
  if not exists(select 1 from public.internship_cfsd_activities a
    join public.internship_operation_plans p on p.id=a.id join public.internship_programs ip on ip.id=a.program_id
    where a.id=new.activity_id and a.program_id=new.program_id and a.supported_class='CFSD 2026.3' and ip.status='publicado'
      and p.starts_at=timestamp '2026-10-26 00:00' at time zone 'America/Belem'
      and p.ends_at=timestamp '2026-11-01 00:00' at time zone 'America/Belem')
    or exists(select 1 from public.internship_cfsd_turns where activity_id=new.activity_id) then
    raise exception 'A autorização de 12h exige uma nova atividade T5 de 26 a 31/10/2026, ainda sem turnos.' using errcode='23514'; end if;
  new.created_at:=now();
  insert into public.audit_logs(actor_id,actor_role,entity,entity_id,action,before_data,after_data,reason)
    values(auth.uid(),public.current_role(),'internship_cfsd_t5_authorizations',new.activity_id,'insert',null,to_jsonb(new),
      'Autorização específica de 12h de Liderança por participação no apoio CFSD T5.');
  return new;
end;
$$;
-- Execução curricular vinculada ao ABM: imutável e com revisão por nova versão.
create function public.internship_cfsd_abm_guard_execution() returns trigger
language plpgsql security definer set search_path=public as $$
declare link public.internship_cfsd_abm_links; parent public.internship_cfsd_abm_executions; minutes integer;
begin
  if tg_op<>'INSERT' then raise exception 'Corrija as horas por nova versão, preservando o registro anterior.' using errcode='23514'; end if;
  if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação homologa Liderança do apoio ABM.' using errcode='42501'; end if;
  select * into link from public.internship_cfsd_abm_links where id=new.link_id for update;
  if not found or link.status<>'confirmado' then raise exception 'Confirme o enquadramento antes de homologar.' using errcode='23514'; end if;
  if new.approved_minutes>0 and not exists(select 1 from public.students s
    join public.internship_cfsd_activities a on a.id=link.activity_id
    join public.internship_programs p on p.id=a.program_id and p.class_id=s.class_id
    where s.id=link.student_id and s.deleted_at is null and s.course_status='matriculado' and p.status='publicado') then
    raise exception 'Confira a matrícula ativa e o programa antes de conceder crédito.' using errcode='23514'; end if;
  perform 1 from public.duty_assignments where id=link.duty_assignment_id for share;
  perform 1 from public.duty_rosters where id=(link.source_snapshot->>'rosterId')::uuid for share;
  perform 1 from public.duty_permanence_services where roster_id=(link.source_snapshot->>'rosterId')::uuid for share;
  if public.internship_cfsd_abm_snapshot(link.duty_assignment_id) is distinct from link.source_snapshot
    and not (new.revision_of_id is not null and new.approved_minutes=0 and new.attendance_status in ('falta','dispensa')) then
    raise exception 'A fonte ABM mudou. Concilie o serviço antes de homologar; as horas anteriores foram preservadas.' using errcode='40001'; end if;
  if exists(select 1 from public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id
    where a.student_id=link.student_id and ((a.status='prevista' and sh.status<>'cancelado') or exists(
      select 1 from public.internship_execution_records r where r.assignment_id=a.id
        and r.validation_status='homologado' and r.approved_minutes>0
        and not exists(select 1 from public.internship_execution_records child where child.revision_of_id=r.id)))
      and tstzrange(sh.starts_at,sh.ends_at,'[)') && tstzrange(link.starts_at,link.ends_at,'[)')) then
    raise exception 'Há outra participação curricular neste intervalo. Confira antes de duplicar crédito.' using errcode='23514'; end if;
  if new.revision_of_id is not null then
    select * into parent from public.internship_cfsd_abm_executions where id=new.revision_of_id for update;
    if not found or parent.link_id<>new.link_id or exists(select 1 from public.internship_cfsd_abm_executions where revision_of_id=parent.id) then
      raise exception 'A revisão deve partir da versão vigente da mesma participação.' using errcode='40001'; end if;
  end if;
  if new.attendance_status in ('falta','dispensa') then
    if new.approved_minutes<>0 or new.actual_starts_at is not null or new.actual_ends_at is not null then
      raise exception 'Falta e dispensa não concedem crédito.' using errcode='23514'; end if;
  else
    if new.actual_starts_at is null or new.actual_ends_at is null or new.actual_ends_at<=new.actual_starts_at
      or new.actual_starts_at<link.starts_at or new.actual_ends_at>link.ends_at or new.actual_ends_at>now()
      or mod(extract(epoch from(new.actual_ends_at-new.actual_starts_at)),60)<>0 then
      raise exception 'Informe somente o período efetivamente cumprido, dentro do serviço ABM, sem horas futuras.' using errcode='23514'; end if;
    minutes:=(extract(epoch from(new.actual_ends_at-new.actual_starts_at))/60)::integer;
    if new.approved_minutes>minutes or new.approved_minutes>720
      or (new.attendance_status='integral' and new.approved_minutes<>720) then
      raise exception 'O crédito integral desta autorização é de 12h, separado da ocupação operacional; não pode ultrapassar a execução.' using errcode='23514'; end if;
  end if;
  if link.ends_at>now() then raise exception 'O serviço ainda não terminou.' using errcode='23514'; end if;
  new.entered_by:=auth.uid(); new.entered_at:=now(); new.validated_by:=auth.uid(); new.validated_at:=now();
  return new;
end;
$$;
revoke all on function public.internship_cfsd_abm_guard_execution() from public,anon,authenticated;
create trigger cfsd_abm_execution_guard before insert or update or delete on public.internship_cfsd_abm_executions
  for each row execute function public.internship_cfsd_abm_guard_execution();

create function public.internship_cfsd_abm_homologate(
  p_link_id uuid,p_expected_record_id uuid,p_attendance_status text,p_actual_starts_at timestamptz,
  p_actual_ends_at timestamptz,p_approved_minutes integer,p_supervisor_name text,p_paper_reference text,
  p_decision_reason text
) returns uuid language plpgsql security invoker set search_path=public as $$
declare current_id uuid; result uuid;
begin
  if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação homologa Liderança.' using errcode='42501'; end if;
  perform 1 from public.internship_cfsd_abm_links where id=p_link_id for update;
  if not found then raise exception 'Conciliação indisponível.' using errcode='23514'; end if;
  select r.id into current_id from public.internship_cfsd_abm_executions r where r.link_id=p_link_id
    and not exists(select 1 from public.internship_cfsd_abm_executions child where child.revision_of_id=r.id);
  if current_id is distinct from p_expected_record_id then raise exception 'As horas mudaram. Atualize a ficha antes de homologar.' using errcode='40001'; end if;
  insert into public.internship_cfsd_abm_executions(link_id,revision_of_id,attendance_status,actual_starts_at,actual_ends_at,
    approved_minutes,supervisor_name,paper_reference,decision_reason,entered_by,validated_by)
  values(p_link_id,current_id,p_attendance_status,p_actual_starts_at,p_actual_ends_at,
    p_approved_minutes,btrim(p_supervisor_name),btrim(p_paper_reference),btrim(p_decision_reason),auth.uid(),auth.uid())
    returning id into result;
  return result;
end;
$$;

create function public.internship_cfsd_t5_guard_credit() returns trigger
language plpgsql security definer set search_path=public as $$
declare minutes integer;
begin
  if not exists(select 1 from public.internship_assignments a
    join public.internship_cfsd_turns t on t.id=a.shift_id
    join public.internship_cfsd_t5_authorizations p on p.activity_id=t.activity_id where a.id=new.assignment_id) then return new; end if;
  minutes:=coalesce((extract(epoch from(new.actual_ends_at-new.actual_starts_at))/60)::integer,0);
  if new.validation_status='homologado' and (new.approved_minutes>720 or new.approved_minutes>minutes
    or (new.attendance_status='integral' and new.approved_minutes<>720)) then
    raise exception 'A autorização da Semana Zero T5 concede 12h de Liderança por participação integral.' using errcode='23514'; end if;
  return new;
end;
$$;
revoke all on function public.internship_cfsd_t5_guard_credit() from public,anon,authenticated;
create trigger zzz_cfsd_t5_credit_guard before insert on public.internship_execution_records
  for each row execute function public.internship_cfsd_t5_guard_credit();

create function public.internship_cfsd_curricular_minutes(p_shift_id uuid) returns integer
language sql stable security invoker set search_path=public as $$
  select case when t.code='apoio_ao_cfsd' and t.training_axis='lideranca' and exists(
    select 1 from public.internship_cfsd_t5_authorizations p where p.activity_id=sh.operation_plan_id and p.program_id=sh.program_id)
    then 720 else sh.planned_minutes end from public.internship_shifts sh
    join public.internship_activity_types t on t.id=sh.activity_type_id where sh.id=p_shift_id;
$$;
revoke all on function public.internship_cfsd_curricular_minutes(uuid) from public,anon;
grant execute on function public.internship_cfsd_curricular_minutes(uuid) to authenticated;

-- Os vínculos contribuem apenas para a carga curricular. A ocupação continua exclusivamente no ABM.
create function public.internship_cfsd_abm_workload(p_program_id uuid)
returns table(student_id uuid,planned_minutes bigint,performed_minutes bigint,approved_minutes bigint,
  reserved_minutes bigint,assigned_count bigint,awaiting_count bigint)
language plpgsql stable security definer set search_path=public as $$
declare manager boolean; own_id uuid;
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and active) then
    raise exception 'Acesso negado.' using errcode='42501'; end if;
  manager:=public.internship_can_manage(); own_id:=public.current_student_id();
  if not manager and not exists(select 1 from public.profiles where id=auth.uid() and active and role='aluno') then
    raise exception 'Acesso negado.' using errcode='42501'; end if;
  return query
  with current_records as (
    select r.* from public.internship_cfsd_abm_executions r where not exists(
      select 1 from public.internship_cfsd_abm_executions child where child.revision_of_id=r.id)
  ), links as (
    select l.*,r.calculated_minutes,r.approved_minutes as approved,r.id as record_id,
      public.internship_cfsd_abm_snapshot(l.duty_assignment_id)=l.source_snapshot as source_matches
    from public.internship_cfsd_abm_links l join public.internship_cfsd_activities a on a.id=l.activity_id
    left join current_records r on r.link_id=l.id
    where a.program_id=p_program_id and l.status='confirmado'
  )
  select s.id,
    coalesce(sum(l.credit_minutes) filter(where l.source_matches or l.record_id is not null),0)::bigint,
    coalesce(sum(l.calculated_minutes),0)::bigint,coalesce(sum(l.approved),0)::bigint,
    coalesce(sum(l.credit_minutes) filter(where l.record_id is null and l.source_matches),0)::bigint,
    count(l.id)::bigint,count(l.id) filter(where l.record_id is null and l.source_matches and l.ends_at<=now())::bigint
  from public.students s join public.internship_programs p on p.class_id=s.class_id and p.id=p_program_id
  left join links l on l.student_id=s.id
  where s.deleted_at is null and s.course_status='matriculado' and (manager or s.id=own_id)
  group by s.id;
end;
$$;

-- Fonte oficial única de consulta: créditos de estágio usuais e créditos vinculados ao ABM.
-- assignment_id do ramo ABM identifica a participação curricular, nunca um novo compromisso.
create or replace view public.internship_official_workload with (security_invoker=true) as
select a.student_id,sh.program_id,a.id as assignment_id,r.id as record_id,
  r.approved_minutes,r.calculated_minutes,public.internship_cfsd_curricular_minutes(sh.id) as planned_minutes,r.validated_at
from public.internship_execution_records r join public.internship_assignments a on a.id=r.assignment_id
join public.internship_shifts sh on sh.id=a.shift_id
where r.validation_status='homologado' and not exists(select 1 from public.internship_execution_records child
  where child.revision_of_id=r.id and child.validation_status='homologado')
union all
select l.student_id,a.program_id,l.id,r.id,r.approved_minutes,r.calculated_minutes,l.credit_minutes,r.validated_at
from public.internship_cfsd_abm_executions r join public.internship_cfsd_abm_links l on l.id=r.link_id
join public.internship_cfsd_activities a on a.id=l.activity_id
where not exists(select 1 from public.internship_cfsd_abm_executions child where child.revision_of_id=r.id);

create trigger cfsd_abm_link_audit after insert or update on public.internship_cfsd_abm_links
  for each row execute function public.internship_audit_change();
create trigger cfsd_abm_execution_audit after insert on public.internship_cfsd_abm_executions
  for each row execute function public.internship_audit_change();

create function public.internship_cfsd_abm_guard_duplicate_assignment() returns trigger
language plpgsql security definer set search_path=public as $$
declare sh public.internship_shifts;
begin
  if new.status<>'prevista' then return new; end if;
  select * into sh from public.internship_shifts where id=new.shift_id;
  perform pg_advisory_xact_lock(hashtext(new.student_id::text));
  if exists(select 1 from public.internship_cfsd_abm_links l
    where l.student_id=new.student_id and l.status='confirmado'
      and tstzrange(l.starts_at,l.ends_at,'[)') && tstzrange(sh.starts_at,sh.ends_at,'[)')
      and (public.internship_cfsd_abm_snapshot(l.duty_assignment_id)=l.source_snapshot or exists(
        select 1 from public.internship_cfsd_abm_executions r where r.link_id=l.id and r.approved_minutes>0
          and not exists(select 1 from public.internship_cfsd_abm_executions child where child.revision_of_id=r.id)))) then
    raise exception 'Este serviço já possui conciliação curricular ABM. Não crie outra participação para o mesmo compromisso.' using errcode='23514'; end if;
  return new;
end;
$$;
revoke all on function public.internship_cfsd_abm_guard_duplicate_assignment() from public,anon,authenticated;
create trigger zzz_cfsd_abm_duplicate_guard before insert or update on public.internship_assignments
  for each row execute function public.internship_cfsd_abm_guard_duplicate_assignment();
revoke all on function public.internship_cfsd_t5_guard_authorization() from public,anon,authenticated;
create trigger cfsd_t5_authorization_guard before insert or update or delete on public.internship_cfsd_t5_authorizations
  for each row execute function public.internship_cfsd_t5_guard_authorization();

create function public.internship_cfsd_abm_guard_link() returns trigger
language plpgsql security definer set search_path=public as $$
declare snapshot jsonb;
begin
  if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação concilia apoio ao CFSD.' using errcode='42501'; end if;
  if tg_op='DELETE' then raise exception 'Preserve a conciliação no histórico.' using errcode='23514'; end if;
  if tg_op='UPDATE' then
    if (to_jsonb(new)-array['status','decision_reason','decided_by','decided_at'])<>
       (to_jsonb(old)-array['status','decision_reason','decided_by','decided_at'])
      or old.status<>'rascunho' or new.status not in ('confirmado','cancelado') then
      raise exception 'Somente o rascunho da conciliação pode ser confirmado ou descartado.' using errcode='23514'; end if;
    new.decided_by:=auth.uid(); new.decided_at:=now();
    if new.status='cancelado' then return new; end if;
  elsif new.created_by is distinct from auth.uid() or new.status<>'rascunho'
    or new.decided_by is not null or new.decided_at is not null then
    raise exception 'Cadastre a conciliação primeiro em rascunho.' using errcode='23514';
  end if;
  perform pg_advisory_xact_lock(hashtext(new.student_id::text));
  perform 1 from public.duty_assignments where id=new.duty_assignment_id for share;
  perform 1 from public.duty_rosters where id=(select roster_id from public.duty_assignments where id=new.duty_assignment_id) for share;
  perform 1 from public.duty_permanence_services where roster_id=(select roster_id from public.duty_assignments where id=new.duty_assignment_id) for share;
  snapshot:=public.internship_cfsd_abm_snapshot(new.duty_assignment_id);
  if snapshot is null or snapshot is distinct from new.source_snapshot
    or new.student_id is distinct from (snapshot->>'studentId')::uuid
    or new.starts_at is distinct from (snapshot->>'start')::timestamptz
    or new.ends_at is distinct from (snapshot->>'end')::timestamptz then
    raise exception 'O serviço ABM mudou ou não corresponde à fonte conferida. Atualize a consulta.' using errcode='40001'; end if;
  if not exists(select 1 from public.internship_cfsd_activities a
    join public.internship_cfsd_t5_authorizations t on t.activity_id=a.id
    join public.internship_programs p on p.id=a.program_id
    join public.students s on s.id=new.student_id and s.class_id=p.class_id
    where a.id=new.activity_id and p.status='publicado' and s.deleted_at is null and s.course_status='matriculado'
      and p.class_id=(snapshot->>'classId')::uuid) then
    raise exception 'Confira atividade T5 autorizada, programa e matrícula ativa do cadete.' using errcode='23514'; end if;
  if length(btrim(coalesce(new.conciliation_reason,'')))<10 then
    raise exception 'Registre que o serviço ABM pertence ao mesmo apoio ao CFSD e explique divergências de função.' using errcode='23514'; end if;
  if exists(select 1 from public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id
    where a.student_id=new.student_id and ((a.status='prevista' and sh.status<>'cancelado') or exists(
      select 1 from public.internship_execution_records r where r.assignment_id=a.id
        and r.validation_status='homologado' and r.approved_minutes>0
        and not exists(select 1 from public.internship_execution_records child where child.revision_of_id=r.id)))
      and tstzrange(sh.starts_at,sh.ends_at,'[)') && tstzrange(new.starts_at,new.ends_at,'[)')) then
    raise exception 'Já existe participação de estágio neste intervalo. Concilie a origem antes de duplicar crédito.' using errcode='23514'; end if;
  return new;
end;
$$;
revoke all on function public.internship_cfsd_abm_guard_link() from public,anon,authenticated;
create trigger cfsd_abm_link_guard before insert or update or delete on public.internship_cfsd_abm_links
  for each row execute function public.internship_cfsd_abm_guard_link();

create function public.internship_cfsd_t5_create_activity(
  p_program_id uuid,p_request_id uuid,p_title text,p_location text,p_starts_on date,p_ends_on date,
  p_document_reference text,p_supervisor text
) returns uuid language plpgsql security invoker set search_path=public as $$
declare activity uuid;
begin
  if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação cadastra apoio T5.' using errcode='42501'; end if;
  if p_starts_on<>date '2026-10-26' or p_ends_on<>date '2026-10-31' then
    raise exception 'A escala T5 desta autorização vai de 26 a 31/10/2026, incluindo o término da madrugada.' using errcode='23514'; end if;
  activity:=public.internship_cfsd_create_activity(p_program_id,p_request_id,p_title,p_location,p_starts_on,p_ends_on,p_document_reference,p_supervisor);
  if not exists(select 1 from public.internship_cfsd_t5_authorizations where activity_id=activity) then
    insert into public.internship_cfsd_t5_authorizations(activity_id,program_id,created_by) values(activity,p_program_id,auth.uid());
  end if;
  return activity;
end;
$$;
create function public.internship_cfsd_abm_link(
  p_activity_id uuid,p_request_id uuid,p_duty_assignment_id uuid,p_source_function text,
  p_expected_source jsonb,p_conciliation_reason text,p_confirmed boolean
) returns uuid language plpgsql security invoker set search_path=public as $$
declare payload jsonb; previous public.internship_cfsd_abm_links; result uuid;
begin
  if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação concilia serviços ABM.' using errcode='42501'; end if;
  if p_request_id is null or p_confirmed is distinct from true or p_expected_source is null
    or jsonb_typeof(p_expected_source)<>'object' then
    raise exception 'Confira expressamente a fonte ABM e o mesmo apoio ao CFSD.' using errcode='23514'; end if;
  payload:=jsonb_build_object('activity',p_activity_id,'duty',p_duty_assignment_id,'function',p_source_function,
    'snapshot',p_expected_source,'reason',btrim(p_conciliation_reason),'confirmed',true);
  perform pg_advisory_xact_lock(hashtext('cfsd-abm-request:'||p_request_id::text));
  select * into previous from public.internship_cfsd_abm_links where request_id=p_request_id;
  if found then
    if previous.request_payload<>payload then raise exception 'Solicitação reutilizada com outros dados.' using errcode='40001'; end if;
    return previous.id;
  end if;
  insert into public.internship_cfsd_abm_links(activity_id,duty_assignment_id,student_id,starts_at,ends_at,
    source_function,source_snapshot,conciliation_reason,request_id,request_payload,created_by)
  values(p_activity_id,p_duty_assignment_id,(p_expected_source->>'studentId')::uuid,
    (p_expected_source->>'start')::timestamptz,(p_expected_source->>'end')::timestamptz,
    p_source_function,p_expected_source,btrim(p_conciliation_reason),p_request_id,payload,auth.uid()) returning id into result;
  return result;
end;
$$;
create function public.internship_cfsd_abm_decide(p_link_id uuid,p_expected_status text,p_status text,p_reason text)
returns uuid language plpgsql security invoker set search_path=public as $$
begin
  if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação decide a conciliação.' using errcode='42501'; end if;
  if p_expected_status is distinct from 'rascunho' or p_status not in ('confirmado','cancelado')
    or length(btrim(coalesce(p_reason,''))) not between 5 and 500 then
    raise exception 'Confira o rascunho e a justificativa da decisão.' using errcode='23514'; end if;
  perform 1 from public.internship_cfsd_abm_links where id=p_link_id and status=p_expected_status for update;
  if not found then raise exception 'A conciliação mudou. Atualize a consulta.' using errcode='40001'; end if;
  update public.internship_cfsd_abm_links set status=p_status,decision_reason=btrim(p_reason),decided_by=auth.uid(),decided_at=now()
    where id=p_link_id;
  return p_link_id;
end;
$$;

create function public.internship_cfsd_abm_context(p_program_id uuid) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare result jsonb;
begin
  if not public.internship_cfsd_can_manage() then raise exception 'Consulta restrita à Coordenação.' using errcode='42501'; end if;
  select jsonb_build_object(
    'sources',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'studentId',d.student_id,
      'name',s.war_name,'number',s.student_number,'role',role.name,'roleCode',role.code,
      'start',ps.starts_at,'end',ps.ends_at,'snapshot',public.internship_cfsd_abm_snapshot(d.id)) order by ps.starts_at,role.sort_order,d.id)
      from public.duty_assignments d join public.students s on s.id=d.student_id
      join public.internship_programs p on p.id=p_program_id and p.class_id=d.class_id
      join public.duty_permanence_services ps on ps.roster_id=d.roster_id
      join public.duty_roles role on role.id=d.role_id
      where s.deleted_at is null and s.course_status='matriculado'
        and public.internship_cfsd_abm_snapshot(d.id) is not null),'[]'::jsonb),
    'links',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'activityId',l.activity_id,
      'dutyAssignmentId',l.duty_assignment_id,'studentId',l.student_id,'name',s.war_name,'number',s.student_number,
      'startsAt',l.starts_at,'endsAt',l.ends_at,'creditMinutes',l.credit_minutes,'sourceFunction',l.source_function,
      'registeredRole',l.source_snapshot->>'roleCode','reason',l.conciliation_reason,'status',l.status,
      'sourceMatches',public.internship_cfsd_abm_snapshot(l.duty_assignment_id) is not distinct from l.source_snapshot,
      'record',(select jsonb_build_object('id',r.id,'validationStatus',r.validation_status,'attendance',r.attendance_status,
        'actualStartsAt',r.actual_starts_at,'actualEndsAt',r.actual_ends_at,'approvedMinutes',r.approved_minutes,
        'supervisor',r.supervisor_name,'reference',r.paper_reference,'reason',r.decision_reason)
        from public.internship_cfsd_abm_executions r where r.link_id=l.id and not exists(
          select 1 from public.internship_cfsd_abm_executions child where child.revision_of_id=r.id)))
      order by l.starts_at,l.id)
      from public.internship_cfsd_abm_links l join public.internship_cfsd_activities a on a.id=l.activity_id
      join public.students s on s.id=l.student_id where a.program_id=p_program_id),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;

-- Preserva integralmente os cálculos e permissões anteriores e acrescenta o ramo curricular ABM.
alter function public.internship_coordination_workload(uuid) rename to internship_coordination_workload_before_cfsd_abm;
revoke all on function public.internship_coordination_workload_before_cfsd_abm(uuid) from public,anon,authenticated;
create function public.internship_coordination_workload(p_program_id uuid)
returns table(student_id uuid,student_number integer,war_name text,
  planned_minutes bigint,performed_minutes bigint,validated_minutes bigint,required_minutes integer,target_minutes integer,
  missing_required_minutes bigint,missing_target_minutes bigint,excess_minutes bigint,assigned_shifts bigint,
  awaiting_homologation bigint,open_occurrences bigint,concluded boolean)
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.internship_has_role(array['coordenacao']) then raise exception 'Consulta restrita à Coordenação.' using errcode='42501'; end if;
  return query
  with delta as (
    select a.student_id,sum(public.internship_cfsd_curricular_minutes(sh.id)-sh.planned_minutes)::bigint as minutes
    from public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id
    where sh.program_id=p_program_id and sh.status='publicado' and a.status='prevista' group by a.student_id
  )
  select b.student_id,b.student_number,b.war_name,b.planned_minutes+coalesce(w.planned_minutes,0)+coalesce(d.minutes,0),
    b.performed_minutes+coalesce(w.performed_minutes,0),b.validated_minutes+coalesce(w.approved_minutes,0),
    b.required_minutes,b.target_minutes,
    greatest(0::bigint,b.required_minutes-b.validated_minutes-coalesce(w.approved_minutes,0)),
    greatest(0::bigint,b.target_minutes-b.validated_minutes-coalesce(w.approved_minutes,0)),
    greatest(0::bigint,b.validated_minutes+coalesce(w.approved_minutes,0)-b.required_minutes),
    b.assigned_shifts+coalesce(w.assigned_count,0),b.awaiting_homologation+coalesce(w.awaiting_count,0),
    b.open_occurrences,b.validated_minutes+coalesce(w.approved_minutes,0)>=b.required_minutes
  from public.internship_coordination_workload_before_cfsd_abm(p_program_id) b
  left join public.internship_cfsd_abm_workload(p_program_id) w on w.student_id=b.student_id
  left join delta d on d.student_id=b.student_id;
end;
$$;
alter function public.internship_my_workload() rename to internship_my_workload_before_cfsd_abm;
revoke all on function public.internship_my_workload_before_cfsd_abm() from public,anon,authenticated;
create function public.internship_my_workload()
returns table(planned_minutes bigint,performed_minutes bigint,validated_minutes bigint,required_minutes integer,target_minutes integer)
language plpgsql stable security definer set search_path=public as $$
declare own_id uuid;
begin
  if not public.internship_has_role(array['aluno']) then raise exception 'Consulta restrita ao cadete.' using errcode='42501'; end if;
  own_id:=public.current_student_id();
  return query
  with program as (
    select p.id from public.internship_programs p join public.students s on s.class_id=p.class_id
    where s.id=own_id and p.course_phase='CFO I' and p.status='publicado'
  ), workload as (
    select coalesce(sum(w.planned_minutes),0)::bigint as planned,coalesce(sum(w.performed_minutes),0)::bigint as performed,
      coalesce(sum(w.approved_minutes),0)::bigint as approved
    from program p cross join lateral public.internship_cfsd_abm_workload(p.id) w where w.student_id=own_id
  ), delta as (
    select coalesce(sum(public.internship_cfsd_curricular_minutes(sh.id)-sh.planned_minutes),0)::bigint as minutes
    from public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id join program p on p.id=sh.program_id
    where a.student_id=own_id and a.status='prevista' and sh.status='publicado'
  )
  select b.planned_minutes+w.planned+d.minutes,b.performed_minutes+w.performed,b.validated_minutes+w.approved,
    b.required_minutes,b.target_minutes
  from public.internship_my_workload_before_cfsd_abm() b cross join workload w cross join delta d;
end;
$$;
alter function public.internship_leadership_workload(uuid) rename to internship_leadership_workload_before_cfsd_abm;
revoke all on function public.internship_leadership_workload_before_cfsd_abm(uuid) from public,anon,authenticated;
create function public.internship_leadership_workload(p_program_id uuid)
returns table(student_id uuid,approved_minutes bigint,performed_minutes bigint,reserved_minutes bigint)
language plpgsql stable security definer set search_path=public as $$
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and active) then
    raise exception 'Acesso negado.' using errcode='42501'; end if;
  return query
  select b.student_id,b.approved_minutes+coalesce(w.approved_minutes,0),
    b.performed_minutes+coalesce(w.performed_minutes,0),b.reserved_minutes+coalesce(w.reserved_minutes,0)
  from public.internship_leadership_workload_before_cfsd_abm(p_program_id) b
  left join public.internship_cfsd_abm_workload(p_program_id) w on w.student_id=b.student_id;
end;
$$;

-- A API de agenda continua contendo somente plantões reais. ABM não é acrescentado a ela.
-- Apenas a carga curricular sugerida muda para 12h quando a atividade tem autorização T5.
do $migration$
declare signature text; definition text;
begin
  foreach signature in array array[
    'public.internship_coordination_schedule(uuid)',
    'public.internship_my_shifts()',
    'public.internship_leadership_workload_before_cfsd_abm(uuid)'
  ] loop
    definition:=pg_get_functiondef(signature::regprocedure);
    if strpos(definition,'sh.planned_minutes')=0 then
      raise exception 'Definição inesperada em %, revisar a migração antes de aplicar.',signature; end if;
    definition:=replace(definition,'sh.planned_minutes','public.internship_cfsd_curricular_minutes(sh.id)');
    execute definition;
  end loop;
  definition:=pg_get_functiondef('public.internship_cfsd_context(uuid)'::regprocedure);
  if strpos(definition,'''supervisor'',p.officer_name')=0
    or strpos(definition,'''plannedMinutes'',sh.planned_minutes')=0 then
    raise exception 'Contexto CFSD mudou. Revisar antes de aplicar a migração.'; end if;
  definition:=replace(definition,'''supervisor'',p.officer_name',
    '''supervisor'',p.officer_name,''creditPolicy'',(select policy from public.internship_cfsd_t5_authorizations where activity_id=a.id)');
  definition:=replace(definition,'''plannedMinutes'',sh.planned_minutes',
    '''plannedMinutes'',sh.planned_minutes,''curricularMinutes'',public.internship_cfsd_curricular_minutes(sh.id)');
  execute definition;
end;
$migration$;

revoke all on function public.internship_cfsd_t5_create_activity(uuid,uuid,text,text,date,date,text,text),
  public.internship_cfsd_abm_link(uuid,uuid,uuid,text,jsonb,text,boolean),
  public.internship_cfsd_abm_decide(uuid,text,text,text),
  public.internship_cfsd_abm_homologate(uuid,uuid,text,timestamptz,timestamptz,integer,text,text,text),
  public.internship_cfsd_abm_context(uuid),public.internship_cfsd_abm_workload(uuid),
  public.internship_coordination_workload(uuid),public.internship_my_workload(),
  public.internship_leadership_workload(uuid) from public,anon;
grant execute on function public.internship_cfsd_t5_create_activity(uuid,uuid,text,text,date,date,text,text),
  public.internship_cfsd_abm_link(uuid,uuid,uuid,text,jsonb,text,boolean),
  public.internship_cfsd_abm_decide(uuid,text,text,text),
  public.internship_cfsd_abm_homologate(uuid,uuid,text,timestamptz,timestamptz,integer,text,text,text),
  public.internship_cfsd_abm_context(uuid),public.internship_cfsd_abm_workload(uuid),
  public.internship_coordination_workload(uuid),public.internship_my_workload(),
  public.internship_leadership_workload(uuid) to authenticated;
create function public.internship_cfsd_abm_report(p_program_id uuid)
returns table(id uuid,duty_assignment_id uuid,student_id uuid,student_number integer,war_name text,
  starts_at timestamptz,ends_at timestamptz,source_function text,credit_minutes integer,
  approved_minutes integer,performed_minutes integer,validation_status text,
  supervisor_name text,paper_reference text,source_matches boolean)
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.internship_can_manage() then raise exception 'Relatório restrito à administração do estágio.' using errcode='42501'; end if;
  return query select l.id,l.duty_assignment_id,l.student_id,s.student_number,s.war_name,l.starts_at,l.ends_at,
    l.source_function,l.credit_minutes,r.approved_minutes,r.calculated_minutes,r.validation_status,r.supervisor_name,
    r.paper_reference,public.internship_cfsd_abm_snapshot(l.duty_assignment_id) is not distinct from l.source_snapshot
  from public.internship_cfsd_abm_links l join public.internship_cfsd_activities a on a.id=l.activity_id
  join public.students s on s.id=l.student_id
  left join public.internship_cfsd_abm_executions r on r.link_id=l.id
    and not exists(select 1 from public.internship_cfsd_abm_executions child where child.revision_of_id=r.id)
  where a.program_id=p_program_id and l.status='confirmado' order by l.starts_at,s.student_number,l.id;
end;
$$;
revoke all on function public.internship_cfsd_abm_report(uuid) from public,anon;
grant execute on function public.internship_cfsd_abm_report(uuid) to authenticated;
create function public.internship_cfsd_t5_guard_turn() returns trigger
language plpgsql security definer set search_path=public as $$
declare sh public.internship_shifts; local_start timestamp; expected_end timestamptz;
begin
  if not exists(select 1 from public.internship_cfsd_t5_authorizations where activity_id=new.activity_id) then return new; end if;
  select * into sh from public.internship_shifts where id=new.id;
  local_start:=sh.starts_at at time zone 'America/Belem';
  expected_end:=((local_start::date+1)+time '06:00') at time zone 'America/Belem';
  if local_start::date not between date '2026-10-26' and date '2026-10-30'
    or local_start::time not in (time '06:00',time '18:00') or sh.ends_at<>expected_end then
    raise exception 'A autorização T5 de 12h abrange serviços de 26 a 30/10, iniciados às 06h ou 18h, até as 06h seguintes.' using errcode='23514'; end if;
  return new;
end;
$$;
revoke all on function public.internship_cfsd_t5_guard_turn() from public,anon,authenticated;
create trigger zzz_cfsd_t5_turn_window before insert on public.internship_cfsd_turns
  for each row execute function public.internship_cfsd_t5_guard_turn();
notify pgrst,'reload schema';
