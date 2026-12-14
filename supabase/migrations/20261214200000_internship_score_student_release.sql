-- Nota do estágio ao aluno (Anexo IV), preparada com a publicação FECHADA.
-- Nada fica visível ao aluno até a Coordenação publicar explicitamente para cada cadete.
-- A nota publicada é um retrato imutável (versão), que só muda por nova publicação ou retirada.

-- Lista de conversões filtrável por cadete; list() passa a delegar sem mudar o resultado.
create function internship_scoring.list_for(p_student uuid) returns jsonb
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
    from public.internship_score_conversions c join public.internship_score_batches b on b.id=c.batch_id
    where p_student is null or c.student_id=p_student),'[]');
end $$;
revoke all on function internship_scoring.list_for(uuid) from public,anon,authenticated;

create or replace function internship_scoring.list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select internship_scoring.list_for(null)
$$;

create table public.internship_score_releases (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  version integer not null check (version > 0),
  payload jsonb not null,
  reason text not null check (length(btrim(reason)) between 10 and 2000),
  published_at timestamptz not null default statement_timestamp(),
  published_by uuid not null references auth.users(id),
  withdrawn_at timestamptz,
  withdrawn_by uuid references auth.users(id),
  withdraw_reason text,
  check ((withdrawn_at is null) = (withdrawn_by is null) and (withdrawn_at is null) = (withdraw_reason is null)),
  unique (student_id, version)
);
create unique index internship_score_releases_one_active on public.internship_score_releases(student_id) where withdrawn_at is null;
alter table public.internship_score_releases enable row level security;
revoke all on public.internship_score_releases from public,anon,authenticated;
grant select on public.internship_score_releases to authenticated;
create policy coordination_only on public.internship_score_releases for select to authenticated
  using (exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'coordenacao'));

