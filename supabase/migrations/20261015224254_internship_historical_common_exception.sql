-- Exceção expressa da Coordenação em 15/10/2026, restrita aos 24 históricos já identificados.
-- Não é regra do Anexo IV. Aproveitamento oficial depende de formalização futura.
alter table public.internship_score_conversions
  drop constraint internship_score_conversions_calculation_version_check;
alter table public.internship_score_conversions add constraint internship_score_conversions_calculation_version_check
  check (calculation_version in ('pacote1-v1','pacote1-historico-comum-v1'));

create function internship_scoring.historical_common(p_source jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare result jsonb := internship_scoring.calculate(p_source);
begin
  -- Nenhuma outra incompatibilidade pode ser dispensada pela exceção.
  if result->>'formVersion' is distinct from '2'
    or result->'reasons' is distinct from '["Menos de 50% dos critérios técnicos observados."]'::jsonb
    or result#>>'{common,valid}' is distinct from 'true'
    or result#>>'{technical,applicable}' is distinct from '2'
    or result#>>'{technical,notObserved}' is distinct from '2' then
    raise exception 'Registro incompatível com a exceção histórica do bloco comum.' using errcode='23514';
  end if;
  -- shiftScore continua nulo: a regra regular 40/60 não produziu nota válida.
  return result || jsonb_build_object(
    'calculationVersion','pacote1-historico-comum-v1',
    'recordScore',result->'commonScore','status','calculada','reasons','[]'::jsonb,
    'historicalException',jsonb_build_object(
      'label','Nota histórica calculada exclusivamente pelo bloco comum',
      'weights',jsonb_build_object('common',1,'technical',0),
      'standardRuleReasons',result->'reasons',
      'officialFormalizationRequired',true,
      'basis','Orientação expressa da Coordenação em 15/10/2026 para estes 24 registros históricos. A exceção não está prevista no Anexo IV; aproveitamento oficial depende de formalização.'));
end $$;

create table public.internship_score_historical_scope (
  conversion_id uuid primary key references public.internship_score_conversions(id) on delete restrict,
  source_hash text not null,
  authorized_at date not null default '2026-10-15',
  captured_at timestamptz not null default now(),
  reason text not null default 'Coordenação autorizou em 15/10/2026, exclusivamente para os 24 registros históricos identificados, nota interna igual à média do bloco comum (100%), preservando os dois N técnicos e os conceitos originais. Exceção não prevista no Anexo IV; aproveitamento oficial depende de formalização.'
);
alter table public.internship_score_historical_scope enable row level security;
revoke all on public.internship_score_historical_scope from public,anon,authenticated;
grant select on public.internship_score_historical_scope to authenticated;
create policy coordination_only on public.internship_score_historical_scope for select to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.active and p.role='coordenacao'));

-- Congela o conjunto existente. Novas avaliações nunca ingressam automaticamente nesta exceção.
-- IDs são obtidos do banco; não há IDs gerados fixos na migration.
do $$ declare n integer; total integer; begin
  perform pg_advisory_xact_lock(154015,1);
  lock table public.internship_evaluations in share mode;
  select count(*) into total from public.internship_score_conversions;
  insert into public.internship_score_historical_scope(conversion_id,source_hash)
  select c.id,c.source_hash from public.internship_score_conversions c
  join public.internship_score_batches b on b.id=c.batch_id
  where c.calculation_version='pacote1-v1' and c.revision=1 and b.applicability='historica'
    and c.result->'reasons'='["Menos de 50% dos critérios técnicos observados."]'::jsonb
    and c.result#>>'{common,valid}'='true' and c.result#>>'{technical,notObserved}'='2'
    and not exists(select 1 from public.internship_score_conversions x where x.supersedes_id=c.id)
    and not exists(select 1 from public.internship_score_reviews r where r.conversion_id=c.id)
    and c.source_hash=encode(extensions.digest(internship_scoring.snapshot(c.evaluation_id)::text,'sha256'),'hex');
  get diagnostics n = row_count;
  if (total=0 and n<>0) or (total>0 and n<>24) then
    raise exception 'O conjunto histórico mudou: esperados 24 registros sem decisões; encontrados %.',n;
  end if;
end $$;

