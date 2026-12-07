-- A dispensa encerra somente a participação, sem execução, avaliação ou crédito de horas.
create function public.internship_dispense_assignment(p_assignment_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  selected_assignment public.internship_assignments;
  selected_shift public.internship_shifts;
  disposition_reason constant text :=
    'Dispensa administrativa homologada pela Coordenação. Sem horas e sem avaliação.';
begin
  if not public.internship_is_coordinator() then
    raise exception 'Somente a Coordenação registra dispensa de participação.'
      using errcode = '42501';
  end if;

  perform public.internship_lock_cancellation_scope();
  select * into selected_assignment
  from public.internship_assignments
  where id = p_assignment_id
  for update;

  if selected_assignment.id is null or selected_assignment.status <> 'prevista' then
    raise exception 'Participação indisponível para dispensa.' using errcode = '23514';
  end if;

  select * into selected_shift
  from public.internship_shifts
  where id = selected_assignment.shift_id
  for update;
  if selected_shift.id is null or selected_shift.status <> 'publicado' then
    raise exception 'Plantão indisponível para dispensa.' using errcode = '23514';
  end if;

  if exists (select 1 from public.internship_execution_records where assignment_id = p_assignment_id)
    or exists (select 1 from public.internship_attendance_points where assignment_id = p_assignment_id)
    or exists (select 1 from public.internship_cadet_reports where assignment_id = p_assignment_id)
    or exists (select 1 from public.internship_evaluations where assignment_id = p_assignment_id
      and status in ('respondida','liberada','devolvida'))
    or exists (select 1 from public.internship_handovers
      where selected_shift.id in (outgoing_shift_id, incoming_shift_id)) then
    raise exception 'Há registro de execução ou avaliação. Não é possível dispensar esta participação.'
      using errcode = '23514';
  end if;

  if exists (select 1 from public.internship_change_requests
    where status = 'pendente'
      and p_assignment_id in (assignment_id, other_assignment_id))
    or exists (select 1 from public.internship_cancellation_request_items item
      join public.internship_cancellation_requests request on request.id = item.request_id
      where item.assignment_id = p_assignment_id and request.status = 'pendente') then
    raise exception 'Há uma solicitação pendente para esta participação.' using errcode = '23514';
  end if;

  update public.internship_assignments
  set status = 'cancelada', reason = disposition_reason, updated_by = auth.uid()
  where id = p_assignment_id;

  if not exists (select 1 from public.internship_assignments
    where shift_id = selected_assignment.shift_id and status = 'prevista') then
    update public.internship_shifts
    set status = 'cancelado', change_reason = disposition_reason
    where id = selected_assignment.shift_id and status = 'publicado';
  end if;

  return p_assignment_id;
end;
$$;

revoke all on function public.internship_dispense_assignment(uuid) from public, anon;
grant execute on function public.internship_dispense_assignment(uuid) to authenticated;

notify pgrst, 'reload schema';
