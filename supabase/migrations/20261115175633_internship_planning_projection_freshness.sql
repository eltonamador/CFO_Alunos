-- Estimates and operational limits affect only new planning. No schedules or hours are backfilled.
create schema if not exists internship_private;
revoke all on schema internship_private from public,anon,authenticated,service_role;

create table public.internship_modality_limits (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.internship_programs(id),
  student_id uuid not null references public.students(id),
  starts_on date not null,
  ends_on date check(ends_on is null or ends_on>=starts_on),
  blocked_activity_codes text[] not null default '{}',
  blocked_site_types text[] not null default '{}',
  priority_activity_codes text[] not null default '{}',
  active boolean not null default true,
  reason text not null check(length(btrim(reason)) between 10 and 500),
  request_id uuid not null unique,
  registered_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(cardinality(blocked_activity_codes)+cardinality(blocked_site_types)+cardinality(priority_activity_codes)>0),
  check(not (blocked_activity_codes && priority_activity_codes))
);
create index internship_modality_limits_scope on public.internship_modality_limits(program_id,student_id,starts_on) where active;
alter table public.internship_modality_limits enable row level security;
revoke all on public.internship_modality_limits from public,anon,authenticated,service_role;
grant select,insert,update on public.internship_modality_limits to authenticated;
create policy modality_limits_coordination on public.internship_modality_limits for all to authenticated
  using(exists(select 1 from public.profiles where id=auth.uid() and active and role='coordenacao'))
  with check(exists(select 1 from public.profiles where id=auth.uid() and active and role='coordenacao'));

create function internship_private.guard_modality_limit() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and active and role='coordenacao') then
    raise exception 'Somente a Coordenação altera a restrição operacional.' using errcode='42501'; end if;
  if tg_op='UPDATE' and (new.id,new.program_id,new.student_id,new.request_id,new.registered_by,new.created_at)
    is distinct from (old.id,old.program_id,old.student_id,old.request_id,old.registered_by,old.created_at) then
    raise exception 'Preserve a identidade e a origem da restrição.' using errcode='23514'; end if;
  if not exists(select 1 from public.students s join public.internship_programs p on p.class_id=s.class_id
    where s.id=new.student_id and p.id=new.program_id and s.deleted_at is null and s.course_status='matriculado')
    or (tg_op='INSERT' and new.registered_by is distinct from auth.uid()) then
    raise exception 'Confira o cadete e a origem da determinação.' using errcode='23514'; end if;
  if exists(select 1 from unnest(new.blocked_activity_codes||new.priority_activity_codes) x
    where not exists(select 1 from public.internship_activity_types t where t.program_id=new.program_id and t.code=x))
    or not new.blocked_site_types <@ array['gbm','praia','abm']::text[] then
    raise exception 'Modalidade ou local indisponível.' using errcode='23514'; end if;
  new.updated_at:=now(); return new;
end;
$$;
revoke all on function internship_private.guard_modality_limit() from public,anon,authenticated,service_role;
create trigger modality_limit_guard before insert or update on public.internship_modality_limits
 for each row execute function internship_private.guard_modality_limit();

create function internship_private.audit_modality_limit() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
  insert into public.audit_logs(actor_id,actor_role,entity,entity_id,action,before_data,after_data,reason)
    values(auth.uid(),public.current_role(),'internship_modality_limits',new.id,lower(tg_op),
      case when tg_op='UPDATE' then to_jsonb(old) else null end,to_jsonb(new),new.reason);
  return new;
end;
$$;
revoke all on function internship_private.audit_modality_limit() from public,anon,authenticated,service_role;
create trigger modality_limit_audit after insert or update on public.internship_modality_limits
 for each row execute function internship_private.audit_modality_limit();

create function public.internship_set_modality_limit(p_program_id uuid,p_student_id uuid,p_starts_on date,
 p_ends_on date,p_blocked_activity_codes text[],p_blocked_site_types text[],p_priority_activity_codes text[],
 p_reason text,p_request_id uuid) returns uuid
