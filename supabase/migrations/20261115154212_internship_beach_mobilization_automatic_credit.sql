-- Standing authorization for beach hours; published shifts and original points stay intact.
create schema if not exists internship_private;
revoke all on schema internship_private from public, anon, authenticated, service_role;

create table public.internship_beach_credit_authorizations (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null unique references public.internship_programs(id),
  effective_on date not null,
  mobilization_minutes integer not null default 30 check(mobilization_minutes=30),
  demobilization_minutes integer not null default 30 check(demobilization_minutes=30),
  active boolean not null default true,
  reference text not null check(length(btrim(reference)) between 20 and 500),
  authorized_by uuid not null references auth.users(id),
  authorized_at timestamptz not null default now(),
  request_id uuid not null unique
);
alter table public.internship_beach_credit_authorizations enable row level security;
revoke all on public.internship_beach_credit_authorizations from public,anon,authenticated,service_role;
grant select,insert,update on public.internship_beach_credit_authorizations to authenticated;
create policy beach_credit_read on public.internship_beach_credit_authorizations
  for select to authenticated using(public.internship_can_manage());
create policy beach_credit_insert on public.internship_beach_credit_authorizations
  for insert to authenticated with check(public.internship_has_role(array['coordenacao']) and authorized_by=auth.uid());
create policy beach_credit_update on public.internship_beach_credit_authorizations
  for update to authenticated using(public.internship_has_role(array['coordenacao']))
  with check(public.internship_has_role(array['coordenacao']));

create function internship_private.guard_beach_authorization() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
  if not public.internship_has_role(array['coordenacao']) then
    raise exception 'Somente a Coordenação autoriza a regra de praia.' using errcode='42501'; end if;
  if tg_op='UPDATE' then
    if (to_jsonb(new)-'active') is distinct from (to_jsonb(old)-'active') then
      raise exception 'Preserve a autorização; somente sua ativação pode mudar.' using errcode='23514'; end if;
  else
    if new.authorized_by is distinct from auth.uid() or not exists(
      select 1 from public.internship_programs p where p.id=new.program_id and p.status='publicado'
        and new.effective_on between p.starts_on and p.ends_on
    ) then raise exception 'Confira programa, vigência e autoridade.' using errcode='23514'; end if;
    new.authorized_at:=now();
  end if;
  return new;
end;
$$;
revoke all on function internship_private.guard_beach_authorization() from public,anon,authenticated,service_role;
create trigger beach_authorization_guard before insert or update on public.internship_beach_credit_authorizations
  for each row execute function internship_private.guard_beach_authorization();
create trigger beach_authorization_audit after insert or update on public.internship_beach_credit_authorizations
  for each row execute function public.internship_audit_change();

create table internship_private.beach_credit_applications (
  assignment_id uuid primary key references public.internship_assignments(id),
  program_id uuid not null references public.internship_beach_credit_authorizations(program_id),
  record_id uuid not null unique references public.internship_execution_records(id),
  previous_record_id uuid references public.internship_execution_records(id),
  mode text not null check(mode in ('historical_correction','automatic')),
  evaluation_id uuid references public.internship_evaluations(id),
  entry_point_id uuid references public.internship_attendance_points(id),
  exit_point_id uuid references public.internship_attendance_points(id),
  request_id uuid,
  authorized_by uuid not null references auth.users(id),
  applied_at timestamptz not null default now()
);
alter table internship_private.beach_credit_applications enable row level security;
revoke all on internship_private.beach_credit_applications from public,anon,authenticated,service_role;
create policy beach_applications_owner on internship_private.beach_credit_applications
  for all to postgres using(true) with check(true);

create function public.internship_authorize_beach_automatic(
  p_program_id uuid,p_effective_on date,p_reference text,p_request_id uuid
) returns uuid language plpgsql security invoker set search_path=pg_catalog,public as $$
declare existing public.internship_beach_credit_authorizations;
begin
  if not public.internship_has_role(array['coordenacao']) then
    raise exception 'Somente a Coordenação autoriza a regra de praia.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtext('beach-rule:'||p_program_id::text));
  select * into existing from public.internship_beach_credit_authorizations where program_id=p_program_id;
  if found then
    if existing.request_id is distinct from p_request_id or existing.effective_on is distinct from p_effective_on
      or existing.reference is distinct from btrim(p_reference) then
      raise exception 'Já existe outra autorização de praia para este programa.' using errcode='40001'; end if;
    return existing.program_id;
  end if;
  insert into public.internship_beach_credit_authorizations(program_id,effective_on,reference,authorized_by,request_id)
    values(p_program_id,p_effective_on,btrim(p_reference),auth.uid(),p_request_id);
  return p_program_id;
