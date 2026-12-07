-- Definições lidas de produção para banco descartável; não aplicar como migração.
CREATE OR REPLACE FUNCTION public.internship_guard_execution()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_parent public.internship_execution_records;
  v_shift public.internship_shifts;
  v_assignment_status text;
begin
  if auth.uid() is not null
    and not public.internship_has_role(array['coordenacao']) then
    raise exception 'Somente a Coordenação lança a ficha.' using errcode = '42501';
  end if;
  if auth.uid() is not null then
    new.entered_at := now();
    if new.validation_status = 'homologado' then
      new.validated_by := auth.uid();
      new.validated_at := now();
    end if;
  end if;
  select sh.* into v_shift from public.internship_assignments a
    join public.internship_shifts sh on sh.id = a.shift_id
    where a.id = new.assignment_id;
  select a.status into v_assignment_status from public.internship_assignments a
    where a.id = new.assignment_id;
  if v_shift.status is distinct from 'publicado' or v_assignment_status is distinct from 'prevista' then
    raise exception 'Somente participação ativa em turno publicado admite execução.' using errcode = '23514';
  end if;

  if exists (select 1 from public.internship_handovers h
      where v_shift.id in (h.outgoing_shift_id,h.incoming_shift_id))
    and (new.actual_starts_at < v_shift.starts_at or new.actual_ends_at > v_shift.ends_at
      or new.approved_minutes > v_shift.planned_minutes) then
    raise exception 'A ficha deve respeitar o período individual da passagem de serviço.' using errcode='23514';
  end if;
  if new.revision_of_id is not null then
    select * into v_parent from public.internship_execution_records
      where id = new.revision_of_id for update;
    if not found or v_parent.assignment_id <> new.assignment_id then
      raise exception 'A revisão deve pertencer à mesma participação.' using errcode = '23514';
    end if;
    if new.validation_status <> 'homologado' then
      raise exception 'A revisão deve concluir a homologação ou correção.' using errcode = '23514';
    end if;
    if new.validation_status = 'homologado' and v_parent.validation_status = 'homologado'
      and length(btrim(coalesce(new.decision_reason,''))) < 5 then
      raise exception 'Correção de carga homologada exige justificativa.' using errcode = '23514';
    end if;
  end if;
  if new.validation_status = 'homologado' and new.attendance_status in ('falta','dispensa')
    and new.approved_minutes <> 0 and length(btrim(coalesce(new.decision_reason,''))) < 5 then
    raise exception 'Homologação de falta ou dispensa com carga exige justificativa.' using errcode = '23514';
  end if;
  if new.validation_status = 'homologado'
    and coalesce(new.actual_ends_at,v_shift.ends_at) > now() then
    raise exception 'Não é possível homologar horário ainda não realizado.' using errcode = '23514';
  end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.internship_homologate_execution(p_assignment_id uuid, p_attendance_status text, p_actual_starts_at timestamp with time zone, p_actual_ends_at timestamp with time zone, p_approved_minutes integer, p_supervisor_name text, p_paper_reference text, p_occurrence_reason text, p_occurrence_justified boolean, p_decision_reason text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_assignment public.internship_assignments;
  v_current public.internship_execution_records;
  v_record_id uuid;
begin
  if not public.internship_has_role(array['coordenacao']) then
    raise exception 'Somente a Coordenação homologa carga.' using errcode = '42501';
  end if;
  select * into v_assignment from public.internship_assignments
    where id = p_assignment_id for update;
  if v_assignment.id is null then
    raise exception 'Participação não encontrada.' using errcode = '23514';
  end if;
  select r.* into v_current from public.internship_execution_records r
    where r.assignment_id = p_assignment_id
      and not exists (select 1 from public.internship_execution_records child
        where child.revision_of_id = r.id)
    for update of r;
  if v_current.id is not null and v_current.validation_status = 'homologado'
    and length(btrim(coalesce(p_decision_reason,''))) < 5 then
    raise exception 'Correção de carga homologada exige justificativa.' using errcode = '23514';
  end if;
  insert into public.internship_execution_records(
    assignment_id,revision_of_id,validation_status,attendance_status,
    actual_starts_at,actual_ends_at,approved_minutes,supervisor_name,paper_reference,
    occurrence_reason,occurrence_justified,decision_reason,entered_by,validated_by,validated_at
  ) values (
    p_assignment_id,v_current.id,'homologado',p_attendance_status,
    p_actual_starts_at,p_actual_ends_at,p_approved_minutes,btrim(p_supervisor_name),
    btrim(p_paper_reference),nullif(btrim(coalesce(p_occurrence_reason,'')),''),
    p_occurrence_justified,nullif(btrim(coalesce(p_decision_reason,'')),''),
    auth.uid(),auth.uid(),now()
  ) returning id into v_record_id;
  return v_record_id;
end;
$function$
;