language plpgsql security invoker set search_path=pg_catalog,public as $$
declare previous public.internship_modality_limits; result uuid;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and active and role='coordenacao') then
    raise exception 'Somente a Coordenação registra restrições.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtext('modality-limit:'||p_request_id::text));
  select * into previous from public.internship_modality_limits where request_id=p_request_id;
  if found then
    if (previous.program_id,previous.student_id,previous.starts_on,previous.ends_on,previous.blocked_activity_codes,
      previous.blocked_site_types,previous.priority_activity_codes,previous.reason)
      is distinct from (p_program_id,p_student_id,p_starts_on,p_ends_on,p_blocked_activity_codes,
      p_blocked_site_types,p_priority_activity_codes,btrim(p_reason)) then
      raise exception 'Esta determinação já foi registrada com outros dados.' using errcode='23514'; end if;
    return previous.id;
  end if;
  insert into public.internship_modality_limits(program_id,student_id,starts_on,ends_on,blocked_activity_codes,
    blocked_site_types,priority_activity_codes,reason,request_id,registered_by)
    values(p_program_id,p_student_id,p_starts_on,p_ends_on,p_blocked_activity_codes,p_blocked_site_types,
      p_priority_activity_codes,btrim(p_reason),p_request_id,auth.uid()) returning id into result;
  return result;
end;
$$;
revoke all on function public.internship_set_modality_limit(uuid,uuid,date,date,text[],text[],text[],text,uuid) from public,anon,service_role;
grant execute on function public.internship_set_modality_limit(uuid,uuid,date,date,text[],text[],text[],text,uuid) to authenticated;

-- Ending the temporary direction is explicit and audited; historical schedules stay intact.
create function public.internship_end_modality_limit(p_limit_id uuid,p_reason text) returns uuid
language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and active and role='coordenacao') then
    raise exception 'Somente a Coordenação encerra restrições.' using errcode='42501'; end if;
  if p_reason is null or length(btrim(p_reason)) not between 10 and 500 then
    raise exception 'Informe a determinação de encerramento.' using errcode='23514'; end if;
  perform 1 from public.internship_modality_limits where id=p_limit_id for update;
  if not found then raise exception 'Restrição não encontrada.' using errcode='23514'; end if;
  update public.internship_modality_limits set active=false,reason=btrim(p_reason) where id=p_limit_id and active;
  return p_limit_id;
end;
$$;
revoke all on function public.internship_end_modality_limit(uuid,text) from public,anon,service_role;
grant execute on function public.internship_end_modality_limit(uuid,text) to authenticated;

-- A shared lock lets unrelated writers coexist. A writer that already holds row
-- locks never waits on a publication's exclusive lock, avoiding reversed lock order.
create function internship_private.planning_write_lock() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $$
begin
  if not pg_try_advisory_xact_lock_shared(707426,20261115) then
    raise exception 'Há uma publicação em andamento. Tente salvar novamente em instantes.' using errcode='40001';
  end if;
  return null;
end;
$$;
revoke all on function internship_private.planning_write_lock() from public,anon,authenticated,service_role;
do $$ declare name text; begin
  foreach name in array array['internship_programs','students','internship_shifts','internship_assignments',
    'internship_execution_records','internship_cfsd_activities','internship_cfsd_turns',
    'internship_cfsd_abm_links','internship_cfsd_abm_executions','internship_beach_credit_authorizations',
    'internship_modality_limits','internship_student_blackouts','duty_rosters','duty_assignments',
    'duty_permanence_services','duty_impediments','internship_instruction_blocks','internship_sites',
    'internship_resources','internship_shift_templates','internship_lifeguard_windows',
    'internship_evaluations','internship_score_reviews','internship_score_conversions',
    'internship_activity_types','internship_operation_plans','schedule_assignments','schedule_documents'] loop
    if to_regclass('public.'||name) is not null then
      execute format('create trigger planning_write_lock before insert or update or delete on public.%I for each statement execute function internship_private.planning_write_lock()',name);
    end if;
  end loop;
end $$;