end;
$$;
revoke all on function public.internship_authorize_beach_automatic(uuid,date,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.internship_authorize_beach_automatic(uuid,date,text,uuid) to authenticated;

-- A correction is an append-only revision, tied to the expected current record.
create function public.internship_correct_beach_mobilization(
  p_program_id uuid,p_request_id uuid,p_expected jsonb
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,internship_private as $$
declare item jsonb; a public.internship_assignments; sh public.internship_shifts;
  current_record public.internship_execution_records; receipt internship_private.beach_credit_applications;
  rule public.internship_beach_credit_authorizations; new_record uuid; changed integer:=0; reused integer:=0;
  reason constant text:='Por determinação da Coordenação: 1 (uma) hora adicional por mobilização e desmobilização, sendo 30 minutos antes e 30 minutos depois do serviço de praia.';
begin
  if auth.uid() is null or not public.internship_has_role(array['coordenacao']) then
    raise exception 'Somente a Coordenação corrige as homologações de praia.' using errcode='42501'; end if;
  if p_request_id is null or jsonb_typeof(p_expected) is distinct from 'array'
    or jsonb_array_length(p_expected) not between 1 and 100
    or (select count(distinct x->>'assignmentId') from jsonb_array_elements(p_expected) x)<>jsonb_array_length(p_expected) then
    raise exception 'Informe participações distintas e suas versões conferidas.' using errcode='23514'; end if;
  select * into rule from public.internship_beach_credit_authorizations where program_id=p_program_id and active for share;
  if not found then raise exception 'Regra de praia não autorizada.' using errcode='23514'; end if;
  for item in select x from jsonb_array_elements(p_expected) x order by x->>'assignmentId' loop
    select * into a from public.internship_assignments where id=(item->>'assignmentId')::uuid for update;
    select * into sh from public.internship_shifts where id=a.shift_id for share;
    if a.status is distinct from 'prevista' or sh.status is distinct from 'publicado' or sh.program_id<>p_program_id
      or sh.planned_minutes<>480 or not exists(select 1 from public.internship_activity_types t
        where t.id=sh.activity_type_id and t.code='guarda_vida') then
      raise exception 'A participação de praia ou sua escala mudou.' using errcode='40001'; end if;
    select * into receipt from internship_private.beach_credit_applications where assignment_id=a.id;
    if found then
      if receipt.request_id is distinct from p_request_id or receipt.previous_record_id is distinct from (item->>'recordId')::uuid
        or receipt.mode<>'historical_correction' then
        raise exception 'Participação já conciliada por outra solicitação.' using errcode='40001'; end if;
      reused:=reused+1; continue;
    end if;
    select r.* into current_record from public.internship_execution_records r where r.assignment_id=a.id
      and not exists(select 1 from public.internship_execution_records child where child.revision_of_id=r.id) for update;
    if current_record.id is distinct from (item->>'recordId')::uuid or current_record.validation_status is distinct from 'homologado'
      or current_record.attendance_status is distinct from 'integral' or current_record.approved_minutes<>480
      or current_record.calculated_minutes<>480 or current_record.actual_starts_at is distinct from sh.starts_at
      or current_record.actual_ends_at is distinct from sh.ends_at
      or nullif(btrim(current_record.decision_reason),'') is not null
      or nullif(btrim(current_record.occurrence_reason),'') is not null then
      raise exception 'A versão homologada mudou; refaça a conferência.' using errcode='40001'; end if;
    new_record:=public.internship_homologate_execution(a.id,'integral',current_record.actual_starts_at-interval '30 minutes',
      current_record.actual_ends_at+interval '30 minutes',540,current_record.supervisor_name,current_record.paper_reference,
      reason,true,reason);
    insert into internship_private.beach_credit_applications(assignment_id,program_id,record_id,previous_record_id,mode,request_id,authorized_by)
      values(a.id,p_program_id,new_record,current_record.id,'historical_correction',p_request_id,auth.uid());
    insert into public.audit_logs(actor_id,actor_role,entity,entity_id,action,before_data,after_data,reason)
      values(auth.uid(),public.current_role(),'internship_beach_credit_correction',new_record,'insert',
        to_jsonb(current_record),jsonb_build_object('assignmentId',a.id,'recordId',new_record,'revisionOf',current_record.id,'approvedMinutes',540,'requestId',p_request_id),reason);
    changed:=changed+1;
  end loop;
  return jsonb_build_object('corrected',changed,'alreadyApplied',reused,'addedMinutes',changed*60);
end;
$$;
revoke all on function public.internship_correct_beach_mobilization(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.internship_correct_beach_mobilization(uuid,uuid,jsonb) to authenticated;

create function internship_private.beach_instruction_conflict(p_program_id uuid,p_start timestamptz,p_end timestamptz)
returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
  select exists(select 1 from public.internship_instruction_blocks b where b.program_id=p_program_id and b.active
    and b.starts_at<p_end and b.ends_at>p_start)
  or exists(select 1 from public.qts_activities q
    join public.schedule_documents d on d.id=q.document_id
    join public.internship_programs p on p.id=p_program_id and p.class_id=d.class_id
    where d.publication_status='published' and d.processing_status is distinct from 'superseded'
      and not q.is_break and q.activity_date between (p_start at time zone p.timezone)::date and (p_end at time zone p.timezone)::date
      and (q.starts_at is null or q.ends_at is null or
        ((q.activity_date+q.starts_at) at time zone p.timezone)<p_end and
        ((q.activity_date+q.ends_at) at time zone p.timezone)>p_start))
$$;
revoke all on function internship_private.beach_instruction_conflict(uuid,timestamptz,timestamptz) from public,anon,authenticated,service_role;

-- Only the database scheduler/owner can run this worker. It does not impersonate a user's JWT.
create function internship_private.process_beach_credits() returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public,internship_private as $$
declare candidate record; a public.internship_assignments; sh public.internship_shifts;
  rule public.internship_beach_credit_authorizations; e public.internship_evaluations;
  entry public.internship_attendance_points; departure public.internship_attendance_points;
  new_record uuid; applied integer:=0; skipped integer:=0;
  reason constant text:='Por determinação da Coordenação: 1 (uma) hora adicional por mobilização e desmobilização, sendo 30 minutos antes e 30 minutos depois do serviço de praia.';
begin
  if auth.uid() is not null then raise exception 'Rotina interna do agendador.' using errcode='42501'; end if;
  if not pg_try_advisory_xact_lock(hashtext('internship-beach-auto-credit')) then
    return jsonb_build_object('applied',0,'busy',true); end if;
  for candidate in
    select a0.id from public.internship_assignments a0
    join public.internship_shifts s on s.id=a0.shift_id
    join public.internship_activity_types t on t.id=s.activity_type_id and t.code='guarda_vida'
    join public.internship_beach_credit_authorizations r on r.program_id=s.program_id and r.active
    join public.internship_programs p on p.id=s.program_id and p.status='publicado'
    where a0.status='prevista' and s.status='publicado' and s.planned_minutes=480
      and (s.starts_at at time zone p.timezone)::date>=r.effective_on and s.ends_at+interval '30 minutes'<=now()
      and not exists(select 1 from public.internship_execution_records x where x.assignment_id=a0.id)
      and not exists(select 1 from internship_private.beach_credit_applications x where x.assignment_id=a0.id)
    order by s.ends_at,a0.id
  loop
    begin
      select * into a from public.internship_assignments where id=candidate.id and status='prevista' for update skip locked;
      if not found then continue; end if;
      select * into sh from public.internship_shifts where id=a.shift_id and status='publicado' for share;
      if not found or sh.planned_minutes<>480 or sh.ends_at-sh.starts_at<>interval '8 hours'
        or sh.ends_at+interval '30 minutes'>now() then skipped:=skipped+1; continue; end if;
      perform 1 from public.internship_programs p where p.id=sh.program_id and p.status='publicado' for share;
      if not found then skipped:=skipped+1; continue; end if;
      select * into rule from public.internship_beach_credit_authorizations where program_id=sh.program_id and active for share;
      if not found or exists(select 1 from public.internship_execution_records x where x.assignment_id=a.id)
        or not exists(select 1 from public.students st join public.internship_programs p on p.class_id=st.class_id
          where st.id=a.student_id and p.id=sh.program_id and st.deleted_at is null and st.course_status='matriculado')
        or exists(select 1 from public.internship_cadet_reports r where r.assignment_id=a.id and r.report_type<>'presenca')
        or exists(select 1 from public.internship_handovers h where sh.id in (h.outgoing_shift_id,h.incoming_shift_id))
        or internship_private.beach_instruction_conflict(sh.program_id,sh.starts_at-interval '30 minutes',sh.ends_at+interval '30 minutes') then
        skipped:=skipped+1; continue; end if;
      select * into entry from public.internship_attendance_points where assignment_id=a.id and point_type='entrada' for share;
      select * into departure from public.internship_attendance_points where assignment_id=a.id and point_type='saida' for share;
      if entry.id is null or departure.id is null or entry.student_id<>a.student_id or departure.student_id<>a.student_id
        or entry.recorded_at>sh.starts_at or departure.recorded_at<sh.ends_at
        or entry.recorded_at<sh.starts_at-interval '4 hours' or departure.recorded_at>sh.ends_at+interval '4 hours'
        or entry.location_status in ('fora','impreciso') or departure.location_status in ('fora','impreciso') then
        skipped:=skipped+1; continue; end if;
      select * into e from public.internship_evaluations where assignment_id=a.id order by version desc limit 1 for share;
      if e.id is null or e.status not in ('respondida','liberada') or e.incident is distinct from false
        or e.submitted_at is null or length(btrim(coalesce(e.evaluator_name,'')))<3
        or e.context is distinct from public.internship_evaluation_context(a.id) then
        skipped:=skipped+1; continue; end if;
      insert into public.internship_execution_records(assignment_id,validation_status,attendance_status,
        actual_starts_at,actual_ends_at,approved_minutes,supervisor_name,paper_reference,occurrence_reason,
        occurrence_justified,decision_reason,entered_by,validated_by,validated_at)
      values(a.id,'homologado','integral',sh.starts_at-interval '30 minutes',sh.ends_at+interval '30 minutes',540,
        e.evaluator_name,'Avaliação '||e.id::text||' · versão '||e.version||' · homologação automática de praia',
        reason,true,reason||' Homologação automática com pontos de entrada/saída e avaliação do oficial. Autorização: '||rule.reference,
        rule.authorized_by,rule.authorized_by,now()) returning id into new_record;
      insert into internship_private.beach_credit_applications(assignment_id,program_id,record_id,mode,evaluation_id,entry_point_id,exit_point_id,authorized_by)
        values(a.id,sh.program_id,new_record,'automatic',e.id,entry.id,departure.id,rule.authorized_by);
      insert into public.audit_logs(actor_id,actor_role,entity,entity_id,action,before_data,after_data,reason)
        values(rule.authorized_by,'coordenacao','internship_beach_automatic_credit',new_record,'insert',null,
          jsonb_build_object('assignmentId',a.id,'evaluationId',e.id,'entryPointId',entry.id,'exitPointId',departure.id,'approvedMinutes',540,'authorizationProgram',rule.program_id),
          'Homologação automática sob autorização permanente da Coordenação; sem interação manual.');
      applied:=applied+1;
    exception when unique_violation then
      skipped:=skipped+1;
    end;
  end loop;
  return jsonb_build_object('applied',applied,'skipped',skipped);
end;
$$;
revoke all on function internship_private.process_beach_credits() from public,anon,authenticated,service_role;

-- A normal manual full-service submission also receives the standing bonus once.
-- Explicit corrections, absences, dispensations, partial days and reported incidents are preserved.
create function internship_private.normalize_beach_execution() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,internship_private as $$
declare sh public.internship_shifts; reason constant text:='Por determinação da Coordenação: 1 (uma) hora adicional por mobilização e desmobilização, sendo 30 minutos antes e 30 minutos depois do serviço de praia.';
begin
  if new.validation_status<>'homologado' or new.attendance_status<>'integral' or new.approved_minutes<>480
    or new.revision_of_id is not null or nullif(btrim(new.decision_reason),'') is not null
    or nullif(btrim(new.occurrence_reason),'') is not null then return new; end if;
  select s.* into sh from public.internship_shifts s join public.internship_assignments a on a.shift_id=s.id
    join public.internship_activity_types t on t.id=s.activity_type_id and t.code='guarda_vida'
    join public.internship_programs p on p.id=s.program_id
    join public.internship_beach_credit_authorizations rule on rule.program_id=s.program_id and rule.active
    where a.id=new.assignment_id and s.planned_minutes=480 and (s.starts_at at time zone p.timezone)::date>=rule.effective_on;
  if sh.id is null or new.actual_starts_at is distinct from sh.starts_at or new.actual_ends_at is distinct from sh.ends_at
    or sh.ends_at+interval '30 minutes'>now()
    or exists(select 1 from public.internship_cadet_reports r where r.assignment_id=new.assignment_id and r.report_type<>'presenca')
    or exists(select 1 from public.internship_handovers h where sh.id in (h.outgoing_shift_id,h.incoming_shift_id))
    or internship_private.beach_instruction_conflict(sh.program_id,sh.starts_at-interval '30 minutes',sh.ends_at+interval '30 minutes') then return new; end if;
  new.actual_starts_at:=sh.starts_at-interval '30 minutes';
  new.actual_ends_at:=sh.ends_at+interval '30 minutes';
  new.approved_minutes:=540; new.occurrence_reason:=reason; new.occurrence_justified:=true; new.decision_reason:=reason;
  return new;
end;
$$;
revoke all on function internship_private.normalize_beach_execution() from public,anon,authenticated,service_role;
create trigger aa_beach_execution_bonus before insert on public.internship_execution_records
  for each row execute function internship_private.normalize_beach_execution();

-- No credits or rules are created by DDL; activation and the reviewed correction are separate audited actions.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
select cron.schedule('internship-beach-auto-credit','*/5 * * * *','select internship_private.process_beach_credits();');
notify pgrst,'reload schema';
