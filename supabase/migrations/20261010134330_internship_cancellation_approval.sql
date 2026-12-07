-- Cancelamento com justificativa e homologação da Coordenação.
-- A solicitação não altera a escala; a decisão homologada efetiva o lote.

create table public.internship_cancellation_requests (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.internship_programs(id) on delete restrict,
  service_kind text not null check (service_kind in ('gbm','praia')),
  reason_kind text not null check (reason_kind in ('forca_maior','outro')),
  reason text not null check (length(btrim(reason)) between 5 and 1000),
  status text not null default 'pendente' check (status in ('pendente','homologada','recusada')),
  requested_by uuid not null references auth.users(id),
  requested_at timestamptz not null default now(),
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  decision_note text,
  check ((status = 'pendente' and decided_by is null and decided_at is null)
    or (status <> 'pendente' and decided_by is not null and decided_at is not null))
);
create index internship_cancellation_requests_program
  on public.internship_cancellation_requests(program_id, requested_at desc);

create table public.internship_cancellation_request_items (
  request_id uuid not null references public.internship_cancellation_requests(id) on delete restrict,
  shift_id uuid not null references public.internship_shifts(id) on delete restrict,
  assignment_id uuid not null references public.internship_assignments(id) on delete restrict,
  expected_student_id uuid not null references public.students(id) on delete restrict,
  expected_starts_at timestamptz not null,
  expected_ends_at timestamptz not null,
  primary key (request_id, assignment_id)
);
create index internship_cancellation_items_assignment
  on public.internship_cancellation_request_items(assignment_id);

alter table public.internship_cancellation_requests enable row level security;
alter table public.internship_cancellation_request_items enable row level security;
revoke all on public.internship_cancellation_requests,
  public.internship_cancellation_request_items from public, anon, authenticated;
grant select on public.internship_cancellation_requests,
  public.internship_cancellation_request_items to authenticated;

create policy internship_cancellation_requests_read
on public.internship_cancellation_requests for select to authenticated using (
  (select auth.uid()) is not null
  and (public.internship_is_coordinator() or requested_by = (select auth.uid()))
);
create policy internship_cancellation_items_read
on public.internship_cancellation_request_items for select to authenticated using (
  exists (
    select 1 from public.internship_cancellation_requests request
    where request.id = request_id
      and (public.internship_is_coordinator() or request.requested_by = (select auth.uid()))
  )
);

create trigger internship_cancellation_requests_audit
after insert or update on public.internship_cancellation_requests
for each row execute function public.internship_audit_change();
create trigger internship_cancellation_items_audit
after insert on public.internship_cancellation_request_items
for each row execute function public.internship_audit_change();

create function public.internship_guard_cancellation_item() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('internship-change:' || new.assignment_id::text));
  if exists (
    select 1 from public.internship_change_requests change
    where change.status = 'pendente'
      and new.assignment_id in (change.assignment_id, change.other_assignment_id)
  ) or exists (
    select 1
    from public.internship_cancellation_request_items item
    join public.internship_cancellation_requests request on request.id = item.request_id
    where item.assignment_id = new.assignment_id and request.status = 'pendente'
  ) then
    raise exception 'Já existe uma alteração pendente para um dos plantões.'
      using errcode = '23505';
  end if;
  return new;
end;
$$;
revoke all on function public.internship_guard_cancellation_item()
  from public, anon, authenticated;
create trigger internship_cancellation_item_guard before insert
on public.internship_cancellation_request_items for each row
execute function public.internship_guard_cancellation_item();

create or replace function public.internship_guard_change_request() returns trigger
language plpgsql security definer set search_path = public as $$
declare assignment_id uuid;
begin
  for assignment_id in
    select distinct id from unnest(array[new.assignment_id, new.other_assignment_id]) id
    where id is not null order by id
  loop
    perform pg_advisory_xact_lock(hashtext('internship-change:' || assignment_id::text));
  end loop;
  if exists (
    select 1 from public.internship_change_requests previous
    where previous.status = 'pendente'
      and (previous.assignment_id = any(array[new.assignment_id, new.other_assignment_id])
        or previous.other_assignment_id = any(array[new.assignment_id, new.other_assignment_id]))
  ) or exists (
    select 1
    from public.internship_cancellation_request_items item
    join public.internship_cancellation_requests request on request.id = item.request_id
    where request.status = 'pendente'
      and item.assignment_id = any(array[new.assignment_id, new.other_assignment_id])
  ) then
    raise exception 'Já existe uma alteração pendente para um dos plantões.'
      using errcode = '23505';
  end if;
  return new;