create function internship_private.planning_fingerprint(p_program_id uuid) returns text
language sql stable security invoker set search_path=pg_catalog,public as $$
  select encode(sha256(convert_to(jsonb_build_object(
    'version',1,
    'program',(select to_jsonb(p) from public.internship_programs p where p.id=p_program_id),
    'cadets',(select jsonb_agg(jsonb_build_array(s.id,s.student_number,s.course_status,s.deleted_at,s.birth_date) order by s.id)
      from public.students s join public.internship_programs p on p.class_id=s.class_id where p.id=p_program_id),
    'shifts',(select jsonb_agg(to_jsonb(sh)||jsonb_build_object('future',sh.starts_at>now()) order by sh.id)
      from public.internship_shifts sh where sh.program_id=p_program_id),
    'activities',(select jsonb_agg(to_jsonb(t) order by t.id) from public.internship_activity_types t where t.program_id=p_program_id),
    'plans',(select jsonb_agg(to_jsonb(p) order by p.id) from public.internship_operation_plans p where p.program_id=p_program_id),
    'assignments',(select jsonb_agg(to_jsonb(a) order by a.id) from public.internship_assignments a
      join public.internship_shifts sh on sh.id=a.shift_id where sh.program_id=p_program_id),
    'records',(select jsonb_agg(to_jsonb(r) order by r.id) from public.internship_execution_records r
      join public.internship_assignments a on a.id=r.assignment_id join public.internship_shifts sh on sh.id=a.shift_id where sh.program_id=p_program_id),
    'cfsdActivities',(select jsonb_agg(to_jsonb(a) order by a.id) from public.internship_cfsd_activities a where a.program_id=p_program_id),
    'cfsdTurns',(select jsonb_agg(to_jsonb(t) order by t.id) from public.internship_cfsd_turns t
      join public.internship_shifts sh on sh.id=t.id where sh.program_id=p_program_id),
    'cfsdLinks',(select jsonb_agg(to_jsonb(l) order by l.id) from public.internship_cfsd_abm_links l
      join public.internship_cfsd_activities a on a.id=l.activity_id where a.program_id=p_program_id),
    'cfsdRecords',(select jsonb_agg(to_jsonb(r) order by r.id) from public.internship_cfsd_abm_executions r
      join public.internship_cfsd_abm_links l on l.id=r.link_id join public.internship_cfsd_activities a on a.id=l.activity_id where a.program_id=p_program_id),
    'beach',(select to_jsonb(r) from public.internship_beach_credit_authorizations r where r.program_id=p_program_id),
    'limits',(select jsonb_agg(to_jsonb(l) order by l.id) from public.internship_modality_limits l where l.program_id=p_program_id),
    'constraints',(select jsonb_agg(to_jsonb(c) order by c.kind,c.id) from public.internship_planning_constraints(p_program_id) c),
    'permanence',public.permanence_planning_context(p_program_id),
    'blackouts',(select jsonb_agg(to_jsonb(b) order by b.id) from public.internship_student_blackouts b where b.program_id=p_program_id),
    'instructions',(select jsonb_agg(to_jsonb(b) order by b.id) from public.internship_instruction_blocks b where b.program_id=p_program_id),
    'sites',(select jsonb_agg(to_jsonb(s) order by s.id) from public.internship_sites s where s.program_id=p_program_id),
    'resources',(select jsonb_agg(to_jsonb(s) order by s.id) from public.internship_resources s join public.internship_sites site on site.id=s.site_id where site.program_id=p_program_id),
    'templates',(select jsonb_agg(to_jsonb(s) order by s.id) from public.internship_shift_templates s where s.program_id=p_program_id),
    'windows',(select jsonb_agg(to_jsonb(s) order by s.shift_date) from public.internship_lifeguard_windows s where s.program_id=p_program_id),
    'coverage',(select jsonb_agg(to_jsonb(c) order by c.student_id,c.activity_code) from public.internship_planning_coverage(p_program_id) c)
  )::text,'UTF8')),'hex');
$$;
revoke all on function internship_private.planning_fingerprint(uuid) from public,anon,authenticated,service_role;

