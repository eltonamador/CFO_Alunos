-- Solicitar não altera escala. Somente a decisão da Coordenação cancela a participação.
create function public.internship_assert_cancellable_assignment(p_assignment_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare selected_shift uuid;
begin
  select assignment.shift_id into selected_shift
  from public.internship_assignments assignment
  join public.internship_shifts shift on shift.id = assignment.shift_id
  join public.internship_programs program on program.id = shift.program_id
  where assignment.id = p_assignment_id and assignment.status = 'prevista'
    and shift.status = 'publicado' and program.status = 'publicado';
  if selected_shift is null then
    raise exception 'Participação indisponível para cancelamento.' using errcode = '23514';
  end if;
  if exists (select 1 from public.internship_execution_records where assignment_id = p_assignment_id)
    or exists (select 1 from public.internship_attendance_points where assignment_id = p_assignment_id)
    or exists (select 1 from public.internship_cadet_reports where assignment_id = p_assignment_id)
    or exists (select 1 from public.internship_evaluations where assignment_id = p_assignment_id
      and status in ('respondida','liberada','devolvida'))
    or exists (select 1 from public.internship_handovers
      where selected_shift in (outgoing_shift_id, incoming_shift_id)) then
    raise exception 'Há evidência de execução. Preserve a participação e confira a ficha individual.'
      using errcode = '23514';
  end if;
  if exists (select 1 from public.internship_change_requests
    where status = 'pendente' and p_assignment_id in (assignment_id, other_assignment_id)) then
    raise exception 'Há uma alteração pendente para esta participação.' using errcode = '23514';
  end if;
end;
$$;
revoke all on function public.internship_assert_cancellable_assignment(uuid)
  from public, anon, authenticated;

create function public.internship_request_individual_cancellation(
  p_assignment_id uuid, p_expected_student_id uuid,
  p_expected_starts_at timestamptz, p_expected_ends_at timestamptz,
  p_reason_kind text, p_reason text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  assignment public.internship_assignments;
  shift public.internship_shifts;
  program_timezone text;
  requested_service text;
  request_id uuid;
begin
  if not public.internship_can_manage() then
    raise exception 'Acesso restrito à administração do estágio.' using errcode = '42501';
  end if;
  if p_reason_kind is null or p_reason_kind not in ('forca_maior','outro')
    or length(btrim(coalesce(p_reason,''))) not between 5 and 1000 then
    raise exception 'Informe a categoria e uma justificativa de 5 a 1.000 caracteres.'
      using errcode = '23514';
  end if;
  perform public.internship_lock_cancellation_scope();
  select * into assignment from public.internship_assignments
    where id = p_assignment_id for update;
  select * into shift from public.internship_shifts
    where id = assignment.shift_id for update;
  if assignment.id is null or assignment.student_id is distinct from p_expected_student_id
    or shift.starts_at is distinct from p_expected_starts_at
    or shift.ends_at is distinct from p_expected_ends_at then
    raise exception 'A escala mudou. Atualize a página e confira a participação.' using errcode = '40001';
  end if;
  perform public.internship_assert_cancellable_assignment(assignment.id);
  select program.timezone into program_timezone from public.internship_programs program
    where program.id = shift.program_id;
  select case when site.site_type = 'praia' and activity.code = 'guarda_vida' then 'praia'
    when site.site_type = 'gbm' and activity.code in ('ar','usb') then 'gbm' end
    into requested_service
  from public.internship_sites site join public.internship_activity_types activity
    on activity.id = shift.activity_type_id where site.id = shift.site_id;
  if requested_service is null then
    raise exception 'Selecione uma participação de GBM ou praia.' using errcode = '23514';
  end if;
  if shift.starts_at <= now() and not (
    p_reason_kind = 'forca_maior' and
    (shift.starts_at at time zone program_timezone)::date = (now() at time zone program_timezone)::date
  ) then
    raise exception 'Serviço iniciado exige força maior no próprio dia. Datas anteriores exigem conferência da Coordenação.'
      using errcode = '23514';
  end if;
  insert into public.internship_cancellation_requests(
    program_id, service_kind, reason_kind, reason, requested_by
  ) values (shift.program_id, requested_service, p_reason_kind, btrim(p_reason), auth.uid())
  returning id into request_id;
  insert into public.internship_cancellation_request_items(
    request_id, shift_id, assignment_id, expected_student_id, expected_starts_at, expected_ends_at
  ) values (request_id, shift.id, assignment.id, assignment.student_id, shift.starts_at, shift.ends_at);
  return request_id;
end;
$$;
revoke all on function public.internship_request_individual_cancellation(uuid,uuid,timestamptz,timestamptz,text,text)
  from public, anon;
grant execute on function public.internship_request_individual_cancellation(uuid,uuid,timestamptz,timestamptz,text,text)
  to authenticated;

create or replace function public.internship_decide_cancellation(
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
      assignment.student_id actual_student_id, assignment.shift_id actual_shift_id, shift.status shift_status,
      shift.starts_at actual_starts_at, shift.ends_at actual_ends_at
    from public.internship_cancellation_request_items cancellation_item
    join public.internship_assignments assignment on assignment.id = cancellation_item.assignment_id
    join public.internship_shifts shift on shift.id = cancellation_item.shift_id
    where cancellation_item.request_id = request.id
    order by cancellation_item.assignment_id for update of assignment, shift
  loop
    if p_approve then
      if item.assignment_status <> 'prevista' or item.shift_status <> 'publicado'
      or item.actual_shift_id <> item.shift_id
      or item.actual_student_id <> item.expected_student_id
      or item.actual_starts_at <> item.expected_starts_at
      or item.actual_ends_at <> item.expected_ends_at then
      raise exception 'A escala mudou desde a solicitação. Confira novamente.'
        using errcode = '40001';
    end if;
      perform public.internship_assert_cancellable_assignment(item.assignment_id);
    end if;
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
    ) and not exists (select 1 from public.internship_assignments remaining
      where remaining.shift_id = shift.id and remaining.status = 'prevista');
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


notify pgrst, 'reload schema';
