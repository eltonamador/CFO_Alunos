-- Pacote 1: registro interno separado. Não modifica fichas, horas ou notas acadêmicas.
-- Parâmetros fornecidos pela Coordenação em 15/10/2026, não extraídos da Norma.
create schema internship_scoring;
revoke all on schema internship_scoring from public, anon;
grant usage on schema internship_scoring to authenticated;

create function internship_scoring.require_coordination() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and active and role = 'coordenacao'
  ) then raise exception 'Acesso exclusivo da Coordenação.' using errcode = '42501'; end if;
end $$;

create table public.internship_score_batches (
  id uuid primary key default gen_random_uuid(),
  preview_hash text not null unique,
  applicability text not null check (applicability in ('historica','nao_confirmada')),
  reason text not null check (length(btrim(reason)) between 5 and 2000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table public.internship_score_conversions (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.internship_evaluations(id) on delete restrict,
  student_id uuid not null references public.students(id) on delete restrict,
  assignment_id uuid not null references public.internship_assignments(id) on delete restrict,
  batch_id uuid not null references public.internship_score_batches(id) on delete restrict,
  revision integer not null check (revision > 0),
  supersedes_id uuid unique references public.internship_score_conversions(id) on delete restrict,
  calculation_version text not null check (calculation_version = 'pacote1-v1'),
  source_hash text not null,
  source_snapshot jsonb not null,
  result jsonb not null,
  academic_effect boolean not null default false check (academic_effect = false),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (evaluation_id, revision)
);
create index internship_score_conversions_student on public.internship_score_conversions(student_id);
create index internship_score_conversions_assignment on public.internship_score_conversions(assignment_id);
create index internship_score_conversions_batch on public.internship_score_conversions(batch_id);
create table public.internship_score_reviews (
  id uuid primary key default gen_random_uuid(),
  conversion_id uuid not null references public.internship_score_conversions(id) on delete restrict,
  sequence integer not null,
  decision text not null check (decision in ('conferida','pendente','desfeita','restaurada')),
  applicability text not null check (applicability in ('historica','vigente','nao_confirmada')),
  effective_from timestamptz,
  evidence text not null check (length(btrim(evidence)) between 5 and 2000),
  reason text not null check (length(btrim(reason)) between 5 and 2000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(conversion_id,sequence),
  check (applicability <> 'vigente' or effective_from is not null)
);
-- Auditoria própria: não copiar pontuações para audit_logs, acessível a outros perfis.
do $$ declare t text; begin
  foreach t in array array['internship_score_batches','internship_score_conversions','internship_score_reviews'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy coordination_only on public.%I for select to authenticated using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = ''coordenacao''))',t);
  end loop;
end $$;

-- O catálogo congelado corresponde às fichas 0080 / 0104 / 0114.
-- O campo legado "tecnica" é Materiais e prontificação, um único critério COMUM.
create function internship_scoring.block(p_answers jsonb, p_keys text[]) returns jsonb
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
    elsif jsonb_typeof(v)='string' and label in ('acima','esperado','reforco') then
      points := case label when 'acima' then 10 when 'esperado' then 8 else 5 end;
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
    'sum',total,'valid',valid,'score',case when valid then total/observed end);
end $$;

create function internship_scoring.calculate(p_source jsonb) returns jsonb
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

create function internship_scoring.snapshot(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',e.id,'assignment_id',e.assignment_id,'student_id',e.student_id,
    'version',e.version,'context',e.context,'source',e.source,'status',e.status,'ratings',e.ratings,
    'details',e.details,'created_at',e.created_at,'created_by',e.created_by,
    'submitted_at',e.submitted_at,'evaluator_name',e.evaluator_name,'evaluator_unit',e.evaluator_unit,
    'guidance',e.guidance,'incident',e.incident,'incident_note',e.incident_note,
    'paper_reference',e.paper_reference,'reviewed_at',e.reviewed_at,'reviewed_by',e.reviewed_by,
    'review_note',e.review_note,'duplicate_assignment',
    (select count(*)>1 from public.internship_evaluations x where x.assignment_id=e.assignment_id
      and (x.submitted_at is not null or x.ratings is not null)))
  from public.internship_evaluations e where e.id=p_id;
$$;

create function internship_scoring.preview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare rows jsonb;
begin
  perform internship_scoring.require_coordination();
  select coalesce(jsonb_agg(jsonb_build_object('evaluationId',e.id,'source',s.data,
    'sourceHash',encode(extensions.digest(s.data::text,'sha256'),'hex'),
    'result',internship_scoring.calculate(s.data)) order by e.id),'[]') into rows
  from public.internship_evaluations e cross join lateral (select internship_scoring.snapshot(e.id) data) s
  where (e.submitted_at is not null or e.ratings is not null)
    and not exists(select 1 from public.internship_score_conversions c where c.evaluation_id=e.id);
  return jsonb_build_object('rows',rows,'previewHash',encode(extensions.digest(rows::text,'sha256'),'hex'),
    'ignoredInvites',(select count(*) from public.internship_evaluations where submitted_at is null and ratings is null));
end $$;

create function internship_scoring.process(p_hash text,p_applicability text,p_reason text) returns jsonb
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
      (item#>>'{source,assignment_id}')::uuid,batch,1,'pacote1-v1',item->>'sourceHash',item->'source',item->'result',auth.uid());
    if item#>>'{result,status}'='calculada' then computed := computed+1; end if;
  end loop;
  return jsonb_build_object('batchId',batch,'inserted',n,'calculated',computed,'pending',n-computed,'repeated',false);
end $$;

create function internship_scoring.review(p_id uuid,p_expected integer,p_decision text,
 p_applicability text,p_effective_from timestamptz,p_evidence text,p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.internship_score_conversions; seq integer; last_decision text; starts timestamptz;
begin
  perform internship_scoring.require_coordination();
  select * into c from public.internship_score_conversions where id=p_id for update;
  if c.id is null or exists(select 1 from public.internship_score_conversions where supersedes_id=p_id) then
    raise exception 'Conversão indisponível ou substituída.' using errcode='23514'; end if;
  select coalesce(max(sequence),0) into seq from public.internship_score_reviews where conversion_id=p_id;
  if p_expected is distinct from seq then raise exception 'Conferência desatualizada. Atualize a página.' using errcode='40001'; end if;
  select decision into last_decision from public.internship_score_reviews where conversion_id=p_id order by sequence desc limit 1;
  if p_decision is null or p_decision not in ('conferida','pendente','desfeita','restaurada')
    or p_applicability is null or p_applicability not in ('historica','vigente','nao_confirmada')
    or length(btrim(coalesce(p_reason,''))) not between 5 and 2000
    or length(btrim(coalesce(p_evidence,''))) not between 5 and 2000 then
    raise exception 'Informe decisão, fundamento e motivo.' using errcode='23514'; end if;
  if (last_decision='desfeita' and p_decision<>'restaurada')
    or (p_decision='restaurada' and last_decision is distinct from 'desfeita') then
    raise exception 'Restaure explicitamente a conversão desfeita.' using errcode='23514'; end if;
  if p_decision='conferida' then
    if c.result->>'status'<>'calculada' or p_applicability='nao_confirmada' then
      raise exception 'Resolva as pendências antes de conferir.' using errcode='23514'; end if;
    if c.source_hash is distinct from encode(extensions.digest(internship_scoring.snapshot(c.evaluation_id)::text,'sha256'),'hex') then
      raise exception 'Origem alterada. Recalcule em nova revisão.' using errcode='40001'; end if;
  end if;
  if p_applicability='vigente' then
    begin starts := (c.source_snapshot#>>'{context,starts_at}')::timestamptz;
    exception when others then starts := null; end;
    if p_effective_from is null or starts is null or starts<p_effective_from then
      raise exception 'A vigência comprovada deve alcançar a realização do plantão.' using errcode='23514'; end if;
  end if;
  insert into public.internship_score_reviews(conversion_id,sequence,decision,applicability,effective_from,evidence,reason,created_by)
    values(p_id,seq+1,p_decision,p_applicability,p_effective_from,btrim(p_evidence),btrim(p_reason),auth.uid());
end $$;

create function internship_scoring.recalculate(p_id uuid,p_reason text) returns uuid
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
    c.id,'pacote1-v1',hash,snapshot,internship_scoring.calculate(snapshot),auth.uid()) returning id into new_id;
  insert into public.internship_score_reviews(conversion_id,sequence,decision,applicability,evidence,reason,created_by)
    values(new_id,1,'pendente','nao_confirmada','Nova revisão; decisões anteriores preservadas no histórico.',btrim(p_reason),auth.uid());
  return new_id;
end $$;

create function internship_scoring.list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform internship_scoring.require_coordination();
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'evaluationId',c.evaluation_id,
    'assignmentId',c.assignment_id,'studentId',c.student_id,'revision',c.revision,'supersedesId',c.supersedes_id,
    'batchId',c.batch_id,'createdAt',c.created_at,'createdBy',c.created_by,'source',c.source_snapshot,
    'result',c.result,'sourceChanged',c.source_hash is distinct from encode(extensions.digest(internship_scoring.snapshot(c.evaluation_id)::text,'sha256'),'hex'),
    'superseded',exists(select 1 from public.internship_score_conversions x where x.supersedes_id=c.id),
    'initialApplicability',b.applicability,'batchReason',b.reason,
    'reviews',coalesce((select jsonb_agg(to_jsonb(r) order by r.sequence desc) from public.internship_score_reviews r where r.conversion_id=c.id),'[]'))
    order by c.source_snapshot#>>'{context,starts_at}' desc,c.evaluation_id,c.revision desc)
    from public.internship_score_conversions c join public.internship_score_batches b on b.id=c.batch_id),'[]');