create function public.internship_planning_state(p_program_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,internship_private as $$
begin
  if auth.uid() is null or not public.internship_can_manage() then
    raise exception 'Consulta restrita à administração do estágio.' using errcode='42501'; end if;
  if not exists(select 1 from public.internship_programs where id=p_program_id and status='publicado') then
    raise exception 'Programa indisponível.' using errcode='23514'; end if;
  return jsonb_build_object('fingerprint',internship_private.planning_fingerprint(p_program_id),'asOf',now(),
    'beachRule',(select jsonb_build_object('effectiveOn',r.effective_on,'mobilizationMinutes',r.mobilization_minutes,
      'demobilizationMinutes',r.demobilization_minutes) from public.internship_beach_credit_authorizations r where r.program_id=p_program_id and r.active),
    'modalityLimits',coalesce((select jsonb_agg(jsonb_build_object('studentId',l.student_id,'startsOn',l.starts_on,
      'endsOn',l.ends_on,'blockedActivityCodes',l.blocked_activity_codes,'blockedSiteTypes',l.blocked_site_types,
      'priorityActivityCodes',l.priority_activity_codes) order by l.id) from public.internship_modality_limits l
      where l.program_id=p_program_id and l.active),'[]'::jsonb));
end;
$$;
revoke all on function public.internship_planning_state(uuid) from public,anon,service_role;
grant execute on function public.internship_planning_state(uuid) to authenticated;

create function public.internship_publish_week_checked(p_program_id uuid,p_week_start date,p_request_id uuid,
 p_lines jsonb,p_expected_fingerprint text) returns uuid[]
language plpgsql security definer set search_path=pg_catalog,public,internship_private as $$
declare previous public.internship_weekly_publications; student uuid;
begin
  if auth.uid() is null or not public.internship_can_manage() then
    raise exception 'Publicação restrita à administração do estágio.' using errcode='42501'; end if;
  -- Returning an already committed request does not republish, even after hours change.
  perform pg_advisory_xact_lock(hashtext('internship-week:'||p_request_id::text));
  select * into previous from public.internship_weekly_publications where request_id=p_request_id;
  if found then
    return public.internship_publish_week(p_program_id,p_week_start,p_request_id,p_lines);
  end if;
  perform pg_advisory_xact_lock(707426,20261115);
  -- Take the established cancellation/student locks before the publisher's program row.
  if to_regprocedure('public.internship_lock_cancellation_scope()') is not null then
    perform public.internship_lock_cancellation_scope();
  end if;
  if jsonb_typeof(p_lines)='array' then
    for student in select distinct (value->>'studentId')::uuid from jsonb_array_elements(p_lines)
      where value->>'studentId' is not null order by 1 loop
      perform pg_advisory_xact_lock(hashtext(student::text));
    end loop;
  end if;
  if p_expected_fingerprint is null or p_expected_fingerprint !~ '^[a-f0-9]{64}$'
    or p_expected_fingerprint is distinct from internship_private.planning_fingerprint(p_program_id) then
    raise exception 'A carga ou os compromissos mudaram. Gere a prévia novamente.' using errcode='P0002'; end if;
  return public.internship_publish_week(p_program_id,p_week_start,p_request_id,p_lines);
end;
$$;
revoke all on function public.internship_publish_week_checked(uuid,date,uuid,jsonb,text) from public,anon,service_role;
grant execute on function public.internship_publish_week_checked(uuid,date,uuid,jsonb,text) to authenticated;
-- Older previews cannot bypass the comparison via the previous API signature.
revoke all on function public.internship_publish_week(uuid,date,uuid,jsonb) from public,anon,authenticated,service_role;

create function internship_private.guard_assignment_modality() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
declare sh public.internship_shifts; code text; site_type text; student uuid;
begin
  if tg_table_name='internship_assignments' then
    if new.status<>'prevista' or (tg_op='UPDATE' and (new.shift_id,new.student_id,new.status) is not distinct from (old.shift_id,old.student_id,old.status)) then return new; end if;
    select * into sh from public.internship_shifts where id=new.shift_id;
    student:=new.student_id;
  else
    if new.status<>'publicado' or (new.starts_at,new.ends_at,new.site_id,new.activity_type_id,new.status)
      is not distinct from (old.starts_at,old.ends_at,old.site_id,old.activity_type_id,old.status) then return new; end if;
    sh:=new;
  end if;
  select t.code into code from public.internship_activity_types t where t.id=sh.activity_type_id;
  select s.site_type into site_type from public.internship_sites s where s.id=sh.site_id;
  if exists(select 1 from public.internship_modality_limits l where l.program_id=sh.program_id and l.active
    and l.starts_on<=((sh.ends_at-interval '1 microsecond') at time zone 'America/Belem')::date
    and (l.ends_on is null or l.ends_on>=(sh.starts_at at time zone 'America/Belem')::date)
    and (code=any(l.blocked_activity_codes) or site_type=any(l.blocked_site_types))
    and (l.student_id=student or (student is null and exists(select 1 from public.internship_assignments a
      where a.shift_id=sh.id and a.student_id=l.student_id and a.status='prevista')))) then
    raise exception 'Modalidade indisponível por determinação operacional da Coordenação.' using errcode='23514'; end if;
  return new;
end;
$$;
revoke all on function internship_private.guard_assignment_modality() from public,anon,authenticated,service_role;
create trigger modality_assignment_guard before insert or update on public.internship_assignments
 for each row execute function internship_private.guard_assignment_modality();
create trigger modality_shift_guard before update on public.internship_shifts
 for each row execute function internship_private.guard_assignment_modality();

notify pgrst,'reload schema';
