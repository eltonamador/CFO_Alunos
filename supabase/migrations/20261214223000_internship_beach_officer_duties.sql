-- Escala do oficial de praia: um oficial responsável por dia, para todos os postos.
-- É uma previsão separada; não altera turnos, planos de operação, participações,
-- pontos, horas ou avaliações já publicados. Quem gravar responde pela alteração,
-- registrada em audit_logs.

create table public.internship_beach_officer_duties (
  id uuid primary key default gen_random_uuid(),
  duty_date date not null unique,
  officer_name text not null check (length(btrim(officer_name)) between 3 and 120),
  phone text not null check (phone ~ '^55[0-9]{10,11}$'),
  updated_by uuid not null references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now()
);
alter table public.internship_beach_officer_duties enable row level security;
revoke all on public.internship_beach_officer_duties from public, anon, authenticated;
grant select, insert, update, delete on public.internship_beach_officer_duties to authenticated;
create policy internship_beach_officer_duties_read on public.internship_beach_officer_duties
  for select to authenticated
  using (public.schedule_active_role() in ('coordenacao', 'aluno'));
create policy internship_beach_officer_duties_write on public.internship_beach_officer_duties
  for all to authenticated
  using (public.schedule_active_role() = 'coordenacao')
  with check (public.schedule_active_role() = 'coordenacao');

create function public.internship_stamp_beach_officer() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null or public.schedule_active_role() is distinct from 'coordenacao' then
    raise exception 'Somente a Coordenação pode cadastrar o oficial de praia.' using errcode = '42501';
  end if;
  new.officer_name := btrim(new.officer_name);
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.internship_stamp_beach_officer() from public, anon, authenticated;
create trigger internship_beach_officer_stamp
  before insert or update on public.internship_beach_officer_duties
  for each row execute function public.internship_stamp_beach_officer();
create trigger internship_beach_officer_audit
  after insert or update or delete on public.internship_beach_officer_duties
  for each row execute function public.internship_audit_change();

notify pgrst, 'reload schema';
