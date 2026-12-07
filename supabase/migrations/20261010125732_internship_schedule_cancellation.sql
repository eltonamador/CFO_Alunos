-- Cancelamento de GBM e guarda-vida pela administração do estágio.
-- A prévia fixa turnos, horários e participações; qualquer alteração desfaz o lote.
-- As operações administrativas antigas da Coordenação conservam suas guardas.

create function public.internship_lock_cancellation_scope() returns void
language plpgsql security definer set search_path = public as $$
begin
  -- Também serializa inserções diretas de evidências e propostas, além das RPCs.
  -- O mesmo padrão é usado no reinício administrativo da escala (0083).
  lock table public.internship_shifts, public.internship_assignments,
    public.internship_execution_records, public.internship_attendance_points,
    public.internship_cadet_reports, public.internship_evaluations,
    public.internship_handovers, public.internship_change_requests
    in share row exclusive mode;
end;
$$;
revoke all on function public.internship_lock_cancellation_scope()
  from public, anon, authenticated;

create function public.internship_assert_cancellable_shift(
  p_shift_id uuid, p_future_operational_only boolean default true
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.internship_shifts sh
    join public.internship_programs p on p.id = sh.program_id
    join public.internship_activity_types activity on activity.id = sh.activity_type_id
    join public.internship_sites site on site.id = sh.site_id
    where sh.id = p_shift_id and sh.status = 'publicado'
      and p.status = 'publicado'
      and (not p_future_operational_only or (sh.starts_at > now()
        and ((site.site_type = 'gbm' and activity.code in ('ar', 'usb'))
          or (site.site_type = 'praia' and activity.code = 'guarda_vida'))))
  ) then
    raise exception 'Cancele somente serviços futuros e publicados de GBM ou guarda-vida.' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.internship_assignments a
    where a.shift_id = p_shift_id and (
      exists (select 1 from public.internship_execution_records r where r.assignment_id = a.id)
      or exists (select 1 from public.internship_attendance_points pt where pt.assignment_id = a.id)
      or exists (select 1 from public.internship_cadet_reports r where r.assignment_id = a.id)
      or exists (select 1 from public.internship_evaluations e where e.assignment_id = a.id
        and e.status in ('respondida', 'liberada', 'devolvida'))
    )
  ) or exists (
    select 1 from public.internship_handovers h
    where p_shift_id in (h.outgoing_shift_id, h.incoming_shift_id)
  ) then
    raise exception 'Há ponto, relato, execução, avaliação respondida ou passagem de serviço. Preserve o plantão e confira a ficha individual.' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.internship_change_requests request
    join public.internship_assignments a
      on a.id in (request.assignment_id, request.other_assignment_id)
    where a.shift_id = p_shift_id and request.status = 'pendente'
  ) then
    raise exception 'Há uma alteração pendente para este serviço. Resolva a solicitação antes de cancelar.' using errcode = '23514';
  end if;
end;
$$;
revoke all on function public.internship_assert_cancellable_shift(uuid,boolean)
  from public, anon, authenticated;

-- O delegado também passa pelas mesmas verificações ao escrever diretamente.
-- Não alcança substituições, remanejamentos ou o reinício feito pela Coordenação.
create function public.internship_guard_delegated_cancellation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.internship_is_coordinator() then return new; end if;
  if not public.internship_can_manage() then
    raise exception 'Acesso restrito à administração do estágio.' using errcode = '42501';
  end if;
  if length(btrim(coalesce(to_jsonb(new)->>case when tg_table_name = 'internship_assignments'
      then 'reason' else 'change_reason' end, ''))) not between 5 and 1000 then
    raise exception 'Informe um motivo de 5 a 1.000 caracteres.' using errcode = '23514';
  end if;
  perform public.internship_lock_cancellation_scope();
  if tg_table_name = 'internship_assignments' then
    perform public.internship_assert_cancellable_shift(old.shift_id);
    new.updated_by := auth.uid();
  else
    perform public.internship_assert_cancellable_shift(old.id);
    if exists (select 1 from public.internship_assignments a
      where a.shift_id = old.id and a.status = 'prevista') then
      raise exception 'Cancele as participações antes de cancelar o turno.' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.internship_guard_delegated_cancellation()
  from public, anon, authenticated;
create trigger internship_assignment_cancellation_guard
  before update of status on public.internship_assignments
  for each row when (old.status is distinct from new.status and new.status = 'cancelada')
  execute function public.internship_guard_delegated_cancellation();
create trigger internship_shift_cancellation_guard
  before update of status on public.internship_shifts
  for each row when (old.status is distinct from new.status and new.status = 'cancelado')
  execute function public.internship_guard_delegated_cancellation();

-- Convites abertos deixam de representar o serviço após qualquer cancelamento.
create function public.internship_revoke_cancelled_assignment_invites() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.internship_evaluations set status = 'revogada'
    where assignment_id = new.id and status = 'aguardando';
  return new;
end;
$$;
revoke all on function public.internship_revoke_cancelled_assignment_invites()
  from public, anon, authenticated;
