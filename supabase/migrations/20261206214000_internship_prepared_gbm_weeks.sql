-- A prepared line is a planning choice only. The weekly publisher creates the shifts.
create table public.internship_prepared_week_slots (
  program_id uuid not null references public.internship_programs(id),
  week_start date not null check (extract(isodow from week_start) = 1),
  shift_date date not null check (shift_date between week_start and week_start + 6),
  site_id uuid not null,
  template_id uuid not null,
  student_id uuid not null references public.students(id),
  complementary boolean not null,
  primary key (program_id, shift_date, site_id, template_id),
  foreign key (site_id, program_id) references public.internship_sites(id, program_id),
  foreign key (template_id, program_id) references public.internship_shift_templates(id, program_id)
);
alter table public.internship_prepared_week_slots enable row level security;
revoke all on public.internship_prepared_week_slots from public, anon, authenticated, service_role;
grant select on public.internship_prepared_week_slots to authenticated;
create policy prepared_weeks_managers on public.internship_prepared_week_slots for select to authenticated
  using ((select public.internship_can_manage()));
create trigger planning_write_lock before insert or update or delete on public.internship_prepared_week_slots
  for each statement execute function internship_private.planning_write_lock();

create function public.internship_prepared_gbm_weeks(p_program_id uuid)
returns table(week_start date, shift_date date, site_id uuid, template_code text, student_id uuid, complementary boolean)
language sql stable security invoker set search_path = '' as $$
  select p.week_start,p.shift_date,p.site_id,t.code,p.student_id,p.complementary
  from public.internship_prepared_week_slots p
  join public.internship_shift_templates t on t.id=p.template_id
  where p.program_id=p_program_id
  order by p.shift_date,t.counting_start_time,p.site_id,t.code;
$$;
revoke all on function public.internship_prepared_gbm_weeks(uuid) from public, anon, service_role;
grant execute on function public.internship_prepared_gbm_weeks(uuid) to authenticated;

-- Raise the weekday capacity to two only for the exact planned pair. The normal
-- resource overlap, cadet eligibility and publication guards still run for both shifts.
do $migration$
declare
  routine regprocedure := 'public.internship_schedule_gbm_shift(uuid,text,uuid,uuid,timestamptz,timestamptz,uuid,text,uuid)'::regprocedure;
  body text := pg_get_functiondef(routine);
  marker text := '  perform pg_advisory_xact_lock(hashtext(p_site_id::text || p_activity_code || v_local_date::text));';
  addition text := $fragment$
  if exists (select 1 from public.internship_shift_templates where id=p_template_id and code like 'COMP-%')
     and not exists (
       select 1 from public.internship_prepared_week_slots where program_id=p_program_id
         and shift_date=v_local_date and site_id=p_site_id and template_id=p_template_id and complementary
     ) then
    raise exception 'Turno complementar fora das vagas preparadas para este GBM e data.' using errcode='23514';
  end if;
  if v_daily_limit=1 and exists (
    select 1 from public.internship_prepared_week_slots current_slot
    join public.internship_prepared_week_slots paired using (program_id,shift_date,site_id)
    join public.internship_shift_templates other_template on other_template.id=paired.template_id
    join public.internship_shifts booked on booked.program_id=paired.program_id
      and booked.site_id=paired.site_id and booked.template_id=paired.template_id and booked.status='publicado'
      and (booked.starts_at at time zone v_program.timezone)::date=paired.shift_date
    where current_slot.program_id=p_program_id and current_slot.shift_date=v_local_date
      and current_slot.site_id=p_site_id and current_slot.template_id=p_template_id
      and paired.complementary <> current_slot.complementary and other_template.activity_type_id=v_activity.id
  ) then
    v_daily_limit := 2;
  end if;
$fragment$;
begin
  if position(marker in body)=0 then raise exception 'Publicador de GBM incompatível com a preparação semanal.'; end if;
  execute replace(body,marker,marker || addition);
end $migration$;
