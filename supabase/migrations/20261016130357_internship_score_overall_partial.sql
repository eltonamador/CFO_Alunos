-- Indicador interno solicitado pela Coordenação: cada serviço elegível tem peso 1.
-- Reutiliza exatamente os membros das médias por modalidade, sem recalcular conceitos.
create function internship_scoring.with_overall_partial(p_averages jsonb) returns jsonb
language sql immutable security invoker set search_path='' as $$
  select jsonb_set(p_averages,'{students}',coalesce((
    select jsonb_agg(s || jsonb_build_object('overall',(
      select jsonb_build_object(
        'average',avg((member->>'score')::numeric),
        'sum',sum((member->>'score')::numeric),
        'count',count(*),
        'excludedCount',(select count(*) from jsonb_array_elements(p_averages->'excluded') e
          where e->>'studentId'=s->>'studentId'),
        'historicalCount',count(*) filter(where member->>'applicability'='historica'),
        'historicalCommonCount',count(*) filter(where member->>'historicalCommon'='true'),
        'members',coalesce(jsonb_agg(member || jsonb_build_object('modality',m.key)
          order by member->>'startsAt',member->>'conversionId'),'[]'))
      from jsonb_each(s->'modalities') m
      cross join lateral jsonb_array_elements(m.value->'members') member
    )) order by position)
    from jsonb_array_elements(p_averages->'students') with ordinality students(s,position)
  ),'[]'));
$$;
revoke all on function internship_scoring.with_overall_partial(jsonb) from public,anon,authenticated;

create or replace function internship_scoring.workspace() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; averages jsonb;
begin
  perform internship_scoring.require_coordination();
  rows := internship_scoring.list();
  averages := internship_scoring.with_overall_partial(internship_scoring.modality_averages(rows));
  averages := averages || jsonb_build_object(
    'possibleGroups',jsonb_array_length(averages->'students')*3,
    'missing',internship_scoring.missing_averages(averages));
  return jsonb_build_object('rows',rows,'averages',averages,'calculatedAt',statement_timestamp());
end $$;
revoke all on function internship_scoring.workspace() from public,anon;
grant execute on function internship_scoring.workspace() to authenticated;
notify pgrst,'reload schema';