end;
$$;
revoke all on function public.internship_guard_change_request()
  from public, anon, authenticated;

create function public.internship_request_cancellation_batch(
  p_program_id uuid, p_shift_ids uuid[], p_assignment_ids uuid[],
  p_reason_kind text, p_reason text, p_expected_shifts jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  request_id uuid;
  selected_shift_id uuid;
  shift_row public.internship_shifts;
  total integer := coalesce(cardinality(p_shift_ids), 0);
  actual_ids uuid[];
  expected_ids uuid[];
  selected_ids uuid[];
  program_timezone text;
  requested_service_kind text;
begin
  if not public.internship_can_manage() then
    raise exception 'Acesso restrito à administração do estágio.' using errcode = '42501';
  end if;
  if p_reason_kind not in ('forca_maior','outro')
    or length(btrim(coalesce(p_reason,''))) not between 5 and 1000
    or total not between 1 and 500
    or total <> (select count(distinct id) from unnest(p_shift_ids) id)
    or coalesce(cardinality(p_assignment_ids),0) not between 1 and 1000
    or cardinality(p_assignment_ids) <> (select count(distinct id) from unnest(p_assignment_ids) id)
    or jsonb_typeof(p_expected_shifts) is distinct from 'array'
    or jsonb_array_length(p_expected_shifts) <> total then
    raise exception 'Confira os serviços e informe a justificativa.'
      using errcode = '23514';
  end if;

  perform public.internship_lock_cancellation_scope();
  select timezone into program_timezone from public.internship_programs
    where id = p_program_id and status = 'publicado';
  if program_timezone is null then
    raise exception 'Programa publicado indisponível.' using errcode = '23514';
  end if;

  select case when site.site_type = 'praia' then 'praia' else 'gbm' end
    into requested_service_kind
  from public.internship_shifts shift
  join public.internship_sites site on site.id = shift.site_id
  where shift.id = p_shift_ids[1];
  if requested_service_kind is null or exists (
    select 1
    from public.internship_shifts shift
    join public.internship_sites site on site.id = shift.site_id
    where shift.id = any(p_shift_ids)
      and case when site.site_type = 'praia' then 'praia' else 'gbm' end
        <> requested_service_kind
  ) then
    raise exception 'Selecione somente serviços do mesmo tipo.' using errcode = '23514';
  end if;

  perform 1 from public.internship_assignments
    where shift_id = any(p_shift_ids) order by id for update;
  perform 1 from public.internship_shifts
    where id = any(p_shift_ids) order by id for update;

  select array_agg(id order by id) into selected_ids from unnest(p_shift_ids) id;
  begin
    select array_agg(snapshot.id order by snapshot.id) into expected_ids
    from jsonb_to_recordset(p_expected_shifts)
      as snapshot(id uuid, starts_at timestamptz, ends_at timestamptz);
    if expected_ids is distinct from selected_ids or exists (
      select 1
      from jsonb_to_recordset(p_expected_shifts)
        as snapshot(id uuid, starts_at timestamptz, ends_at timestamptz)
      join public.internship_shifts shift on shift.id = snapshot.id
      where shift.starts_at is distinct from snapshot.starts_at
        or shift.ends_at is distinct from snapshot.ends_at
    ) then
      raise exception 'Os horários mudaram desde a conferência. Confira novamente.'
        using errcode = '40001';
    end if;
  exception when invalid_text_representation or invalid_datetime_format
      or datetime_field_overflow or invalid_parameter_value then
    raise exception 'Confira novamente os horários dos serviços.' using errcode = '23514';
  end;

  select array_agg(assignment.id order by assignment.id) into actual_ids
  from public.internship_assignments assignment
  where assignment.shift_id = any(p_shift_ids) and assignment.status = 'prevista';
  select array_agg(id order by id) into expected_ids from unnest(p_assignment_ids) id;
  if actual_ids is distinct from expected_ids then
    raise exception 'Os cadetes da escala mudaram. Confira novamente.'
      using errcode = '40001';
  end if;

  for selected_shift_id in select id from unnest(p_shift_ids) id order by id loop
    select * into shift_row from public.internship_shifts where id = selected_shift_id;
    if shift_row.id is null or shift_row.program_id <> p_program_id
      or shift_row.status <> 'publicado'
      or not exists (
        select 1 from public.internship_activity_types activity
        join public.internship_sites site on site.id = shift_row.site_id
        where activity.id = shift_row.activity_type_id
          and ((site.site_type = 'gbm' and activity.code in ('ar','usb'))
            or (site.site_type = 'praia' and activity.code = 'guarda_vida'))
      ) then
      raise exception 'Cancele somente serviços publicados de GBM ou guarda-vida.'
        using errcode = '23514';
    end if;
    if shift_row.starts_at <= now() and not (
      p_reason_kind = 'forca_maior'
      and (shift_row.starts_at at time zone program_timezone)::date =
        (now() at time zone program_timezone)::date
    ) then
      raise exception 'Serviço iniciado exige força maior no próprio dia.'
        using errcode = '23514';
    end if;
    if exists (
      select 1 from public.internship_assignments assignment
      where assignment.shift_id = selected_shift_id and (
        exists (select 1 from public.internship_execution_records record
          where record.assignment_id = assignment.id)
        or exists (select 1 from public.internship_attendance_points point
          where point.assignment_id = assignment.id)
        or exists (select 1 from public.internship_cadet_reports report
          where report.assignment_id = assignment.id)
        or exists (select 1 from public.internship_evaluations evaluation
          where evaluation.assignment_id = assignment.id
            and evaluation.status in ('respondida','liberada','devolvida'))
      )
    ) or exists (
      select 1 from public.internship_handovers handover
      where selected_shift_id in (handover.outgoing_shift_id, handover.incoming_shift_id)
    ) then
      raise exception 'Há evidência de execução. Confira a ficha individual.'
        using errcode = '23514';
    end if;
  end loop;

  insert into public.internship_cancellation_requests(
    program_id, service_kind, reason_kind, reason, requested_by
  ) values (
    p_program_id,
    requested_service_kind,
    p_reason_kind, btrim(p_reason), auth.uid()
  ) returning id into request_id;

  insert into public.internship_cancellation_request_items(
    request_id, shift_id, assignment_id, expected_student_id,
    expected_starts_at, expected_ends_at
  )
  select request_id, assignment.shift_id, assignment.id, assignment.student_id,
    shift.starts_at, shift.ends_at
  from public.internship_assignments assignment
  join public.internship_shifts shift on shift.id = assignment.shift_id
  where assignment.id = any(p_assignment_ids);

  return request_id;
end;
$$;
revoke all on function public.internship_request_cancellation_batch(
  uuid,uuid[],uuid[],text,text,jsonb) from public, anon;
grant execute on function public.internship_request_cancellation_batch(
  uuid,uuid[],uuid[],text,text,jsonb) to authenticated;

create function public.internship_decide_cancellation(
  p_request_id uuid, p_approve boolean, p_note text default null
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  request public.internship_cancellation_requests;
  item record;
  total integer;
begin
  if not public.internship_is_coordinator() then
    raise exception 'Somente a Coordenação homologa cancelamentos.'
      using errcode = '42501';
  end if;
  if p_approve is null or (not p_approve
    and length(btrim(coalesce(p_note,''))) not between 5 and 500) then
    raise exception 'Informe a decisão e o motivo da recusa.'
      using errcode = '23514';
  end if;

  perform public.internship_lock_cancellation_scope();
  select * into request from public.internship_cancellation_requests
    where id = p_request_id for update;
  if request.id is null or request.status <> 'pendente' then
    raise exception 'Solicitação já decidida ou inexistente.' using errcode = '23514';
  end if;

  select count(distinct shift_id) into total
  from public.internship_cancellation_request_items where request_id = request.id;
  if total < 1 then
    raise exception 'Solicitação sem plantões.' using errcode = '23514';
  end if;

  for item in
    select cancellation_item.*, assignment.status assignment_status,
      assignment.student_id actual_student_id, shift.status shift_status,
      shift.starts_at actual_starts_at, shift.ends_at actual_ends_at
    from public.internship_cancellation_request_items cancellation_item
    join public.internship_assignments assignment on assignment.id = cancellation_item.assignment_id
    join public.internship_shifts shift on shift.id = cancellation_item.shift_id
    where cancellation_item.request_id = request.id
    order by cancellation_item.assignment_id for update of assignment, shift
  loop
    if item.assignment_status <> 'prevista' or item.shift_status <> 'publicado'
      or item.actual_student_id <> item.expected_student_id
      or item.actual_starts_at <> item.expected_starts_at
      or item.actual_ends_at <> item.expected_ends_at then
      raise exception 'A escala mudou desde a solicitação. Confira novamente.'
        using errcode = '40001';
    end if;
    perform public.internship_assert_cancellable_shift(item.shift_id, false);
  end loop;

  if p_approve then
    update public.internship_assignments assignment
    set status = 'cancelada', reason = request.reason, updated_by = auth.uid()
    where assignment.id in (
      select cancellation_item.assignment_id
      from public.internship_cancellation_request_items cancellation_item
      where cancellation_item.request_id = request.id
    );
    update public.internship_shifts shift
    set status = 'cancelado', change_reason = request.reason
    where shift.id in (
      select cancellation_item.shift_id
      from public.internship_cancellation_request_items cancellation_item
      where cancellation_item.request_id = request.id
    );
  end if;

  update public.internship_cancellation_requests
  set status = case when p_approve then 'homologada' else 'recusada' end,
    decided_by = auth.uid(), decided_at = now(),
    decision_note = nullif(btrim(p_note),'')
  where id = request.id;
  return case when p_approve then total else 0 end;
end;
$$;
revoke all on function public.internship_decide_cancellation(uuid,boolean,text)
  from public, anon;
grant execute on function public.internship_decide_cancellation(uuid,boolean,text)
  to authenticated;

create function public.internship_cancellation_requests_for_program(p_program_id uuid)
returns table (
  id uuid, status text, service_kind text, reason_kind text, reason text,
  requested_at timestamptz, decided_at timestamptz, decision_note text,
  requester_name text, items jsonb
)
language sql stable security definer set search_path = public as $$
  select request.id, request.status, request.service_kind, request.reason_kind,
    request.reason, request.requested_at, request.decided_at, request.decision_note,
    coalesce(profile.full_name, 'Usuário') requester_name,
    coalesce(jsonb_agg(jsonb_build_object(
      'assignmentId', item.assignment_id,
      'shiftId', item.shift_id,
      'studentNumber', student.student_number,
      'warName', student.war_name,
      'siteName', site.name,
      'activityName', activity.name,
      'startsAt', item.expected_starts_at,
      'endsAt', item.expected_ends_at
    ) order by item.expected_starts_at, site.name), '[]'::jsonb) items
  from public.internship_cancellation_requests request
  left join public.profiles profile on profile.id = request.requested_by
  join public.internship_cancellation_request_items item on item.request_id = request.id
  join public.internship_assignments assignment on assignment.id = item.assignment_id
  join public.students student on student.id = assignment.student_id
  join public.internship_shifts shift on shift.id = item.shift_id
  join public.internship_sites site on site.id = shift.site_id
  join public.internship_activity_types activity on activity.id = shift.activity_type_id
  where request.program_id = p_program_id
    and public.internship_can_manage()
    and (public.internship_is_coordinator() or request.requested_by = auth.uid())
  group by request.id, profile.full_name
  order by request.requested_at desc;
$$;
revoke all on function public.internship_cancellation_requests_for_program(uuid)
  from public, anon;
grant execute on function public.internship_cancellation_requests_for_program(uuid)
  to authenticated;

-- A administração delegada não pode mais efetivar cancelamentos diretamente.
revoke execute on function public.internship_cancel_batch(
  uuid,uuid[],uuid[],text,jsonb) from authenticated;

create or replace function public.internship_guard_delegated_cancellation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.internship_is_coordinator() then
    raise exception 'Cancelamento exige homologação da Coordenação.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.internship_guard_delegated_cancellation()
  from public, anon, authenticated;

create or replace function public.internship_cancel_assignment(
  p_assignment_id uuid, p_reason text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare assignment public.internship_assignments;
begin
  if not public.internship_is_coordinator() then
    raise exception 'Somente a Coordenação realiza correção histórica individual.' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_reason, ''))) not between 5 and 1000 then
    raise exception 'Informe um motivo de 5 a 1.000 caracteres.' using errcode = '23514';
  end if;
  perform public.internship_lock_cancellation_scope();
  select * into assignment from public.internship_assignments
    where id = p_assignment_id for update;
  if assignment.id is null or assignment.status <> 'prevista' then
    raise exception 'Participação indisponível para cancelamento.' using errcode = '23514';
  end if;
  perform 1 from public.internship_shifts where id = assignment.shift_id for update;
  perform public.internship_assert_cancellable_shift(assignment.shift_id, false);
  update public.internship_assignments set status = 'cancelada', reason = btrim(p_reason),
    updated_by = auth.uid() where id = assignment.id;
  if not exists (select 1 from public.internship_assignments
    where shift_id = assignment.shift_id and status = 'prevista') then
    update public.internship_shifts set status = 'cancelado', change_reason = btrim(p_reason)
      where id = assignment.shift_id;
  end if;
  return assignment.id;
end;
$$;
revoke all on function public.internship_cancel_assignment(uuid,text) from public, anon;
grant execute on function public.internship_cancel_assignment(uuid,text) to authenticated;

notify pgrst, 'reload schema';

