-- Current production validators; disposable test fixture only.
CREATE OR REPLACE FUNCTION public.internship_validate_evaluation(p_ratings jsonb, p_guidance text, p_incident boolean, p_incident_note text)
 RETURNS void
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
begin
 if p_ratings is null or jsonb_typeof(p_ratings)<>'object' then raise exception 'Responda aos seis critérios.' using errcode='23514'; end if;
 if (select count(*) from jsonb_object_keys(p_ratings))<>6 or not p_ratings ?& array['pontualidade','seguranca','tecnica','equipe','postura','aprendizagem']
 or exists(select 1 from jsonb_each(p_ratings) x where jsonb_typeof(x.value)<>'string' or x.value #>> '{}' not in ('insuficiente','reforco','esperado','acima','nao_observado')) then
 raise exception 'Responda aos seis critérios.' using errcode='23514'; end if;
 if length(coalesce(p_guidance,''))>1000 or length(coalesce(p_incident_note,''))>1000 then raise exception 'Texto acima do limite.' using errcode='23514'; end if;
 if exists(select 1 from jsonb_each_text(p_ratings) x where x.value in ('reforco','insuficiente')) and length(btrim(coalesce(p_guidance,'')))<5 then
 raise exception 'Informe a orientação para o reforço.' using errcode='23514'; end if;
 if p_incident is null or (p_incident and length(btrim(coalesce(p_incident_note,'')))<5) then
 raise exception 'Descreva a situação e a providência adotada.' using errcode='23514'; end if;
end$function$;

CREATE OR REPLACE FUNCTION public.internship_validate_evaluation_basis(p_ratings jsonb, p_details jsonb, p_guidance text)
 RETURNS void
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
begin
  if p_details->>'formVersion'<>'3' and exists(select 1 from jsonb_each_text(p_ratings) r where value='insuficiente') then
    raise exception 'Insuficiente exige a nova versão da ficha.' using errcode='23514';
  end if;
  if exists(select 1 from jsonb_each_text(p_ratings || (p_details->'technicalRatings')) r where value in ('reforco','insuficiente')) then
    if length(btrim(coalesce(p_guidance,'')))<5 then
      raise exception 'Informe a orientação ou providência para R ou I.' using errcode='23514';
    end if;
    if p_details->>'formVersion'='3' and length(btrim(coalesce(p_details->>'observedFact','')))<5 then
      raise exception 'Descreva o fato observado para R ou I.' using errcode='23514';
    end if;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.internship_validate_evaluation_details(p_details jsonb, p_activity_code text)
 RETURNS void
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare
  v_expected text[];
begin
  if p_details is null or jsonb_typeof(p_details) <> 'object' then
    raise exception 'Dados complementares da avaliação inválidos.' using errcode = '23514';
  end if;
  if (select count(*) from jsonb_object_keys(p_details)) <> (case when p_details->>'formVersion'='3' then 11 else 10 end)
    or not p_details ?& array[
      'formVersion','evaluatorFunction','evaluatorFunctionOther','vehiclePrefix',
      'occurrenceCount','activities','technicalRatings','positiveNote',
      'feedbackGiven','coordinationNotified'
    ] or jsonb_typeof(p_details->'formVersion') <> 'number'
      or p_details->>'formVersion' not in ('2','3') then
    raise exception 'Dados complementares da avaliação inválidos.' using errcode = '23514';
  end if;
  if p_details->>'evaluatorFunction' is null
    or p_details->>'evaluatorFunction' not in
      ('comandante','chefe','outro','nao_informado')
    or jsonb_typeof(p_details->'evaluatorFunctionOther') <> 'string'
    or length(btrim(p_details->>'evaluatorFunctionOther')) > 80
    or (p_details->>'evaluatorFunction' = 'outro'
      and length(btrim(p_details->>'evaluatorFunctionOther')) < 3)
    or jsonb_typeof(p_details->'vehiclePrefix') <> 'string'
    or length(btrim(p_details->>'vehiclePrefix')) > 30
    or jsonb_typeof(p_details->'positiveNote') <> 'string'
    or length(btrim(p_details->>'positiveNote')) > 1000
    or p_details->>'feedbackGiven' is null
    or p_details->>'feedbackGiven' not in ('sim','nao','nao_informado')
    or jsonb_typeof(p_details->'coordinationNotified') <> 'boolean' then
    raise exception 'Identificação ou devolutiva inválida.' using errcode = '23514';
  end if;
  if jsonb_typeof(p_details->'activities') <> 'array' then
    raise exception 'Resumo das atividades inválido.' using errcode = '23514';
  end if;
  if jsonb_typeof(p_details->'occurrenceCount') <> 'number'
    or (p_details->>'occurrenceCount') !~ '^[0-9]{1,2}$'
    or jsonb_array_length(p_details->'activities') > 5
    or exists (
      select 1 from jsonb_array_elements(p_details->'activities') item
      where jsonb_typeof(item) <> 'string'
        or item #>> '{}' not in ('materiais','cena','apoio','comunicacao','prontificacao')
    ) or (select count(distinct item #>> '{}')
      from jsonb_array_elements(p_details->'activities') item)
      <> jsonb_array_length(p_details->'activities') then
    raise exception 'Resumo das atividades inválido.' using errcode = '23514';
  end if;
  if p_details->>'formVersion'='2' and p_details ? 'observedFact' then
    raise exception 'Campo indisponível na ficha anterior.' using errcode='23514';
  end if;
  if p_details->>'formVersion'='3' and (not p_details ? 'observedFact'
    or jsonb_typeof(p_details->'observedFact') <> 'string'
    or length(p_details->>'observedFact') > 1000) then
    raise exception 'Fato observado inválido.' using errcode='23514';
  end if;
  v_expected := case p_activity_code
    when 'usb' then array['usb_abordagem','usb_cuidado']
    when 'ar' then array['ar_preparo','ar_apoio']
    when 'guarda_vida' then array['praia_prevencao','praia_apoio']
    else array[]::text[] end;
  if jsonb_typeof(p_details->'technicalRatings') <> 'object' then
    raise exception 'Responda aos critérios técnicos aplicáveis ao serviço.' using errcode = '23514';
  end if;
  if (select count(*) from jsonb_object_keys(p_details->'technicalRatings'))
      <> cardinality(v_expected)
    or (cardinality(v_expected) > 0
      and not (p_details->'technicalRatings') ?& v_expected)
    or exists (
      select 1 from jsonb_each(p_details->'technicalRatings') answer
      where jsonb_typeof(answer.value) <> 'string'
        or (answer.value #>> '{}' not in ('reforco','esperado','acima','nao_observado')
          and not (p_details->>'formVersion'='3' and answer.value #>> '{}'='insuficiente'))
    ) then
    raise exception 'Responda aos critérios técnicos aplicáveis ao serviço.' using errcode = '23514';
  end if;
end;
$function$;

