-- Reutiliza uma execução ativa sem erro de unicidade, preservando acesso e histórico.
create or replace function public.schedule_request_reprocess(p_document_id uuid, p_method text default 'auto') returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_run_id uuid;
  v_attempt integer;
begin
  if not public.schedule_can_publish() then
    raise exception 'Somente coordenação ativa solicita processamento.' using errcode = '42501';
  end if;
  if p_method not in ('auto','native_text','ocr') then
    raise exception 'Método de processamento inválido.' using errcode = '23514';
  end if;
  perform 1 from public.schedule_documents
    where id = p_document_id and publication_status = 'published'
      and processing_status <> 'superseded' for update;
  if not found then raise exception 'Documento publicado indisponível.' using errcode = '23514'; end if;
  -- O bloqueio do documento serializa pedidos concorrentes do mesmo arquivo.
  select id into v_run_id from public.schedule_processing_runs
    where document_id = p_document_id and status in ('queued','running')
    order by attempt desc limit 1;
  if found then return v_run_id; end if;
  select coalesce(max(attempt), 0) + 1 into v_attempt
    from public.schedule_processing_runs where document_id = p_document_id;
  insert into public.schedule_processing_runs(document_id, attempt, method, requested_by)
    values (p_document_id, v_attempt, p_method, auth.uid()) returning id into v_run_id;
  perform set_config('app.schedule_reason', 'Processamento solicitado', true);
  update public.schedule_documents set processing_status = 'processing' where id = p_document_id;
  return v_run_id;
end
$$;