end $$;

-- As entradas públicas são invoker; privilégio de escrita fica em funções privadas estreitas.
create function public.internship_score_preview() returns jsonb language sql security invoker set search_path='' as $$ select internship_scoring.preview() $$;
create function public.internship_score_process(p_hash text,p_applicability text,p_reason text) returns jsonb language sql security invoker set search_path='' as $$ select internship_scoring.process(p_hash,p_applicability,p_reason) $$;
create function public.internship_score_list() returns jsonb language sql security invoker set search_path='' as $$ select internship_scoring.list() $$;
create function public.internship_score_review(p_id uuid,p_expected integer,p_decision text,p_applicability text,p_effective_from timestamptz,p_evidence text,p_reason text) returns void language sql security invoker set search_path='' as $$ select internship_scoring.review(p_id,p_expected,p_decision,p_applicability,p_effective_from,p_evidence,p_reason) $$;
create function public.internship_score_recalculate(p_id uuid,p_reason text) returns uuid language sql security invoker set search_path='' as $$ select internship_scoring.recalculate(p_id,p_reason) $$;
revoke all on all functions in schema internship_scoring from public,anon,authenticated;
grant execute on function internship_scoring.preview(),internship_scoring.process(text,text,text),internship_scoring.list(),internship_scoring.review(uuid,integer,text,text,timestamptz,text,text),internship_scoring.recalculate(uuid,text) to authenticated;
revoke all on function public.internship_score_preview(),public.internship_score_process(text,text,text),public.internship_score_list(),public.internship_score_review(uuid,integer,text,text,timestamptz,text,text),public.internship_score_recalculate(uuid,text) from public,anon,authenticated;
grant execute on function public.internship_score_preview(),public.internship_score_process(text,text,text),public.internship_score_list(),public.internship_score_review(uuid,integer,text,text,timestamptz,text,text),public.internship_score_recalculate(uuid,text) to authenticated;
notify pgrst,'reload schema';
