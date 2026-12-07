-- Coordenação pode homologar uma troca por impedimento de saúde depois do início
-- e antes do fim do plantão. A presença e as horas reais serão conferidas depois.
-- Todos os gatilhos de disponibilidade, descanso, QTS e auditoria continuam ativos.
create function public.internship_decide_late_health_change(
  p_request_id uuid, p_note text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_request public.internship_change_requests;
  v_original public.internship_assignments;
  v_shift public.internship_shifts;
  v_new_id uuid;
  v_note text := nullif(btrim(p_note), '');
  v_reason text;
begin
  if not public.internship_is_coordinator() then
    raise exception 'Somente a Coordenação homologa trocas de plantão.' using errcode = '42501';
  end if;
  if length(coalesce(v_note,'')) not between 20 and 500 then
    raise exception 'Descreva a força maior em 20 a 500 caracteres, sem diagnóstico.' using errcode = '23514';
  end if;
  select * into v_request from public.internship_change_requests
    where id = p_request_id for update;
  if v_request.id is null or v_request.status <> 'pendente'
    or v_request.change_type <> 'troca' or v_request.reason_kind <> 'saude'
    or v_request.new_student_id is null or v_request.impediment_until is null then
    raise exception 'A troca de saúde não está pendente para homologação.' using errcode = '23514';
  end if;
  select * into v_original from public.internship_assignments
    where id = v_request.assignment_id for update;
  select * into v_shift from public.internship_shifts
    where id = v_original.shift_id for update;
  if v_original.status <> 'prevista' or v_shift.status <> 'publicado'
    or v_shift.capacity <> 1 or v_original.student_id = v_request.new_student_id
    or v_shift.starts_at >= now() or v_shift.ends_at <= now()
    or v_request.impediment_until < ((v_shift.ends_at - interval '1 second') at time zone 'America/Belem')::date
    or exists (select 1 from public.internship_execution_records
      where assignment_id = v_original.id)
    or exists (select 1 from public.internship_evaluations
      where assignment_id = v_original.id and submitted_at is not null)
    or exists (select 1 from public.internship_handovers
      where outgoing_assignment_id = v_original.id) then
    raise exception 'O plantão ou a participação mudou; atualize a agenda.' using errcode = '23514';
  end if;
  v_reason := 'Força maior após início do plantão: impedimento de saúde informado pela Coordenação. ' || v_note;
  update public.internship_assignments set
    status = 'substituida', reason = v_reason, updated_by = auth.uid()
  where id = v_original.id;
  insert into public.internship_assignments(
    shift_id,student_id,assignment_source,reason,replaces_assignment_id,created_by
  ) values (
    v_shift.id,v_request.new_student_id,'substituicao',v_reason,v_original.id,auth.uid()
  ) returning id into v_new_id;
  if not exists (
    select 1 from public.duty_impediments
    where student_id = v_original.student_id and active
      and starts_on <= (v_shift.starts_at at time zone 'America/Belem')::date
      and ends_on >= v_request.impediment_until
  ) then
    insert into public.duty_impediments(
      student_id,impediment_type,starts_on,ends_on,reason,operational_note,registered_by
    ) values (
      v_original.student_id,'restricao_medica',
      (v_shift.starts_at at time zone 'America/Belem')::date,v_request.impediment_until,
      'Impedimento de saúde informado pela Coordenação.',
      'Indisponível para escala no período informado. Sem diagnóstico registrado.',auth.uid()
    );
  end if;
  update public.internship_change_requests set
    status = 'homologada', decided_by = auth.uid(), decided_at = now(),
    decision_note = v_note, result_id = v_new_id
  where id = v_request.id;
  return v_new_id;
end;
$$;
revoke all on function public.internship_decide_late_health_change(uuid,text) from public,anon;
grant execute on function public.internship_decide_late_health_change(uuid,text) to authenticated;
notify pgrst, 'reload schema';
