-- Lembrete dos plantões do estágio com a antecedência escolhida pelo cadete
-- (dias, horas e minutos). Não altera escalas, pontos, horas ou avaliações.
-- O envio (Web Push/e-mail) continua no aplicativo: o pg_cron apenas chama
-- /api/jobs/shift-reminders a cada 5 minutos via pg_net. A URL e o segredo
-- ficam no Vault ('shift_reminders_url' e 'cron_secret'); sem eles, o job não faz nada.

create table public.internship_shift_reminder_preferences (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  lead_minutes integer not null check (lead_minutes between 5 and 10080),
  updated_at timestamptz not null default now()
);
alter table public.internship_shift_reminder_preferences enable row level security;
revoke all on public.internship_shift_reminder_preferences from public, anon, authenticated;
grant select, insert, update, delete on public.internship_shift_reminder_preferences to authenticated;
grant all on public.internship_shift_reminder_preferences to service_role;
create policy internship_shift_reminder_preferences_own
  on public.internship_shift_reminder_preferences for all to authenticated
  using (profile_id = auth.uid() and public.schedule_active_role() = 'aluno')
  with check (profile_id = auth.uid() and public.schedule_active_role() = 'aluno');

create table public.internship_shift_reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.internship_assignments(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  lead_minutes integer not null check (lead_minutes between 5 and 10080),
  channel text not null check (channel in ('web_push','email')),
  recipient_key text not null check (recipient_key ~ '^[0-9a-f]{64}$'),
  status text not null default 'processing'
    check (status in ('processing','sent','failed','cancelled')),
  lease_token uuid not null default gen_random_uuid(),
  attempts integer not null default 1,
  last_error text,
  sent_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (assignment_id, lead_minutes, channel, recipient_key)
);
alter table public.internship_shift_reminder_deliveries enable row level security;
revoke all on public.internship_shift_reminder_deliveries from public, anon, authenticated;
grant select on public.internship_shift_reminder_deliveries to authenticated;
grant all on public.internship_shift_reminder_deliveries to service_role;
create policy internship_shift_reminder_deliveries_coord_read
  on public.internship_shift_reminder_deliveries for select to authenticated
  using (public.schedule_active_role() = 'coordenacao');

-- Plantões publicados cujo horário de lembrete caiu na janela recente.
-- A janela cobre atrasos do agendador; a reserva abaixo impede repetição.
create function public.internship_due_shift_reminders(
  p_now timestamptz default now(), p_window_minutes integer default 15
) returns table(
  profile_id uuid, assignment_id uuid, lead_minutes integer,
  starts_at timestamptz, ends_at timestamptz, activity_name text, site_name text
)
language sql stable security definer set search_path = public
as $$
  select pref.profile_id, a.id, pref.lead_minutes, sh.starts_at, sh.ends_at,
         activity.name, site.name
  from public.internship_shift_reminder_preferences pref
  join public.profiles pr on pr.id = pref.profile_id and pr.active and pr.role = 'aluno'
  join public.internship_assignments a on a.student_id = pr.student_id and a.status = 'prevista'
  join public.internship_shifts sh on sh.id = a.shift_id and sh.status = 'publicado'
  join public.internship_programs p on p.id = sh.program_id and p.status = 'publicado'
  join public.internship_activity_types activity on activity.id = sh.activity_type_id
  join public.internship_sites site on site.id = sh.site_id
  where sh.starts_at > p_now
    and sh.starts_at - make_interval(mins => pref.lead_minutes) <= p_now
    and sh.starts_at - make_interval(mins => pref.lead_minutes)
      > p_now - make_interval(mins => greatest(1, least(coalesce(p_window_minutes, 15), 60)))
  order by sh.starts_at, pref.profile_id
$$;
revoke all on function public.internship_due_shift_reminders(timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.internship_due_shift_reminders(timestamptz, integer)
  to service_role;

-- Uma reserva concorrente ou um retry não repete uma entrega concluída.
create function public.internship_reserve_shift_reminder(
  p_assignment_id uuid, p_profile_id uuid, p_lead_minutes integer,
  p_channel text, p_recipient_key text
) returns table(id uuid, lease_token uuid)
language plpgsql security definer set search_path = public
as $$
begin
  return query
  insert into public.internship_shift_reminder_deliveries as delivery
    (assignment_id, profile_id, lead_minutes, channel, recipient_key)
  values (p_assignment_id, p_profile_id, p_lead_minutes, p_channel, p_recipient_key)
  on conflict (assignment_id, lead_minutes, channel, recipient_key) do update
    set status = 'processing', lease_token = gen_random_uuid(),
        attempts = delivery.attempts + 1, updated_at = now(), last_error = null
    where delivery.attempts < 5 and (delivery.status = 'failed'
      or (delivery.status = 'processing' and delivery.updated_at < now() - interval '5 minutes'))
  returning delivery.id, delivery.lease_token;
end
$$;
revoke all on function public.internship_reserve_shift_reminder(uuid, uuid, integer, text, text)
  from public, anon, authenticated;
grant execute on function public.internship_reserve_shift_reminder(uuid, uuid, integer, text, text)
  to service_role;

create extension if not exists pg_net with schema extensions;

create function internship_private.request_shift_reminders() returns void
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'shift_reminders_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  perform net.http_get(
    url := v_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 55000
  );
end;
$$;
revoke all on function internship_private.request_shift_reminders()
  from public, anon, authenticated, service_role;

select cron.schedule(
  'internship-shift-reminders', '*/5 * * * *',
  'select internship_private.request_shift_reminders();'
);
notify pgrst, 'reload schema';
