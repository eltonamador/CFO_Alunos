-- Permuta entre dias: somente mesma modalidade e duração.
-- Permutas no mesmo dia conservam as regras atuais.
-- A proposta não altera a escala; só a Coordenação homologa.
create or replace function public.internship_request_pair_swap(
  p_first_assignment_id uuid, p_second_assignment_id uuid, p_reason text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  first_assignment public.internship_assignments;
  second_assignment public.internship_assignments;
  first_shift public.internship_shifts;
  second_shift public.internship_shifts;
  program_timezone text;
  request_id uuid;
begin
  if not public.internship_can_manage() then
    raise exception 'Acesso restrito à administração do estágio.' using errcode = '42501';
  end if;
  if p_first_assignment_id is null or p_second_assignment_id is null
    or p_first_assignment_id = p_second_assignment_id
    or length(btrim(coalesce(p_reason, ''))) not between 5 and 500 then
    raise exception 'Selecione dois plantões distintos e informe o motivo da permuta.' using errcode = '23514';
  end if;
  select * into first_assignment from public.internship_assignments where id = p_first_assignment_id;
  select * into second_assignment from public.internship_assignments where id = p_second_assignment_id;
  select * into first_shift from public.internship_shifts where id = first_assignment.shift_id;
  select * into second_shift from public.internship_shifts where id = second_assignment.shift_id;
  select timezone into program_timezone from public.internship_programs where id = first_shift.program_id;
  if first_assignment.id is null or second_assignment.id is null
    or first_assignment.status <> 'prevista' or second_assignment.status <> 'prevista'
    or first_assignment.student_id = second_assignment.student_id
    or first_shift.status <> 'publicado' or second_shift.status <> 'publicado'
    or first_shift.id = second_shift.id or first_shift.program_id <> second_shift.program_id
    or first_shift.starts_at <= now() or second_shift.starts_at <= now()
    or ((first_shift.starts_at at time zone program_timezone)::date <>
        (second_shift.starts_at at time zone program_timezone)::date
        and (first_shift.activity_type_id is distinct from second_shift.activity_type_id
          or first_shift.planned_minutes is null or second_shift.planned_minutes is null
          or first_shift.planned_minutes <> second_shift.planned_minutes))
    or not exists (select 1 from public.internship_sites site
      join public.internship_activity_types activity on activity.id = first_shift.activity_type_id
      where site.id = first_shift.site_id and (site.site_type = 'gbm'
        or (site.site_type = 'praia' and activity.code = 'guarda_vida')))
    or not exists (select 1 from public.internship_sites site
      join public.internship_activity_types activity on activity.id = second_shift.activity_type_id
      where site.id = second_shift.site_id and (site.site_type = 'gbm'
        or (site.site_type = 'praia' and activity.code = 'guarda_vida')))
    or exists (select 1 from public.internship_execution_records record
      where record.assignment_id in (first_assignment.id, second_assignment.id)) then
    raise exception 'Permuta disponível apenas entre plantões de GBM ou guarda-vida futuros, publicados e não executados; entre dias, mesma modalidade e duração.' using errcode = '23514';
  end if;
  insert into public.internship_change_requests(
    assignment_id, other_assignment_id, change_type, reason, requested_by
  ) values (
    first_assignment.id, second_assignment.id, 'permuta', btrim(p_reason), auth.uid()
  ) returning id into request_id;
  return request_id;
end;
$$;
revoke all on function public.internship_request_pair_swap(uuid,uuid,text) from public, anon;
grant execute on function public.internship_request_pair_swap(uuid,uuid,text) to authenticated;

create or replace function public.internship_homologate_pair_swap(
  p_first_assignment_id uuid, p_second_assignment_id uuid, p_reason text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  first_assignment public.internship_assignments;
  second_assignment public.internship_assignments;
  first_shift public.internship_shifts;
  second_shift public.internship_shifts;
  assignment_id uuid;
  program_timezone text;
  first_new_id uuid;
begin
  if not public.internship_is_coordinator() then
    raise exception 'Somente a Coordenação homologa a permuta.' using errcode = '42501';
  end if;
  if p_first_assignment_id is null or p_second_assignment_id is null
    or p_first_assignment_id = p_second_assignment_id
    or length(btrim(coalesce(p_reason, ''))) not between 5 and 500 then
    raise exception 'Permuta inválida.' using errcode = '23514';
  end if;
  for assignment_id in
    select id from unnest(array[p_first_assignment_id, p_second_assignment_id]) id order by id
  loop
    perform 1 from public.internship_assignments where id = assignment_id for update;
  end loop;
  select * into first_assignment from public.internship_assignments where id = p_first_assignment_id;
  select * into second_assignment from public.internship_assignments where id = p_second_assignment_id;
  select * into first_shift from public.internship_shifts where id = first_assignment.shift_id;
  select * into second_shift from public.internship_shifts where id = second_assignment.shift_id;
  select timezone into program_timezone from public.internship_programs where id = first_shift.program_id;
  if first_assignment.id is null or second_assignment.id is null
    or first_assignment.status <> 'prevista' or second_assignment.status <> 'prevista'
    or first_assignment.student_id = second_assignment.student_id
    or first_shift.status <> 'publicado' or second_shift.status <> 'publicado'
    or first_shift.id = second_shift.id or first_shift.program_id <> second_shift.program_id
    or first_shift.starts_at <= now() or second_shift.starts_at <= now()
    or ((first_shift.starts_at at time zone program_timezone)::date <>
        (second_shift.starts_at at time zone program_timezone)::date
        and (first_shift.activity_type_id is distinct from second_shift.activity_type_id
          or first_shift.planned_minutes is null or second_shift.planned_minutes is null
          or first_shift.planned_minutes <> second_shift.planned_minutes))
    or not exists (select 1 from public.internship_sites site
      join public.internship_activity_types activity on activity.id = first_shift.activity_type_id
      where site.id = first_shift.site_id and (site.site_type = 'gbm'
        or (site.site_type = 'praia' and activity.code = 'guarda_vida')))
    or not exists (select 1 from public.internship_sites site
      join public.internship_activity_types activity on activity.id = second_shift.activity_type_id
      where site.id = second_shift.site_id and (site.site_type = 'gbm'
        or (site.site_type = 'praia' and activity.code = 'guarda_vida')))
    or exists (select 1 from public.internship_execution_records record
      where record.assignment_id in (first_assignment.id, second_assignment.id)) then
    raise exception 'Um dos plantões mudou desde a solicitação. Confira a agenda.' using errcode = '23514';
  end if;
  -- Cada cadete assume integralmente a vaga de destino: horário, duração,
  -- modalidade e posto continuam no turno original, inclusive na praia.
  -- Entre dias a modalidade e duração são iguais, preservando as reservas.
  -- Não gera crédito homologado.
  -- Liberar as duas vagas primeiro evita conflito com a participação que sai.
  -- Os gatilhos validam ambos os destinos; qualquer falha reverte toda a troca.
  update public.internship_assignments set status = 'substituida', reason = btrim(p_reason),
    updated_by = auth.uid() where id in (first_assignment.id, second_assignment.id);
  insert into public.internship_assignments(
    shift_id, student_id, assignment_source, reason, replaces_assignment_id, created_by
  ) values (
    first_assignment.shift_id, second_assignment.student_id, 'substituicao',
    btrim(p_reason), first_assignment.id, auth.uid()
  ) returning id into first_new_id;
  insert into public.internship_assignments(
    shift_id, student_id, assignment_source, reason, replaces_assignment_id, created_by
  ) values (
    second_assignment.shift_id, first_assignment.student_id, 'substituicao',
    btrim(p_reason), second_assignment.id, auth.uid()
  );
  return first_new_id;
end;
$$;
revoke all on function public.internship_homologate_pair_swap(uuid,uuid,text) from public, anon;
grant execute on function public.internship_homologate_pair_swap(uuid,uuid,text) to authenticated;

create or replace function public.internship_decide_change(
  p_request_id uuid, p_approve boolean, p_note text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  request public.internship_change_requests;
  outcome uuid;
begin
  if not public.internship_is_coordinator() then
    raise exception 'Somente a Coordenação homologa trocas de plantão.' using errcode = '42501';
  end if;
  select * into request from public.internship_change_requests
    where id = p_request_id for update;
  if request.id is null or request.status <> 'pendente' then
    raise exception 'Solicitação já decidida ou inexistente.' using errcode = '23514';
  end if;
  if p_approve is null or (not p_approve and length(btrim(coalesce(p_note, ''))) < 5) then
    raise exception 'Informe a decisão e o motivo da recusa.' using errcode = '23514';
  end if;
  if p_approve and request.change_type = 'permuta' and exists (
    select 1 from public.internship_assignments first_assignment
    join public.internship_assignments second_assignment
      on second_assignment.id = request.other_assignment_id
    join public.internship_shifts first_shift on first_shift.id = first_assignment.shift_id
    join public.internship_shifts second_shift on second_shift.id = second_assignment.shift_id
    join public.internship_programs program on program.id = first_shift.program_id
    where first_assignment.id = request.assignment_id
      and (first_shift.starts_at at time zone program.timezone)::date <>
          (second_shift.starts_at at time zone program.timezone)::date
  ) and length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'Justifique a homologação da permuta entre dias.' using errcode = '23514';
  end if;
  if p_approve then
    if request.change_type = 'permuta' then
      outcome := public.internship_homologate_pair_swap(
        request.assignment_id, request.other_assignment_id, request.reason
      );
    elsif request.change_type = 'troca' then
      outcome := public.internship_replace_with_impediment(
        request.assignment_id, request.new_student_id, request.reason_kind,
        request.reason_details, request.impediment_until
      );
    elsif request.change_type = 'substituicao' then
      outcome := public.internship_substitute_assignment(
        request.assignment_id, request.new_student_id, request.reason
      );
    elsif request.change_type = 'remanejamento' then
      outcome := public.internship_reschedule_gbm_assignment(
        request.assignment_id, request.resource_id, request.starts_at,
        request.ends_at, request.supervisor_name, request.reason, 'remanejamento'
      );
    else
      outcome := public.internship_handover_assignment(
        request.assignment_id, request.new_student_id, request.handover_at,
        request.reason
      );
    end if;
  end if;
  update public.internship_change_requests set
    status = case when p_approve then 'homologada' else 'recusada' end,
    decided_by = auth.uid(), decided_at = now(),
    decision_note = nullif(btrim(p_note), ''), result_id = outcome
  where id = request.id;
  return outcome;
end;
$$;

notify pgrst, 'reload schema';