create function internship_scoring.historical_preview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare c record; rows jsonb := '[]'; blocked jsonb := '[]'; done integer := 0; data jsonb; hash text;
begin
  perform internship_scoring.require_coordination();
  for c in select x.*,s.source_hash approved_hash from public.internship_score_historical_scope s
    join public.internship_score_conversions x on x.id=s.conversion_id order by x.id loop
    if exists(select 1 from public.internship_score_conversions where supersedes_id=c.id and calculation_version='pacote1-historico-comum-v1') then
      done := done+1;
      continue;
    end if;
    data := internship_scoring.snapshot(c.evaluation_id);
    hash := encode(extensions.digest(data::text,'sha256'),'hex');
    if hash is distinct from c.approved_hash
      or exists(select 1 from public.internship_score_reviews where conversion_id=c.id)
      or exists(select 1 from public.internship_score_conversions where supersedes_id=c.id) then
      blocked := blocked || jsonb_build_array(jsonb_build_object('conversionId',c.id,
        'reason','Origem, revisão ou decisão mudou desde a autorização; analisar sem sobrescrever.'));
      continue;
    end if;
    rows := rows || jsonb_build_array(jsonb_build_object('conversionId',c.id,'evaluationId',c.evaluation_id,
      'source',data,'sourceHash',hash,'result',internship_scoring.historical_common(data)));
  end loop;
  data := jsonb_build_object('kind','pacote1-historico-comum-v1','rows',rows,'blocked',blocked,'completed',done);
  return data || jsonb_build_object('previewHash',encode(extensions.digest(data::text,'sha256'),'hex'),
    'scopeCount',(select count(*) from public.internship_score_historical_scope));
end $$;

create function internship_scoring.historical_process(p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare preview jsonb; item jsonb; batch uuid; n integer; c public.internship_score_conversions; basis text;
begin
  perform internship_scoring.require_coordination();
  perform pg_advisory_xact_lock(154015,1);
  select id into batch from public.internship_score_batches where preview_hash=p_hash;
  if batch is not null then return jsonb_build_object('batchId',batch,'repeated',true); end if;
  lock table public.internship_evaluations in share mode;
  -- Review também bloqueia a conversão: uma decisão concorrente não será sobrescrita.
  perform x.id from public.internship_score_conversions x
    join public.internship_score_historical_scope s on s.conversion_id=x.id for update of x;
  preview := internship_scoring.historical_preview();
  if p_hash is null or p_hash is distinct from preview->>'previewHash' then
    raise exception 'A simulação histórica ficou desatualizada. Simule novamente.' using errcode='40001'; end if;
  if jsonb_array_length(preview->'blocked')>0 then
    raise exception 'Há decisões ou origens alteradas no conjunto autorizado. Analise as pendências.' using errcode='23514'; end if;
  n := jsonb_array_length(preview->'rows');
  if n=0 then return jsonb_build_object('inserted',0,'repeated',false); end if;
  select reason into basis from public.internship_score_historical_scope order by conversion_id limit 1;
  insert into public.internship_score_batches(preview_hash,applicability,reason,created_by)
    values(p_hash,'historica',basis,auth.uid()) returning id into batch;
  for item in select * from jsonb_array_elements(preview->'rows') loop
    select * into strict c from public.internship_score_conversions where id=(item->>'conversionId')::uuid;
    insert into public.internship_score_conversions(evaluation_id,student_id,assignment_id,batch_id,
      revision,supersedes_id,calculation_version,source_hash,source_snapshot,result,created_by)
    values(c.evaluation_id,c.student_id,c.assignment_id,batch,c.revision+1,c.id,
      'pacote1-historico-comum-v1',item->>'sourceHash',item->'source',item->'result',auth.uid());
  end loop;
  return jsonb_build_object('batchId',batch,'inserted',n,'repeated',false);
end $$;

-- A conferência interna não transforma a exceção histórica em regra vigente.
create function internship_scoring.guard_historical_review() returns trigger
language plpgsql set search_path='' as $$ begin
  if exists(select 1 from public.internship_score_conversions c where c.id=new.conversion_id
    and c.calculation_version='pacote1-historico-comum-v1')
    and (new.applicability<>'historica' or new.effective_from is not null) then
    raise exception 'Exceção exclusivamente histórica interna. Aproveitamento oficial depende de formalização em etapa futura.' using errcode='23514';
  end if;
  return new;
end $$;
create trigger guard_historical_review before insert or update on public.internship_score_reviews
for each row execute function internship_scoring.guard_historical_review();

create function public.internship_score_historical_preview() returns jsonb language sql security invoker set search_path='' as $$ select internship_scoring.historical_preview() $$;
create function public.internship_score_historical_process(p_hash text) returns jsonb language sql security invoker set search_path='' as $$ select internship_scoring.historical_process(p_hash) $$;
revoke all on function internship_scoring.historical_common(jsonb),internship_scoring.historical_preview(),internship_scoring.historical_process(text),internship_scoring.guard_historical_review() from public,anon,authenticated;
grant execute on function internship_scoring.historical_preview(),internship_scoring.historical_process(text) to authenticated;
revoke all on function public.internship_score_historical_preview(),public.internship_score_historical_process(text) from public,anon,authenticated;
grant execute on function public.internship_score_historical_preview(),public.internship_score_historical_process(text) to authenticated;
notify pgrst,'reload schema';
