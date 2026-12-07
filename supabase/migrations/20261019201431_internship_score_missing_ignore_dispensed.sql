-- Corrige somente o diagnóstico de ausência de média; não altera notas, horas ou escalas.
CREATE OR REPLACE FUNCTION internship_scoring.missing_averages(p_averages jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
  perform internship_scoring.require_coordination();
  with missing as (
    select (s->>'studentId')::uuid student_id,s->>'studentNumber' student_number,
      s->>'warName' war_name,m.key modality,(m.value->>'excludedCount')::integer excluded
    from jsonb_array_elements(p_averages->'students') s
    cross join lateral jsonb_each(s->'modalities') m
    where (m.value->>'count')::integer=0
  ), assignments as materialized (
    select a.id,a.student_id,a.status assignment_status,sh.status shift_status,
      sh.starts_at,sh.ends_at,
      case when t.name ~* '^USB\M' then 'usb' when t.name ~* '^AR\M' then 'ar'
        when t.name ~* '(guarda[- ]?vidas?|serviço de praia|praia)' then 'guarda_vida' end modality,
      e.status evaluation_status,e.expires_at
    from public.internship_assignments a
    join public.internship_shifts sh on sh.id=a.shift_id
    join public.internship_activity_types t on t.id=sh.activity_type_id
    left join lateral (select ev.status,ev.expires_at from public.internship_evaluations ev
      where ev.assignment_id=a.id order by ev.version desc limit 1) e on true
    where a.student_id in (select student_id from missing)
      -- A ficha vigente encerra a obrigação de avaliação quando há dispensa sem crédito.
      -- Uma revisão posterior pode desfazer a dispensa; o histórico não deve ocultá-la.
      and not exists (
        select 1 from public.internship_execution_records r
        where r.assignment_id=a.id
          and r.validation_status='homologado'
          and r.attendance_status='dispensa'
          and r.approved_minutes=0
          and not exists (
            select 1 from public.internship_execution_records newer
            where newer.revision_of_id=r.id
          )
      )
  ), diagnosed as (
    select m.*,service.id assignment_id,service.starts_at,service.ends_at,
      case
        when m.excluded>0 then 'excluded'
        when service.ends_at<=statement_timestamp() and service.evaluation_status='liberada' then 'conversion'
        when service.ends_at<=statement_timestamp() and service.evaluation_status='respondida' then 'release'
        when service.ends_at<=statement_timestamp() and service.evaluation_status='devolvida' then 'returned'
        when service.ends_at<=statement_timestamp() and service.evaluation_status='aguardando'
          and service.expires_at<=statement_timestamp() then 'expired'
        when service.ends_at<=statement_timestamp() and service.evaluation_status='aguardando' then 'response'
        when service.ends_at<=statement_timestamp() then 'evaluation'
        when service.starts_at<=statement_timestamp() then 'ongoing'
        when service.starts_at>statement_timestamp() then 'scheduled'
        when exists(select 1 from assignments a where a.student_id=m.student_id and a.modality=m.modality
          and (a.assignment_status in ('cancelada','substituida') or a.shift_status='cancelado')) then 'inactive'
        else 'no_service' end reason_code,
      coalesce((select jsonb_agg(distinct e->>'reason') from jsonb_array_elements(p_averages->'excluded') e
        where e->>'studentId'=m.student_id::text and e->>'modality'=m.modality),'[]') exclusion_reasons
    from missing m
    left join lateral (
      select a.* from assignments a where a.student_id=m.student_id and a.modality=m.modality
        and a.assignment_status='prevista' and a.shift_status='publicado'
      order by case when a.ends_at<=statement_timestamp() then
        case a.evaluation_status when 'liberada' then 0 when 'respondida' then 1 when 'devolvida' then 2 else 3 end
        when a.starts_at<=statement_timestamp() then 4 else 5 end,
        a.starts_at,a.id limit 1
    ) service on true
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'studentId',student_id,'studentNumber',student_number,'warName',war_name,'modality',modality,
    'reasonCode',reason_code,'excludedCount',excluded,'exclusionReasons',exclusion_reasons,
    'assignmentId',case when reason_code<>'excluded' then assignment_id end,
    'startsAt',case when reason_code<>'excluded' then starts_at end,
    'endsAt',case when reason_code<>'excluded' then ends_at end)
    order by case when student_number ~ '^[0-9]+$' then student_number::numeric end nulls last,
      war_name,student_id,modality),'[]') into result from diagnosed;
  return result;
end $function$;

revoke all on function internship_scoring.missing_averages(jsonb) from public,anon,authenticated;

