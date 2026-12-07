-- Médias internas por cadete E modalidade. Consulta sem materialização ou efeito acadêmico.
-- Cada nota interna homologada tem peso 1; não combina modalidades nem calcula nota final.
create function internship_scoring.modality_averages(p_rows jsonb) returns jsonb
language sql immutable set search_path='' as $$
  with current_rows as (
    select r, r->>'studentId' student_id, r->>'assignmentId' assignment_id,
      r#>>'{result,modality}' modality,
      case when r#>>'{result,calculationVersion}'='pacote1-historico-comum-v1'
        then case when jsonb_typeof(r#>'{result,recordScore}')='number' then (r#>>'{result,recordScore}')::numeric end
        else case when jsonb_typeof(r#>'{result,shiftScore}')='number' then (r#>>'{result,shiftScore}')::numeric end end score
    from jsonb_array_elements(p_rows) r where r->>'superseded'='false'
  ), classified as (
    select *, case
      when count(*) over (partition by assignment_id)>1 then 'Participação com mais de uma conversão atual.'
      when r#>>'{reviews,0,decision}'='desfeita' then 'Conversão revogada.'
      when r->>'sourceChanged' is distinct from 'false' then 'Origem alterada; aguarda recálculo.'
      when r#>>'{result,status}' is distinct from 'calculada' then 'Cálculo pendente ou incompatível.'
      when coalesce(r#>>'{reviews,0,decision}','') not in ('conferida','restaurada') then 'Sem homologação interna vigente.'
      when score is null or score<0 or score>10 then 'Nota interna ausente ou inválida.'
      when coalesce(modality,'') not in ('usb','ar','guarda_vida') then 'Modalidade não reconhecida.'
    end exclusion,
    coalesce(r#>>'{reviews,0,applicability}',r->>'initialApplicability') applicability,
    r#>>'{result,calculationVersion}'='pacote1-historico-comum-v1' historical_common
    from current_rows
  ), cadets as (
    select distinct on (student_id) student_id,
      r#>>'{source,context,student_number}' student_number,
      r#>>'{source,context,war_name}' war_name
    from classified order by student_id,r#>>'{source,context,starts_at}' desc nulls last,r->>'id'
  ), groups as (
    select c.student_id,c.student_number,c.war_name,m.modality,
      count(x.r) filter(where x.exclusion is null)::integer included,
      count(x.r) filter(where x.exclusion is not null)::integer excluded,
      avg(x.score) filter(where x.exclusion is null) average,
      sum(x.score) filter(where x.exclusion is null) total,
      count(x.r) filter(where x.exclusion is null and x.applicability='historica')::integer historical,
      count(x.r) filter(where x.exclusion is null and x.historical_common)::integer historical_common,
      coalesce(jsonb_agg(jsonb_build_object(
        'conversionId',x.r->>'id','evaluationId',x.r->>'evaluationId','assignmentId',x.assignment_id,
        'revision',x.r->'revision','startsAt',x.r#>>'{source,context,starts_at}',
        'score',x.score,'reviewId',x.r#>>'{reviews,0,id}','reviewSequence',x.r#>'{reviews,0,sequence}',
        'applicability',x.applicability,'historicalCommon',x.historical_common
      ) order by x.r#>>'{source,context,starts_at}',x.r->>'id') filter(where x.r is not null and x.exclusion is null),'[]') members
    from cadets c cross join (values ('usb'),('ar'),('guarda_vida')) m(modality)
    left join classified x on x.student_id=c.student_id and x.modality=m.modality
    group by c.student_id,c.student_number,c.war_name,m.modality
  ), student_rows as (
    select student_id,student_number,war_name,jsonb_object_agg(modality,jsonb_build_object(
      'average',average,'sum',total,'count',included,'excludedCount',excluded,
      'historicalCount',historical,'historicalCommonCount',historical_common,'members',members)) modalities
    from groups group by student_id,student_number,war_name
  )
  select jsonb_build_object('version','media-interna-modalidade-v1',
    'includedCount',(select count(*) from classified where exclusion is null),
    'excludedCount',(select count(*) from classified where exclusion is not null),
    'historicalCommonCount',(select count(*) from classified where exclusion is null and historical_common),
    'groupsWithScores',(select count(*) from groups where included>0),
    'students',coalesce((select jsonb_agg(jsonb_build_object('studentId',student_id,
      'studentNumber',student_number,'warName',war_name,'modalities',modalities)
      order by case when student_number ~ '^[0-9]+$' then student_number::numeric end nulls last,war_name,student_id)
      from student_rows),'[]'),
    'excluded',coalesce((select jsonb_agg(jsonb_build_object('conversionId',r->>'id',
      'studentId',student_id,'studentNumber',r#>>'{source,context,student_number}',
      'warName',r#>>'{source,context,war_name}','modality',modality,'reason',exclusion)
      order by student_id,r->>'id') from classified where exclusion is not null),'[]'));
$$;

-- Um só snapshot para médias, decisões e memória individual da tela.
create function internship_scoring.workspace() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare rows jsonb;
begin
  perform internship_scoring.require_coordination();
  rows := internship_scoring.list();
  return jsonb_build_object('rows',rows,'averages',internship_scoring.modality_averages(rows),
    'calculatedAt',statement_timestamp());
end $$;
create function public.internship_score_workspace() returns jsonb
language sql security invoker set search_path='' as $$ select internship_scoring.workspace() $$;
revoke all on function internship_scoring.modality_averages(jsonb),internship_scoring.workspace(),public.internship_score_workspace() from public,anon,authenticated;
grant execute on function internship_scoring.workspace(),public.internship_score_workspace() to authenticated;
notify pgrst,'reload schema';