create trigger internship_cancelled_assignment_invites
  after update of status on public.internship_assignments
  for each row when (old.status is distinct from new.status and new.status = 'cancelada')
  execute function public.internship_revoke_cancelled_assignment_invites();

create or replace function public.internship_cancel_assignment(
  p_assignment_id uuid, p_reason text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  assignment public.internship_assignments;
begin
  if not public.internship_can_manage() then
    raise exception 'Acesso restrito à administração do estágio.' using errcode = '42501';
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
  -- A correção individual histórica da Coordenação permanece disponível,
  -- sempre sem evidências ou alterações pendentes. Delegados só cancelam futuro.
  perform public.internship_assert_cancellable_shift(
    assignment.shift_id, not public.internship_is_coordinator());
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

create function public.internship_cancel_batch(
  p_program_id uuid, p_shift_ids uuid[], p_assignment_ids uuid[], p_reason text,
  p_expected_shifts jsonb
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  total integer := coalesce(cardinality(p_shift_ids), 0);
  actual_ids uuid[];
  expected_ids uuid[];
  selected_ids uuid[];
  selected_shift_id uuid;
begin
  if not public.internship_can_manage() then
    raise exception 'Acesso restrito à administração do estágio.' using errcode = '42501';
  end if;
  if total not between 1 and 500
    or total <> (select count(distinct id) from unnest(p_shift_ids) id)
    or coalesce(cardinality(p_assignment_ids), 0) not between 1 and 1000
    or cardinality(p_assignment_ids) <> (select count(distinct id) from unnest(p_assignment_ids) id)
    or length(btrim(coalesce(p_reason, ''))) not between 5 and 1000 then
    raise exception 'Confira os serviços, os cadetes e o motivo de 5 a 1.000 caracteres.' using errcode = '23514';
  end if;
  if jsonb_typeof(p_expected_shifts) is distinct from 'array' then
    raise exception 'Confira novamente os horários dos serviços.' using errcode = '23514';
  end if;
  if jsonb_array_length(p_expected_shifts) <> total then
    raise exception 'Confira novamente os horários dos serviços.' using errcode = '23514';
  end if;
  perform public.internship_lock_cancellation_scope();
  if not exists (select 1 from public.internship_programs
    where id = p_program_id and status = 'publicado') then
    raise exception 'Programa publicado indisponível.' using errcode = '23514';
  end if;
  perform 1 from public.internship_assignments
    where shift_id = any(p_shift_ids) order by id for update;
  perform 1 from public.internship_shifts
    where id = any(p_shift_ids) order by id for update;
  if (select count(*) from public.internship_shifts
    where id = any(p_shift_ids) and program_id = p_program_id) <> total then
    raise exception 'Os serviços não pertencem ao programa conferido.' using errcode = '23514';
  end if;
  select array_agg(id order by id) into selected_ids from unnest(p_shift_ids) id;
  begin
    select array_agg(snapshot.id order by snapshot.id) into expected_ids
      from jsonb_to_recordset(p_expected_shifts) as snapshot(id uuid, starts_at timestamptz, ends_at timestamptz);
    if expected_ids is distinct from selected_ids or exists (
      select 1 from jsonb_to_recordset(p_expected_shifts)
        as snapshot(id uuid, starts_at timestamptz, ends_at timestamptz)
      join public.internship_shifts sh on sh.id = snapshot.id
      where sh.starts_at is distinct from snapshot.starts_at
        or sh.ends_at is distinct from snapshot.ends_at
    ) then
      raise exception 'Os horários mudaram desde a conferência. Confira novamente.' using errcode = '40001';
    end if;
  exception when invalid_text_representation or invalid_datetime_format
      or datetime_field_overflow or invalid_parameter_value then
    raise exception 'Confira novamente os horários dos serviços.' using errcode = '23514';
  end;
  select array_agg(a.id order by a.id) into actual_ids
    from public.internship_assignments a
    where a.shift_id = any(p_shift_ids) and a.status = 'prevista';
  select array_agg(id order by id) into expected_ids from unnest(p_assignment_ids) id;
  if actual_ids is distinct from expected_ids or exists (
    select 1 from public.internship_shifts sh where sh.id = any(p_shift_ids)
      and not exists (select 1 from public.internship_assignments a
        where a.shift_id = sh.id and a.status = 'prevista')
  ) then
    raise exception 'Os cadetes da escala mudaram. Confira novamente antes de cancelar.' using errcode = '40001';
  end if;
  for selected_shift_id in select id from unnest(p_shift_ids) id order by id loop
    perform public.internship_assert_cancellable_shift(selected_shift_id);
  end loop;
  update public.internship_assignments set status = 'cancelada', reason = btrim(p_reason),
    updated_by = auth.uid() where id = any(p_assignment_ids);
  update public.internship_shifts set status = 'cancelado', change_reason = btrim(p_reason)
    where id = any(p_shift_ids);
  return total;
end;
$$;
revoke all on function public.internship_cancel_batch(uuid,uuid[],uuid[],text,jsonb)
  from public, anon;
grant execute on function public.internship_cancel_batch(uuid,uuid[],uuid[],text,jsonb)
  to authenticated;

notify pgrst, 'reload schema';
