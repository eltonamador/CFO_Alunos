-- Autorização da Coordenação: homologação INTERNA automática, revisão por exceção.
-- Não publica pontos aos cadetes nem atribui vigência ou efeito acadêmico.
create table public.internship_score_automation (
  id boolean primary key default true check (id),
  preview_hash text not null,
  reason text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.internship_score_automation enable row level security;
revoke all on public.internship_score_automation from public,anon,authenticated;
grant select on public.internship_score_automation to authenticated;
create policy coordination_only on public.internship_score_automation for select to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.active and p.role='coordenacao'));

alter table public.internship_score_reviews
  add column origin text not null default 'manual' check(origin in ('manual','automatica')),
  add column automation_id boolean references public.internship_score_automation(id),
  add constraint score_review_automation_origin check ((origin='automatica')=(automation_id is not null));
create index internship_score_reviews_automation on public.internship_score_reviews(automation_id);
alter table public.internship_score_conversions add column automation_id boolean references public.internship_score_automation(id);
create index internship_score_conversions_automation on public.internship_score_conversions(automation_id);

-- Chamado somente por funções privadas e triggers; não é endpoint e não aceita notas.
create function internship_scoring.auto_validate(p_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare c public.internship_score_conversions; policy public.internship_score_automation; application text;
begin
  select * into policy from public.internship_score_automation where id;
  if policy.id is null then return false; end if;
  select * into c from public.internship_score_conversions where id=p_id for update;
  if c.id is null or c.result->>'status' is distinct from 'calculada'
    or exists(select 1 from public.internship_score_conversions where supersedes_id=p_id)
    or exists(select 1 from public.internship_score_reviews where conversion_id=p_id)
    -- Recálculos após correção continuam sob decisão explícita da Coordenação.
    or (c.supersedes_id is not null and c.calculation_version<>'pacote1-historico-comum-v1' and c.automation_id is null)
    or c.source_hash is distinct from encode(extensions.digest(internship_scoring.snapshot(c.evaluation_id)::text,'sha256'),'hex') then
    return false;
  end if;
  select applicability into application from public.internship_score_batches where id=c.batch_id;
  insert into public.internship_score_reviews(conversion_id,sequence,decision,applicability,evidence,reason,created_by,origin,automation_id)
  values(c.id,1,'conferida',application,policy.reason,
    'Homologação interna automática da conversão compatível. Revisão por exceção; sem conferência humana individual e sem inclusão na nota oficial.',
    policy.created_by,'automatica',policy.id);
  return true;
end $$;
create function internship_scoring.on_conversion() returns trigger
language plpgsql security definer set search_path='' as $$ begin
  perform internship_scoring.auto_validate(new.id);
  return new;
end $$;
create trigger score_auto_validation after insert on public.internship_score_conversions
for each row execute function internship_scoring.on_conversion();

create function internship_scoring.auto_convert(p_id uuid) returns void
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
  values(p_id,(data->>'student_id')::uuid,(data->>'assignment_id')::uuid,batch,coalesce(prior.revision,0)+1,'pacote1-v1',hash,data,internship_scoring.calculate(data),policy.created_by,prior.id,policy.id);
end $$;
create function internship_scoring.on_evaluation() returns trigger
language plpgsql security definer set search_path='' as $$ begin
  -- O próprio UPDATE/INSERT da avaliação serializa concorrentes da mesma origem.
  -- Não adquire advisory lock: o processador manual bloqueia a tabela de origens.
  perform internship_scoring.auto_convert(new.id);
  return new;
end $$;
create trigger score_on_released_evaluation after insert or update on public.internship_evaluations
for each row when (new.status='liberada' and new.submitted_at is not null)
execute function internship_scoring.on_evaluation();

create function internship_scoring.automation_preview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; queued jsonb; policy jsonb; payload jsonb;
begin
  perform internship_scoring.require_coordination();
  select coalesce(jsonb_agg(r order by r->>'id'),'[]') into rows
    from jsonb_array_elements(internship_scoring.list()) r where not (r->>'superseded')::boolean;
  select coalesce(jsonb_agg(r order by r->>'evaluationId'),'[]') into queued
    from jsonb_array_elements(internship_scoring.preview()->'rows') r
    where r#>>'{source,status}'='liberada' and r#>>'{source,submitted_at}' is not null;
  select to_jsonb(p) into policy from public.internship_score_automation p where id;
  payload := jsonb_build_object('rows',rows,'queued',queued,'policy',policy);
  return jsonb_build_object('policy',policy,'previewHash',encode(extensions.digest(payload::text,'sha256'),'hex'),
    'eligible',(select count(*) from jsonb_array_elements(rows) r where r#>>'{result,status}'='calculada'
      and not (r->>'sourceChanged')::boolean and jsonb_array_length(r->'reviews')=0
      and (r->>'supersedesId' is null or r#>>'{result,calculationVersion}'='pacote1-historico-comum-v1')),
    'preservedDecisions',(select count(*) from jsonb_array_elements(rows) r where jsonb_array_length(r->'reviews')>0),
    'pending',(select count(*) from jsonb_array_elements(rows) r where r#>>'{result,status}'='pendente' or (r->>'sourceChanged')::boolean),
    'queued',jsonb_array_length(queued));
end $$;
create function internship_scoring.automation_enable(p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare preview jsonb; policy public.internship_score_automation; c record; n integer:=0; queued integer:=0;
begin
  perform internship_scoring.require_coordination();
  lock table public.internship_evaluations in share mode;
  perform pg_advisory_xact_lock(154015,1);
  select * into policy from public.internship_score_automation where id;
  if policy.id then return jsonb_build_object('repeated',true,'validated',0); end if;
  -- Mesmo bloqueio de review(): decisões concorrentes invalidam a simulação.
  perform id from public.internship_score_conversions order by id for update;
  preview := internship_scoring.automation_preview();
  if p_hash is null or p_hash is distinct from preview->>'previewHash' then
    raise exception 'A simulação mudou. Simule novamente antes de ativar.' using errcode='40001'; end if;
  insert into public.internship_score_automation(preview_hash,reason,created_by)
  values(p_hash,'Orientação expressa da Coordenação em 15/10/2026: homologar internamente as conversões compatíveis atuais e futuras de forma automática, mantendo revisão, revogação e correção por exceção. Pontuação exclusiva da Coordenação, apresentada ao cadete somente pela Coordenação quando houver questionamento. Sem efeito acadêmico automático.',auth.uid());
  for c in select id from public.internship_score_conversions order by id loop
    if internship_scoring.auto_validate(c.id) then n:=n+1; end if;
  end loop;
  for c in select e.id from public.internship_evaluations e where e.status='liberada' and e.submitted_at is not null
    and not exists(select 1 from public.internship_score_conversions x where x.evaluation_id=e.id) order by e.id loop
    perform internship_scoring.auto_convert(c.id); queued:=queued+1;
  end loop;
  return jsonb_build_object('validated',n,'converted',queued,'repeated',false);
end $$;

-- Ações por exceção: reaproveitam o enquadramento e o fundamento registrados.
create function internship_scoring.review_internal(p_id uuid,p_expected integer,p_decision text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare c public.internship_score_conversions; r public.internship_score_reviews; b public.internship_score_batches;
begin
  perform internship_scoring.require_coordination();
  select * into c from public.internship_score_conversions where id=p_id for update;
  select * into r from public.internship_score_reviews where conversion_id=p_id order by sequence desc limit 1;
  select * into b from public.internship_score_batches where id=c.batch_id;
  perform internship_scoring.review(p_id,p_expected,p_decision,coalesce(r.applicability,b.applicability),r.effective_from,
    coalesce(r.evidence,b.reason),p_reason);
end $$;
create function public.internship_score_automation_preview() returns jsonb language sql security invoker set search_path='' as $$ select internship_scoring.automation_preview() $$;
create function public.internship_score_automation_enable(p_hash text) returns jsonb language sql security invoker set search_path='' as $$ select internship_scoring.automation_enable(p_hash) $$;
create function public.internship_score_review_internal(p_id uuid,p_expected integer,p_decision text,p_reason text) returns void language sql security invoker set search_path='' as $$ select internship_scoring.review_internal(p_id,p_expected,p_decision,p_reason) $$;
revoke all on function internship_scoring.auto_validate(uuid),internship_scoring.auto_convert(uuid),internship_scoring.on_conversion(),internship_scoring.on_evaluation(),internship_scoring.automation_preview(),internship_scoring.automation_enable(text),internship_scoring.review_internal(uuid,integer,text,text) from public,anon,authenticated;
grant execute on function internship_scoring.automation_preview(),internship_scoring.automation_enable(text),internship_scoring.review_internal(uuid,integer,text,text) to authenticated;
revoke all on function public.internship_score_automation_preview(),public.internship_score_automation_enable(text),public.internship_score_review_internal(uuid,integer,text,text) from public,anon,authenticated;
grant execute on function public.internship_score_automation_preview(),public.internship_score_automation_enable(text),public.internship_score_review_internal(uuid,integer,text,text) to authenticated;

-- Validar o cálculo interno não comprova a vigência da regra.
create or replace function internship_scoring.review(p_id uuid,p_expected integer,p_decision text,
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
    if c.result->>'status'<>'calculada' then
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


notify pgrst,'reload schema';