-- Retrato calculado, sem gravar. Mesmos membros das médias internas (modality_averages).
create function internship_scoring.release_payload(p_student uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_rows jsonb; v_student jsonb; v_mods jsonb; v_final numeric; v_not jsonb; v_blockers jsonb := '[]';
  v_unconverted integer;
begin
  perform internship_scoring.require_coordination();
  if p_student is null or not exists(select 1 from public.students where id = p_student) then
    raise exception 'Cadete não encontrado.' using errcode = '23514';
  end if;
  select coalesce(jsonb_agg(r), '[]') into v_rows
    from jsonb_array_elements(internship_scoring.list_for(p_student)) r
    where r->>'superseded' = 'false' and r#>>'{result,modality}' in ('usb','ar','guarda_vida');
  v_student := internship_scoring.modality_averages(v_rows)->'students'->0;

  select jsonb_agg(jsonb_build_object('code', m.code, 'label', m.label,
      'score', v_student#>array['modalities',m.code,'average'],
      'count', coalesce((v_student#>>array['modalities',m.code,'count'])::integer, 0),
      'services', coalesce((select jsonb_agg(jsonb_build_object(
          'evaluationId', mem->>'evaluationId', 'startsAt', mem->>'startsAt',
          'commonScore', round((r#>>'{result,commonScore}')::numeric, 2),
          'technicalScore', round((r#>>'{result,technicalScore}')::numeric, 2),
          'score', round((mem->>'score')::numeric, 2)) order by mem->>'startsAt', mem->>'evaluationId')
        from jsonb_array_elements(coalesce(v_student#>array['modalities',m.code,'members'], '[]')) mem
        join jsonb_array_elements(v_rows) r on r->>'id' = mem->>'conversionId'), '[]'))
    order by m.ord)
    into v_mods
    from (values (1,'usb','USB / APH'),(2,'ar','AR / Salvamento'),(3,'guarda_vida','Prevenção Aquática')) m(ord, code, label);

  -- Anexo IV, 8.2: média das três modalidades; 6.4: duas casas ao final do cálculo.
  select case when count(*) filter (where e->>'score' is not null) = 3
    then round(avg((e->>'score')::numeric), 2) end
    into v_final from jsonb_array_elements(v_mods) e;

  select coalesce(jsonb_agg(jsonb_build_object('evaluationId', r->>'evaluationId',
      'startsAt', r#>>'{source,context,starts_at}', 'modality', r#>>'{result,modality}',
      'reason', case when (r#>>'{result,common,observed}')::integer * 2 < (r#>>'{result,common,applicable}')::integer
          or (coalesce((r#>>'{result,technical,applicable}')::integer, 0) > 0
            and (r#>>'{result,technical,observed}')::integer * 2 < (r#>>'{result,technical,applicable}')::integer)
        then 'observacao_minima' else 'pendencia' end)
      order by r#>>'{source,context,starts_at}', r->>'evaluationId'), '[]')
    into v_not
    from jsonb_array_elements(v_rows) r
    where not exists (select 1 from jsonb_array_elements(v_mods) m, jsonb_array_elements(m->'services') s
      where s->>'evaluationId' = r->>'evaluationId');

  select coalesce(jsonb_agg(format('Sem nota válida em %s.', e->>'label')), '[]') into v_blockers
    from jsonb_array_elements(v_mods) e where e->>'score' is null;
  if exists (select 1 from jsonb_array_elements(v_not) n where n->>'reason' = 'pendencia') then
    v_blockers := v_blockers || to_jsonb('Há registro fora da média por pendência diferente da observação mínima; resolva na revisão antes de publicar.'::text);
  end if;
  select count(*) into v_unconverted from public.internship_evaluations e
    where e.student_id = p_student and e.status = 'liberada'
      and not exists (select 1 from public.internship_score_conversions c where c.evaluation_id = e.id);
  if v_unconverted > 0 then
    v_blockers := v_blockers || to_jsonb(format('%s avaliação(ões) liberada(s) ainda sem conversão.', v_unconverted));
  end if;

  return jsonb_build_object('version', 'nota-estagio-anexo-iv-v1', 'studentId', p_student,
    'studentNumber', v_student->>'studentNumber', 'warName', v_student->>'warName',
    'finalScore', v_final,
    'band', case when v_final is null then null
      when v_final >= 9 then jsonb_build_object('label','Desempenho superior','range','9,00 a 10,00')
      when v_final >= 7 then jsonb_build_object('label','Desempenho esperado','range','7,00 a 8,99')
      when v_final >= 5 then jsonb_build_object('label','Necessita reforço formativo','range','5,00 a 6,99')
      else jsonb_build_object('label','Desempenho insuficiente','range','0,00 a 4,99') end,
    'modalities', v_mods, 'notComputed', v_not, 'blockers', v_blockers,
    'calculatedAt', statement_timestamp());
end $$;
revoke all on function internship_scoring.release_payload(uuid) from public,anon;
grant execute on function internship_scoring.release_payload(uuid) to authenticated;

create function internship_scoring.publish_release(p_students uuid[], p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare st uuid; v_payload jsonb; v_last public.internship_score_releases; v_published integer := 0; v_unchanged integer := 0;
begin
  perform internship_scoring.require_coordination();
  if p_students is null or cardinality(p_students) = 0 or length(btrim(coalesce(p_reason, ''))) not between 10 and 2000 then
    raise exception 'Selecione os cadetes e registre o fundamento da publicação (mínimo de 10 caracteres).' using errcode = '23514';
  end if;
  perform pg_advisory_xact_lock(hashtext('internship_score_releases'));
  foreach st in array (select array_agg(distinct x order by x) from unnest(p_students) x) loop
    v_payload := internship_scoring.release_payload(st);
    if jsonb_array_length(v_payload->'blockers') > 0 then
      raise exception 'Nada foi publicado. %: %', coalesce(v_payload->>'warName', st::text), v_payload#>>'{blockers,0}'
        using errcode = '23514';
    end if;
    v_payload := v_payload - 'blockers' - 'studentId';
    select * into v_last from public.internship_score_releases where student_id = st and withdrawn_at is null;
    if v_last.id is not null and (v_last.payload - 'calculatedAt') = (v_payload - 'calculatedAt') then
      v_unchanged := v_unchanged + 1;
      continue;
    end if;
    if v_last.id is not null then
      update public.internship_score_releases set withdrawn_at = statement_timestamp(), withdrawn_by = auth.uid(),
        withdraw_reason = 'Substituída por nova versão publicada.' where id = v_last.id;
    end if;
    insert into public.internship_score_releases(student_id, version, payload, reason, published_by)
      values (st, coalesce((select max(version) from public.internship_score_releases where student_id = st), 0) + 1,
        v_payload, btrim(p_reason), auth.uid());
    v_published := v_published + 1;
  end loop;
  return jsonb_build_object('published', v_published, 'unchanged', v_unchanged);
end $$;
revoke all on function internship_scoring.publish_release(uuid[], text) from public,anon;
grant execute on function internship_scoring.publish_release(uuid[], text) to authenticated;

create function internship_scoring.withdraw_release(p_students uuid[], p_reason text) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v_count integer;
begin
  perform internship_scoring.require_coordination();
  if p_students is null or cardinality(p_students) = 0 or length(btrim(coalesce(p_reason, ''))) not between 10 and 2000 then
    raise exception 'Selecione os cadetes e registre o motivo da retirada (mínimo de 10 caracteres).' using errcode = '23514';
  end if;
  update public.internship_score_releases set withdrawn_at = statement_timestamp(), withdrawn_by = auth.uid(),
    withdraw_reason = btrim(p_reason)
    where student_id = any(p_students) and withdrawn_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function internship_scoring.withdraw_release(uuid[], text) from public,anon;
grant execute on function internship_scoring.withdraw_release(uuid[], text) to authenticated;

create function public.internship_score_release_preview(p_student_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$ select internship_scoring.release_payload(p_student_id) $$;
create function public.internship_score_release_publish(p_student_ids uuid[], p_reason text) returns jsonb
language sql volatile security invoker set search_path = '' as $$ select internship_scoring.publish_release(p_student_ids, p_reason) $$;
create function public.internship_score_release_withdraw(p_student_ids uuid[], p_reason text) returns integer
language sql volatile security invoker set search_path = '' as $$ select internship_scoring.withdraw_release(p_student_ids, p_reason) $$;

-- Leitura do aluno: somente o próprio retrato publicado e vigente; nada antes da publicação.
create function public.internship_my_score() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and active and role = 'aluno') then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  return (select r.payload || jsonb_build_object('publishedAt', r.published_at, 'releaseVersion', r.version)
    from public.internship_score_releases r
    where r.student_id = public.current_student_id() and r.withdrawn_at is null);
end $$;

revoke all on function public.internship_score_release_preview(uuid), public.internship_score_release_publish(uuid[], text),
  public.internship_score_release_withdraw(uuid[], text), public.internship_my_score() from public,anon;
grant execute on function public.internship_score_release_preview(uuid), public.internship_score_release_publish(uuid[], text),
  public.internship_score_release_withdraw(uuid[], text), public.internship_my_score() to authenticated;

notify pgrst, 'reload schema';
