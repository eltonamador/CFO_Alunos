-- Distingue a escala da Academia da escala DOP de comando do socorro.
update public.schedule_types
set name = 'Superior/Oficial de Dia · Academia',
    description = 'Superior de Dia e Oficial de Dia à Academia.'
where code = 'oficial_dia';

insert into public.schedule_types (code, name, description)
values (
  'superior_comando_socorro',
  'Superior e Comando do Socorro',
  'Superior de Dia, Oficial Chefe do Socorro e Comandante do Socorro nos 1º, 2º e 5º GBMs.'
)
on conflict (code) do update
set name = excluded.name, description = excluded.description, active = true;

-- Cada publicação é imutável. Uma nova publicação pode substituir a previsão
-- de dias sobrepostos sem apagar a fonte nem o histórico anterior.
create table public.internship_officer_rosters (
  id uuid primary key default gen_random_uuid(),
  source_reference text not null check (length(btrim(source_reference)) between 3 and 120),
  period_start date not null,
  period_end date not null,
  source_document_id uuid references public.schedule_documents(id) on delete restrict,
  published_by uuid not null references auth.users(id) on delete restrict,
  published_at timestamptz not null default now(),
  check (period_end >= period_start and period_end <= period_start + 30)
);

create table public.internship_officer_roster_entries (
  roster_id uuid not null references public.internship_officer_rosters(id) on delete restrict,
  duty_date date not null,
  site_code text not null check (site_code in ('superior', 'gbm1', 'gbm2', 'gbm5')),
  responsible_name text not null check (length(btrim(responsible_name)) between 3 and 120),
  phone text not null check (phone ~ '^55[0-9]{10,11}$'),
  is_officer boolean not null,
  primary key (roster_id, duty_date, site_code),
  check (site_code <> 'superior' or is_officer)
);

create index internship_officer_rosters_period_idx
  on public.internship_officer_rosters (period_end, period_start, published_at desc);
create index internship_officer_entries_date_idx
  on public.internship_officer_roster_entries (duty_date, site_code);

alter table public.internship_officer_rosters enable row level security;
alter table public.internship_officer_roster_entries enable row level security;
revoke all on public.internship_officer_rosters from public, anon, authenticated;
revoke all on public.internship_officer_roster_entries from public, anon, authenticated;
grant select on public.internship_officer_rosters, public.internship_officer_roster_entries
  to authenticated;

create policy internship_officer_rosters_read on public.internship_officer_rosters
  for select to authenticated
  using (public.schedule_active_role() in ('coordenacao', 'aluno'));
create policy internship_officer_roster_entries_read on public.internship_officer_roster_entries
  for select to authenticated
  using (public.schedule_active_role() in ('coordenacao', 'aluno'));

create function public.internship_publish_officer_roster(
  p_source_reference text,
  p_period_start date,
  p_period_end date,
  p_source_document_id uuid,
  p_entries jsonb
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_roster_id uuid;
  v_expected integer;
begin
  if auth.uid() is null or public.schedule_active_role() is distinct from 'coordenacao' then
    raise exception 'Somente a Coordenação pode publicar esta escala.' using errcode = '42501';
  end if;
  if p_source_reference is null or length(btrim(p_source_reference)) not between 3 and 120
     or p_period_start is null or p_period_end is null
     or p_period_end < p_period_start or p_period_end > p_period_start + 30 then
    raise exception 'Referência ou período inválido.' using errcode = '22023';
  end if;
  if p_entries is null or jsonb_typeof(p_entries) <> 'array' then
    raise exception 'Informe os responsáveis de cada dia e unidade.' using errcode = '22023';
  end if;
  v_expected := (p_period_end - p_period_start + 1) * 4;
  if jsonb_array_length(p_entries) <> v_expected then
    raise exception 'A escala deve ter quatro responsáveis em cada dia.' using errcode = '22023';
  end if;
  if p_source_document_id is not null and not exists (
    select 1 from public.schedule_documents d
    join public.schedule_types t on t.id = d.schedule_type_id
    where d.id = p_source_document_id
      and d.publication_status = 'published'
      and t.code = 'superior_comando_socorro'
  ) then
    raise exception 'Selecione um PDF DOP publicado neste tipo.' using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_to_recordset(p_entries) as e(
      duty_date text, site_code text, responsible_name text, phone text, is_officer boolean
    )
    where e.duty_date is null or e.duty_date !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
       or e.duty_date::date not between p_period_start and p_period_end
       or e.site_code is null or e.site_code not in ('superior', 'gbm1', 'gbm2', 'gbm5')
       or e.responsible_name is null or length(btrim(e.responsible_name)) not between 3 and 120
       or e.phone is null or e.phone !~ '^55[0-9]{10,11}$'
       or e.is_officer is null or (e.site_code = 'superior' and not e.is_officer)
  ) then
    raise exception 'Revise datas, unidades, responsáveis e telefones.' using errcode = '22023';
  end if;

  insert into public.internship_officer_rosters
    (source_reference, period_start, period_end, source_document_id, published_by)
  values
    (btrim(p_source_reference), p_period_start, p_period_end, p_source_document_id, auth.uid())
  returning id into v_roster_id;

  insert into public.internship_officer_roster_entries
    (roster_id, duty_date, site_code, responsible_name, phone, is_officer)
  select v_roster_id, e.duty_date::date, e.site_code, btrim(e.responsible_name), e.phone,
         e.is_officer
  from jsonb_to_recordset(p_entries) as e(
    duty_date text, site_code text, responsible_name text, phone text, is_officer boolean
  );
  return v_roster_id;
end;
$$;

revoke all on function public.internship_publish_officer_roster(text,date,date,uuid,jsonb)
  from public, anon, authenticated;
grant execute on function public.internship_publish_officer_roster(text,date,date,uuid,jsonb)
  to authenticated;
