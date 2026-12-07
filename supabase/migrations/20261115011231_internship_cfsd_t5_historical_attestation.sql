-- Registro histórico expressamente atestado pela Coordenação. Não muda a regra
-- de descanso das novas escalas e não altera o USB usado como fonte.
create table public.internship_cfsd_t5_historical_attestations (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.internship_cfsd_t5_authorizations(activity_id),
  student_id uuid not null references public.students(id),
  prior_assignment_id uuid not null unique references public.internship_assignments(id),
  starts_at timestamptz not null default '2026-10-27 18:00:00-03',
  ends_at timestamptz not null default '2026-10-28 06:00:00-03',
  source_hash text not null check(source_hash ~ '^[a-f0-9]{32}$'),
  supervisor_name text not null check(length(btrim(supervisor_name)) between 3 and 120),
  paper_reference text not null check(length(btrim(paper_reference)) between 5 and 200),
  reason text not null check(length(btrim(reason)) between 20 and 500),
  request_id uuid not null unique,
  request_payload jsonb not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(activity_id,student_id,starts_at,ends_at),
  check(starts_at=timestamptz '2026-10-27 18:00:00-03'
    and ends_at=timestamptz '2026-10-28 06:00:00-03')
);
create index cfsd_t5_historical_attestations_student
  on public.internship_cfsd_t5_historical_attestations(student_id);
alter table public.internship_cfsd_t5_historical_attestations enable row level security;
revoke all on public.internship_cfsd_t5_historical_attestations from public,anon,authenticated;
grant select,insert on public.internship_cfsd_t5_historical_attestations to authenticated;
create policy cfsd_t5_history_coord on public.internship_cfsd_t5_historical_attestations
  for all to authenticated using(public.internship_cfsd_can_manage())
  with check(public.internship_cfsd_can_manage());

-- Hash do compromisso USB e da execução vigente; nenhuma escrita na fonte.
create function public.internship_cfsd_t5_history_source_hash(p_assignment_id uuid)
returns text language sql stable security definer set search_path=public set timezone='UTC' as $$
  select md5(jsonb_build_object('assignment',to_jsonb(a),'shift',to_jsonb(sh),
    'execution',to_jsonb(r),'activity',t.code)::text)
  from public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id
  join public.internship_activity_types t on t.id=sh.activity_type_id
  join public.internship_execution_records r on r.assignment_id=a.id
    and not exists(select 1 from public.internship_execution_records child where child.revision_of_id=r.id)
  where a.id=p_assignment_id and a.status='prevista' and sh.status='publicado'
    and t.code='usb' and r.validation_status='homologado' and r.approved_minutes>0;
$$;
revoke all on function public.internship_cfsd_t5_history_source_hash(uuid) from public,anon,authenticated;

create function public.internship_cfsd_t5_history_guard() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if tg_op<>'INSERT' then
    raise exception 'Preserve o atesto histórico e sua auditoria.' using errcode='23514'; end if;
  if not public.internship_cfsd_can_manage() or new.created_by is distinct from auth.uid() then
    raise exception 'Somente a Coordenação atesta o registro histórico.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtext(new.student_id::text));
  perform 1 from public.internship_assignments where id=new.prior_assignment_id for share;
  perform 1 from public.internship_shifts where id=(select shift_id from public.internship_assignments
    where id=new.prior_assignment_id) for share;
  perform 1 from public.internship_execution_records where assignment_id=new.prior_assignment_id for share;
  if new.source_hash is distinct from public.internship_cfsd_t5_history_source_hash(new.prior_assignment_id) then
    raise exception 'O USB ou sua homologação mudou. Confira a fonte histórica.' using errcode='40001'; end if;
  if new.ends_at>now() or not exists(
    select 1 from public.internship_cfsd_t5_authorizations h
    join public.internship_cfsd_activities a on a.id=h.activity_id
    join public.internship_programs p on p.id=a.program_id and p.status='publicado'
    join public.internship_operation_plans plan on plan.id=a.id
    join public.students s on s.id=new.student_id and s.class_id=p.class_id
      and s.deleted_at is null and s.course_status='matriculado'
    join public.internship_assignments prior on prior.id=new.prior_assignment_id and prior.student_id=s.id
    join public.internship_shifts sh on sh.id=prior.shift_id and sh.program_id=p.id
    where h.activity_id=new.activity_id and a.supported_class='CFSD 2026.3'
      and btrim(new.supervisor_name)=plan.officer_name
      and sh.starts_at=timestamptz '2026-10-26 18:00:00-03'
      and sh.ends_at=timestamptz '2026-10-27 06:00:00-03'
      and new.starts_at-sh.ends_at=interval '12 hours'
  ) then raise exception 'O atesto histórico abrange somente o apoio T5 de 27/10, após USB homologado, sem sobreposição.' using errcode='23514'; end if;
  new.created_at:=now();
  return new;
