-- Ficha v3: I=0, fundamentação de R/I e arredondamento decimal.
-- Não atualiza avaliações, conversões ou decisões existentes.
-- A versão da ficha não comprova vigência acadêmica.

create or replace function public.internship_validate_evaluation(p_ratings jsonb,p_guidance text,p_incident boolean,p_incident_note text) returns void
language plpgsql immutable set search_path=public as $$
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
end$$;

create or replace function public.internship_validate_evaluation_details(
  p_details jsonb, p_activity_code text
) returns void
language plpgsql immutable set search_path = public as $$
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
$$;

create function public.internship_validate_evaluation_basis(p_ratings jsonb,p_details jsonb,p_guidance text) returns void
language plpgsql immutable set search_path='' as $$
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
end $$;
revoke all on function public.internship_validate_evaluation_basis(jsonb,jsonb,text) from public,anon,authenticated;
-- As funções antigas são apenas internas aos wrappers com validação completa.
revoke all on function public.internship_submit_evaluation(text,text,text,jsonb,text,boolean,text,boolean), public.internship_record_paper_evaluation(uuid,text,text,jsonb,text,boolean,text,text) from public,anon,authenticated;

create or replace function public.internship_submit_evaluation_v2(
  p_token text, p_evaluator_name text, p_evaluator_unit text,
  p_ratings jsonb, p_guidance text, p_incident boolean,
  p_incident_note text, p_confirmed boolean, p_details jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_activity_code text;
begin
  if p_details->>'formVersion' is distinct from '3' then
    raise exception 'Atualize a página para utilizar a ficha atual.' using errcode='23514';
  end if;
  if p_details->>'evaluatorFunction' = 'nao_informado'
    or p_details->>'feedbackGiven' = 'nao_informado' then
    raise exception 'O avaliador deve informar sua função e a devolutiva ao cadete.'
      using errcode = '23514';
  end if;
  v_id := public.internship_submit_evaluation(
    p_token,p_evaluator_name,p_evaluator_unit,p_ratings,p_guidance,
    p_incident,p_incident_note,p_confirmed
  );
  select activity.code into v_activity_code
    from public.internship_evaluations evaluation
    join public.internship_assignments assignment on assignment.id = evaluation.assignment_id
    join public.internship_shifts shift_row on shift_row.id = assignment.shift_id
    join public.internship_activity_types activity on activity.id = shift_row.activity_type_id
    where evaluation.id = v_id;
  perform public.internship_validate_evaluation_details(p_details,v_activity_code);
  perform public.internship_validate_evaluation_basis(p_ratings,p_details,p_guidance);
  update public.internship_evaluations set details = p_details where id = v_id;
  return v_id;
end;
$$;

create or replace function public.internship_record_paper_evaluation_v2(
  p_assignment_id uuid, p_evaluator_name text, p_evaluator_unit text,
  p_ratings jsonb, p_guidance text, p_incident boolean,
  p_incident_note text, p_paper_reference text, p_details jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_activity_code text;
begin
  v_id := public.internship_record_paper_evaluation(
    p_assignment_id,p_evaluator_name,p_evaluator_unit,p_ratings,p_guidance,
    p_incident,p_incident_note,p_paper_reference
  );
  select activity.code into v_activity_code
    from public.internship_evaluations evaluation
    join public.internship_assignments assignment on assignment.id = evaluation.assignment_id
    join public.internship_shifts shift_row on shift_row.id = assignment.shift_id
    join public.internship_activity_types activity on activity.id = shift_row.activity_type_id
    where evaluation.id = v_id;
  perform public.internship_validate_evaluation_details(p_details,v_activity_code);
  perform public.internship_validate_evaluation_basis(p_ratings,p_details,p_guidance);
  update public.internship_evaluations set details = p_details where id = v_id;
  return v_id;
end;
$$;

alter table public.internship_score_conversions drop constraint internship_score_conversions_calculation_version_check;
alter table public.internship_score_conversions add constraint internship_score_conversions_calculation_version_check check(calculation_version in ('pacote1-v1','pacote1-historico-comum-v1','anexo-iv-ficha3-v1'));

create function internship_scoring.calculate_legacy(p_source jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  common_block jsonb; technical_block jsonb; reasons jsonb := '[]';
  service text; activity text := p_source #>> '{context,activity_name}';
  keys text[] := '{}'; form_version text; details jsonb := p_source->'details';
  compatible boolean := true; common_score numeric; technical_score numeric;
begin
  form_version := case when details='{}'::jsonb then '1' else details->>'formVersion' end;
  service := case when activity ~* '^USB\M' then 'usb' when activity ~* '^AR\M' then 'ar'
    when activity ~* '(guarda[- ]?vidas?|serviço de praia|praia)' then 'guarda_vida' else 'desconhecida' end;
  if form_version='2' and jsonb_typeof(details->'formVersion')='number' then
    keys := case service when 'usb' then array['usb_abordagem','usb_cuidado']
      when 'ar' then array['ar_preparo','ar_apoio']
      when 'guarda_vida' then array['praia_prevencao','praia_apoio'] else '{}' end;
  elsif form_version='1' then
    compatible := false; reasons := reasons || '"Ficha v1 sem bloco técnico; não é possível calcular nota do plantão."'::jsonb;
  else
    compatible := false; reasons := reasons || '"Versão da ficha não identificada com segurança."'::jsonb;
  end if;
  if service='desconhecida' then
    compatible := false; reasons := reasons || '"Modalidade sem correspondência segura com o bloco técnico."'::jsonb;
  end if;
  common_block := internship_scoring.block(p_source->'ratings',array['pontualidade','seguranca','tecnica','equipe','postura','aprendizagem']);
  technical_block := internship_scoring.block(details->'technicalRatings',keys);
  if (common_block->>'missing')::integer>0 or (technical_block->>'missing')::integer>0 then
    reasons := reasons || '"Ficha incompleta: campo vazio não equivale a N ou zero."'::jsonb;
  end if;
  if (common_block->>'unknown')::integer>0 or (technical_block->>'unknown')::integer>0
    or jsonb_array_length(common_block->'extraKeys')>0 or jsonb_array_length(technical_block->'extraKeys')>0 then
    reasons := reasons || '"Critério ou conceito não reconhecido na versão da ficha."'::jsonb;
  end if;
  if (common_block->>'observed')::integer*2 < (common_block->>'applicable')::integer then
    reasons := reasons || '"Menos de 50% dos critérios comuns observados."'::jsonb;
  end if;
  if cardinality(keys)>0 and (technical_block->>'observed')::integer*2<cardinality(keys) then
    reasons := reasons || '"Menos de 50% dos critérios técnicos observados."'::jsonb;
  end if;
  if p_source->>'status' is distinct from 'liberada' then
    reasons := reasons || '"Avaliação de origem ainda não liberada ou devolvida/revogada."'::jsonb;
  end if;
  if p_source->>'submitted_at' is null then
    reasons := reasons || '"Avaliação sem data de envio."'::jsonb;
  end if;
  if coalesce((p_source->>'duplicate_assignment')::boolean,false) then
    reasons := reasons || '"Há mais de uma avaliação respondida para a participação; conferir versões."'::jsonb;
  end if;
  common_score := (common_block->>'score')::numeric;
  technical_score := (technical_block->>'score')::numeric;
  return jsonb_build_object('calculationVersion','pacote1-v1','formVersion',form_version,
    'modality',service,'common',common_block,'technical',technical_block,
    'commonScore',case when form_version in ('1','2') then common_score end,
    'technicalScore',case when compatible then technical_score end,
    'shiftScore',case when compatible and jsonb_array_length(reasons)=0 and common_score is not null
      and technical_score is not null then common_score*0.40+technical_score*0.60 end,
    'status',case when compatible and jsonb_array_length(reasons)=0 and common_score is not null
      and technical_score is not null then 'calculada' else 'pendente' end,
    'reasons',reasons,'weights',jsonb_build_object('common',0.40,'technical',0.60),
    'minimumCoverage',0.50,'points',jsonb_build_object('acima',10,'esperado',8,'reforco',5),
    'parameterSource','Parâmetros expressos da Coordenação para o Pacote 1; não atribuídos à Norma.',
    'insufficientConcept','I=0 foi informado como parâmetro, mas não existe nas fichas v1/v2 e não foi acrescentado.',
    'academicEffect',false);
end $$;

create function internship_scoring.block_v3(p_answers jsonb, p_keys text[]) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  k text; v jsonb; label text; points numeric; total numeric := 0;
  observed integer := 0; missing integer := 0; unobserved integer := 0;
  unknown integer := 0; items jsonb := '[]'; extra text[] := '{}';
  applicable integer := cardinality(p_keys); valid boolean;
begin
  if jsonb_typeof(p_answers) = 'object' then
    select coalesce(array_agg(key order by key),'{}') into extra
      from jsonb_object_keys(p_answers) key where not (key = any(p_keys));
  elsif p_answers is not null and p_answers <> 'null'::jsonb then
    unknown := 1;
  end if;
  foreach k in array p_keys loop
    v := case when jsonb_typeof(p_answers)='object' then p_answers->k end;
    label := v #>> '{}'; points := null;
    if v is null or v='null'::jsonb or (jsonb_typeof(v)='string' and btrim(label)='') then
      missing := missing + 1;
    elsif jsonb_typeof(v)='string' and label='nao_observado' then
      unobserved := unobserved + 1;
    elsif jsonb_typeof(v)='string' and label in ('acima','esperado','reforco','insuficiente') then
      points := case label when 'acima' then 10 when 'esperado' then 8 when 'reforco' then 5 else 0 end;
      total := total + points; observed := observed + 1;
    else unknown := unknown + 1;
    end if;
    items := items || jsonb_build_array(jsonb_build_object(
      'key',k,'answer',v,'points',points,
      'state',case when points is not null then 'observado'
        when label='nao_observado' and jsonb_typeof(v)='string' then 'nao_observado'
        when v is null or v='null'::jsonb or (jsonb_typeof(v)='string' and btrim(label)='') then 'vazio'
        else 'desconhecido' end));
  end loop;
  valid := applicable>0 and observed*2>=applicable and missing=0 and unknown=0 and cardinality(extra)=0;
  return jsonb_build_object('criteria',items,'applicable',applicable,'observed',observed,
    'missing',missing,'notObserved',unobserved,'unknown',unknown,'extraKeys',to_jsonb(extra),
    'coverage',case when applicable>0 then observed::numeric/applicable end,
    'sum',total,'valid',valid,'score',case when valid then round(total/observed,2) end);
end $$;

create function internship_scoring.calculate_v3(p_source jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  common_block jsonb; technical_block jsonb; reasons jsonb := '[]';
  service text; activity text := p_source #>> '{context,activity_name}';
  keys text[] := '{}'; form_version text; details jsonb := p_source->'details';
  compatible boolean := true; common_score numeric; technical_score numeric;
begin
  form_version := case when details='{}'::jsonb then '1' else details->>'formVersion' end;
  service := case when activity ~* '^USB\M' then 'usb' when activity ~* '^AR\M' then 'ar'
    when activity ~* '(guarda[- ]?vidas?|serviço de praia|praia)' then 'guarda_vida' else 'desconhecida' end;
  if form_version='3' and jsonb_typeof(details->'formVersion')='number' then
    keys := case service when 'usb' then array['usb_abordagem','usb_cuidado']
      when 'ar' then array['ar_preparo','ar_apoio']
      when 'guarda_vida' then array['praia_prevencao','praia_apoio'] else '{}' end;
  elsif form_version='1' then
    compatible := false; reasons := reasons || '"Ficha v1 sem bloco técnico; não é possível calcular nota do plantão."'::jsonb;
  else
    compatible := false; reasons := reasons || '"Versão da ficha não identificada com segurança."'::jsonb;
  end if;
  if service='desconhecida' then
    compatible := false; reasons := reasons || '"Modalidade sem correspondência segura com o bloco técnico."'::jsonb;
  end if;
  common_block := internship_scoring.block_v3(p_source->'ratings',array['pontualidade','seguranca','tecnica','equipe','postura','aprendizagem']);
  technical_block := internship_scoring.block_v3(details->'technicalRatings',keys);
  if (common_block->>'missing')::integer>0 or (technical_block->>'missing')::integer>0 then
    reasons := reasons || '"Ficha incompleta: campo vazio não equivale a N ou zero."'::jsonb;
  end if;
  if (common_block->>'unknown')::integer>0 or (technical_block->>'unknown')::integer>0
    or jsonb_array_length(common_block->'extraKeys')>0 or jsonb_array_length(technical_block->'extraKeys')>0 then
    reasons := reasons || '"Critério ou conceito não reconhecido na versão da ficha."'::jsonb;
  end if;
  if (common_block->>'observed')::integer*2 < (common_block->>'applicable')::integer then
    reasons := reasons || '"Menos de 50% dos critérios comuns observados."'::jsonb;
  end if;
  if cardinality(keys)>0 and (technical_block->>'observed')::integer*2<cardinality(keys) then
    reasons := reasons || '"Menos de 50% dos critérios técnicos observados."'::jsonb;
  end if;
  if p_source->>'status' is distinct from 'liberada' then
    reasons := reasons || '"Avaliação de origem ainda não liberada ou devolvida/revogada."'::jsonb;
  end if;
  if p_source->>'submitted_at' is null then
    reasons := reasons || '"Avaliação sem data de envio."'::jsonb;
  end if;
  if coalesce((p_source->>'duplicate_assignment')::boolean,false) then
    reasons := reasons || '"Há mais de uma avaliação respondida para a participação; conferir versões."'::jsonb;
  end if;
  if exists(select 1 from jsonb_array_elements((common_block->'criteria') || (technical_block->'criteria')) r where r->>'answer' in ('reforco','insuficiente'))
    and (length(btrim(coalesce(p_source->>'guidance','')))<5 or length(btrim(coalesce(details->>'observedFact','')))<5) then
    reasons := reasons || '"R ou I sem fato observado e orientação/providência."'::jsonb;
  end if;
  common_score := (common_block->>'score')::numeric;
  technical_score := (technical_block->>'score')::numeric;
  return jsonb_build_object('calculationVersion','anexo-iv-ficha3-v1','formVersion',form_version,
    'modality',service,'common',common_block,'technical',technical_block,
    'commonScore',case when form_version='3' then common_score end,
    'technicalScore',case when compatible then technical_score end,
    'shiftScore',case when compatible and jsonb_array_length(reasons)=0 and common_score is not null
      and technical_score is not null then round(common_score*0.40+technical_score*0.60,2) end,
    'status',case when compatible and jsonb_array_length(reasons)=0 and common_score is not null
      and technical_score is not null then 'calculada' else 'pendente' end,
    'reasons',reasons,'weights',jsonb_build_object('common',0.40,'technical',0.60),
    'minimumCoverage',0.50,'points',jsonb_build_object('acima',10,'esperado',8,'reforco',5,'insuficiente',0),
    'parameterSource','Anexo IV, itens 3, 5 e 6; ficha v3, com critérios agrupados preservados.',
    'rounding',jsonb_build_object('decimals',2,'mode','matematico','stages',jsonb_build_array('common','technical','shift')),
    'academicEffect',false);
end $$;

create or replace function internship_scoring.calculate(p_source jsonb) returns jsonb
language sql immutable set search_path='' as $$
  select case when p_source#>'{details,formVersion}'='3'::jsonb
    then internship_scoring.calculate_v3(p_source)
    else internship_scoring.calculate_legacy(p_source) end;
$$;
revoke all on function internship_scoring.calculate_legacy(jsonb),internship_scoring.calculate_v3(jsonb),internship_scoring.block_v3(jsonb,text[]) from public,anon,authenticated;

create or replace function internship_scoring.process(p_hash text,p_applicability text,p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare preview jsonb; item jsonb; batch uuid; n integer; computed integer;
begin
  perform internship_scoring.require_coordination();
  if p_applicability is null or p_applicability not in ('historica','nao_confirmada')
    or length(btrim(coalesce(p_reason,''))) not between 5 and 2000 then
    raise exception 'Informe a aplicação e a justificativa do lote.' using errcode='23514'; end if;
  perform pg_advisory_xact_lock(154015,1);
  select id into batch from public.internship_score_batches where preview_hash=p_hash;
  if batch is not null then return jsonb_build_object('batchId',batch,'repeated',true); end if;
  -- Impede alteração ou inserção concorrente da origem entre simulação e gravação.
  lock table public.internship_evaluations in share mode;
  preview := internship_scoring.preview();
  if p_hash is null or p_hash is distinct from preview->>'previewHash' then
    raise exception 'A simulação ficou desatualizada. Simule novamente.' using errcode='40001'; end if;
  n := jsonb_array_length(preview->'rows');
  if n=0 then return jsonb_build_object('inserted',0,'calculated',0,'pending',0); end if;
  insert into public.internship_score_batches(preview_hash,applicability,reason,created_by)
    values(p_hash,p_applicability,btrim(p_reason),auth.uid()) returning id into batch;
  computed := 0;
  for item in select * from jsonb_array_elements(preview->'rows') loop
    insert into public.internship_score_conversions(evaluation_id,student_id,assignment_id,batch_id,
      revision,calculation_version,source_hash,source_snapshot,result,created_by)
    values((item->>'evaluationId')::uuid,(item#>>'{source,student_id}')::uuid,
      (item#>>'{source,assignment_id}')::uuid,batch,1,item#>>'{result,calculationVersion}',item->>'sourceHash',item->'source',item->'result',auth.uid());
    if item#>>'{result,status}'='calculada' then computed := computed+1; end if;
  end loop;
  return jsonb_build_object('batchId',batch,'inserted',n,'calculated',computed,'pending',n-computed,'repeated',false);
end $$;

create or replace function internship_scoring.recalculate(p_id uuid,p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c public.internship_score_conversions; snapshot jsonb; hash text; new_id uuid;
begin
  perform internship_scoring.require_coordination();
  if length(btrim(coalesce(p_reason,''))) not between 5 and 2000 then
    raise exception 'Justifique a correção.' using errcode='23514'; end if;
  perform pg_advisory_xact_lock(154015,1);
  lock table public.internship_evaluations in share mode;
  select * into c from public.internship_score_conversions where id=p_id for update;
  if c.id is null or exists(select 1 from public.internship_score_conversions where supersedes_id=p_id) then
    raise exception 'Conversão indisponível ou substituída.' using errcode='23514'; end if;
  if (select decision from public.internship_score_reviews where conversion_id=p_id order by sequence desc limit 1)='desfeita' then
    raise exception 'Restaure explicitamente antes de recalcular.' using errcode='23514'; end if;
  snapshot := internship_scoring.snapshot(c.evaluation_id);
  hash := encode(extensions.digest(snapshot::text,'sha256'),'hex');
  if hash=c.source_hash then raise exception 'A origem não mudou; nenhuma revisão necessária.' using errcode='23514'; end if;
  insert into public.internship_score_conversions(evaluation_id,student_id,assignment_id,batch_id,revision,
    supersedes_id,calculation_version,source_hash,source_snapshot,result,created_by)
  values(c.evaluation_id,(snapshot->>'student_id')::uuid,(snapshot->>'assignment_id')::uuid,c.batch_id,c.revision+1,
    c.id,internship_scoring.calculate(snapshot)->>'calculationVersion',hash,snapshot,internship_scoring.calculate(snapshot),auth.uid()) returning id into new_id;
  insert into public.internship_score_reviews(conversion_id,sequence,decision,applicability,evidence,reason,created_by)
    values(new_id,1,'pendente','nao_confirmada','Nova revisão; decisões anteriores preservadas no histórico.',btrim(p_reason),auth.uid());
  return new_id;
end $$;

create or replace function internship_scoring.auto_convert(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare policy public.internship_score_automation; prior public.internship_score_conversions; data jsonb; hash text; batch uuid;
begin
  select * into policy from public.internship_score_automation where id;
  if policy.id is null then return; end if;
  select * into prior from public.internship_score_conversions c where evaluation_id=p_id
    and not exists(select 1 from public.internship_score_conversions x where x.supersedes_id=c.id) for update;
  -- Só retoma uma pendência de origem ainda não liberada, sem qualquer decisão.
  -- Uma nota já homologada, revogada ou corrigida nunca é substituída pela automação.
  if prior.id is not null and (prior.result->>'status'<>'pendente'
    or prior.source_snapshot->>'status'='liberada'
    or exists(select 1 from public.internship_score_reviews r join public.internship_score_conversions c on c.id=r.conversion_id where c.evaluation_id=p_id)) then return; end if;
  data := internship_scoring.snapshot(p_id);
  if data->>'status' is distinct from 'liberada' or data->>'submitted_at' is null then return; end if;
  hash := encode(extensions.digest(data::text,'sha256'),'hex');
  insert into public.internship_score_batches(preview_hash,applicability,reason,created_by)
  values('automatico-v1:' || p_id::text || ':' || hash,'nao_confirmada',
    'Conversão automática após liberação da avaliação. Homologação interna do cálculo; vigência e aproveitamento acadêmico não presumidos. Autorização: ' || policy.reason,
    policy.created_by) returning id into batch;
  insert into public.internship_score_conversions(evaluation_id,student_id,assignment_id,batch_id,revision,calculation_version,source_hash,source_snapshot,result,created_by,supersedes_id,automation_id)
  values(p_id,(data->>'student_id')::uuid,(data->>'assignment_id')::uuid,batch,coalesce(prior.revision,0)+1,internship_scoring.calculate(data)->>'calculationVersion',hash,data,internship_scoring.calculate(data),policy.created_by,prior.id,policy.id);
end $$;

create function internship_scoring.modality_averages_v1(p_rows jsonb) returns jsonb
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

create or replace function internship_scoring.modality_averages(p_rows jsonb) returns jsonb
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
      'average',round(average,2),'unroundedAverage',average,'sum',total,'count',included,'excludedCount',excluded,
      'historicalCount',historical,'historicalCommonCount',historical_common,'members',members)) modalities
    from groups group by student_id,student_number,war_name
  )
  select jsonb_build_object('version','media-interna-modalidade-v2',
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

create or replace function internship_scoring.with_overall_partial(p_averages jsonb) returns jsonb
language sql immutable security invoker set search_path='' as $$
  select jsonb_set(p_averages,'{students}',coalesce((
    select jsonb_agg(s || jsonb_build_object('overall',(
      select jsonb_build_object(
        'average',round(avg((member->>'score')::numeric),2),'unroundedAverage',avg((member->>'score')::numeric),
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

revoke all on function internship_scoring.modality_averages_v1(jsonb) from public,anon,authenticated;
revoke all on function public.internship_validate_evaluation(jsonb,text,boolean,text),public.internship_validate_evaluation_details(jsonb,text) from public,anon,authenticated;
notify pgrst,'reload schema';
