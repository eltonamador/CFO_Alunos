-- Importação automática da escala DOP após a conferência estrutural do PDF.
-- A trava no documento torna o reprocessamento idempotente.
create function public.internship_import_officer_roster_from_document(
  p_document_id uuid,
  p_source_reference text,
  p_entries jsonb
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_document public.schedule_documents;
  v_roster_id uuid;
  v_expected integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Importação automática restrita ao processador.' using errcode = '42501';
  end if;
  select d.* into v_document
  from public.schedule_documents d
  join public.schedule_types t on t.id = d.schedule_type_id
  where d.id = p_document_id and t.code = 'superior_comando_socorro'
    and d.publication_status = 'published'
  for update of d;
  if not found then
    raise exception 'PDF DOP publicado não encontrado.' using errcode = '22023';
  end if;
  select r.id into v_roster_id
  from public.internship_officer_rosters r
  where r.source_document_id = p_document_id
  order by r.published_at desc limit 1;
  if found then return v_roster_id; end if;
  if v_document.period_start is null or v_document.period_end is null
     or v_document.period_end < v_document.period_start
     or v_document.period_end > v_document.period_start + 30
     or p_source_reference is null or length(btrim(p_source_reference)) not between 3 and 120
     or p_entries is null or jsonb_typeof(p_entries) <> 'array' then
    raise exception 'Referência, período ou linhas DOP inválidos.' using errcode = '22023';
  end if;
  v_expected := (v_document.period_end - v_document.period_start + 1) * 4;
  if jsonb_array_length(p_entries) <> v_expected then
    raise exception 'A DOP não contém quatro responsáveis por dia.' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_entries) as e(
      duty_date date, site_code text, responsible_name text, phone text, is_officer boolean
    )
    where e.duty_date is null or e.duty_date not between v_document.period_start and v_document.period_end
       or e.site_code is null or e.site_code not in ('superior', 'gbm1', 'gbm2', 'gbm5')
       or e.responsible_name is null or length(btrim(e.responsible_name)) not between 3 and 120
       or e.phone is null or e.phone !~ '^55[0-9]{10,11}$'
       or e.is_officer is null or (e.site_code = 'superior' and not e.is_officer)
  ) then
    raise exception 'Uma linha da DOP tem data, unidade, nome ou telefone inválido.' using errcode = '22023';
  end if;
  if (
    select count(distinct (e.duty_date, e.site_code))
    from jsonb_to_recordset(p_entries) as e(
      duty_date date, site_code text, responsible_name text, phone text, is_officer boolean
    )
  ) <> v_expected then
    raise exception 'A DOP tem posição duplicada ou ausente.' using errcode = '22023';
  end if;
  insert into public.internship_officer_rosters
    (source_reference, period_start, period_end, source_document_id, published_by)
  values
    (btrim(p_source_reference), v_document.period_start, v_document.period_end,
     p_document_id, v_document.published_by)
  returning id into v_roster_id;
  insert into public.internship_officer_roster_entries
    (roster_id, duty_date, site_code, responsible_name, phone, is_officer)
  select v_roster_id, e.duty_date, e.site_code, btrim(e.responsible_name), e.phone,
         e.is_officer
  from jsonb_to_recordset(p_entries) as e(
    duty_date date, site_code text, responsible_name text, phone text, is_officer boolean
  );
  return v_roster_id;
end;
$$;

revoke all on function public.internship_import_officer_roster_from_document(uuid,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.internship_import_officer_roster_from_document(uuid,text,jsonb)
  to service_role;