end;
$$;
revoke all on function public.internship_cfsd_t5_history_guard() from public,anon,authenticated;
create trigger cfsd_t5_history_guard before insert or update or delete
  on public.internship_cfsd_t5_historical_attestations
  for each row execute function public.internship_cfsd_t5_history_guard();
create trigger cfsd_t5_history_audit after insert
  on public.internship_cfsd_t5_historical_attestations
  for each row execute function public.internship_audit_change();

create function public.internship_cfsd_t5_attest_history(
  p_activity_id uuid,p_request_id uuid,p_student_id uuid,p_prior_assignment_id uuid,
  p_source_hash text,p_supervisor_name text,p_paper_reference text,p_reason text,p_confirmed boolean
) returns uuid language plpgsql security invoker set search_path=public as $$
declare payload jsonb; previous public.internship_cfsd_t5_historical_attestations; result uuid;
begin
  if not public.internship_cfsd_can_manage() then
    raise exception 'Somente a Coordenação registra o atesto histórico.' using errcode='42501'; end if;
  if p_confirmed is distinct from true or p_request_id is null then
    raise exception 'Confirme o cumprimento histórico e a preservação do USB.' using errcode='23514'; end if;
  payload:=jsonb_build_object('activity',p_activity_id,'student',p_student_id,'prior',p_prior_assignment_id,
    'sourceHash',p_source_hash,'supervisor',btrim(p_supervisor_name),'paper',btrim(p_paper_reference),'reason',btrim(p_reason));
  perform pg_advisory_xact_lock(hashtext('cfsd-history:'||p_request_id::text));
  select * into previous from public.internship_cfsd_t5_historical_attestations where request_id=p_request_id;
  if found then
    if previous.request_payload<>payload then raise exception 'Solicitação reutilizada com outros dados.' using errcode='40001'; end if;
    return previous.id;
  end if;
  insert into public.internship_cfsd_t5_historical_attestations(activity_id,student_id,prior_assignment_id,
    source_hash,supervisor_name,paper_reference,reason,request_id,request_payload,created_by)
  values(p_activity_id,p_student_id,p_prior_assignment_id,p_source_hash,btrim(p_supervisor_name),
    btrim(p_paper_reference),btrim(p_reason),p_request_id,payload,auth.uid()) returning id into result;
  return result;
end;
$$;
revoke all on function public.internship_cfsd_t5_attest_history(uuid,uuid,uuid,uuid,text,text,text,text,boolean)
  from public,anon;
grant execute on function public.internship_cfsd_t5_attest_history(uuid,uuid,uuid,uuid,text,text,text,text,boolean)
  to authenticated;

-- Apenas o par explicitamente atestado deixa de bloquear a transcrição histórica.
-- Sobreposição, outros intervalos, ABM, impedimentos, QTS, aniversário e frequência
-- de descansos continuam nas mesmas guardas, inclusive para o mesmo cadete.
create function public.internship_cfsd_t5_history_rest_allowed(
  p_student_id uuid,p_shift_id uuid,p_prior_assignment_id uuid
) returns boolean language sql stable security definer set search_path=public as $$
  select exists(
    select 1 from public.internship_cfsd_t5_historical_attestations h
    join public.internship_shifts sh on sh.id=p_shift_id and sh.operation_plan_id=h.activity_id
      and sh.starts_at=h.starts_at and sh.ends_at=h.ends_at and sh.ends_at<=now()
    join public.internship_cfsd_turns turn on turn.id=sh.id and turn.activity_id=h.activity_id
    join public.internship_cfsd_activities a on a.id=h.activity_id and a.program_id=sh.program_id
      and a.activity_type_id=sh.activity_type_id and a.site_id=sh.site_id and a.resource_id=sh.resource_id
    join public.internship_cfsd_t5_authorizations authz on authz.activity_id=a.id
    where h.student_id=p_student_id and h.prior_assignment_id=p_prior_assignment_id
      and h.source_hash=public.internship_cfsd_t5_history_source_hash(p_prior_assignment_id)
  );
$$;
revoke all on function public.internship_cfsd_t5_history_rest_allowed(uuid,uuid,uuid)
  from public,anon,authenticated;

do $migration$
declare definition text; needle text;
begin
  definition:=pg_get_functiondef('public.internship_check_assignment(uuid,uuid,uuid,text)'::regprocedure);
  needle:=$needle$      and sh.starts_at < v_shift.ends_at + interval '24 hours'
      and sh.ends_at > v_shift.starts_at - interval '24 hours'$needle$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then
    raise exception 'A guarda de descanso mudou. Revise antes de aplicar o atesto histórico.'; end if;
  execute replace(definition,needle,needle||E'\n      and not public.internship_cfsd_t5_history_rest_allowed(p_student_id,p_shift_id,a.id)');
end;
$migration$;
notify pgrst,'reload schema';
