-- Exceções individuais, registradas pela operação administrativa de banco.
-- Não altera a exigência de 24h para os demais pares de compromissos.
create table public.internship_specific_rest_exceptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  outgoing_assignment_id uuid not null unique references public.internship_assignments(id),
  earlier_shift_id uuid not null references public.internship_shifts(id),
  later_assignment_id uuid not null unique references public.internship_assignments(id),
  earlier_starts_at timestamptz not null,
  earlier_ends_at timestamptz not null,
  later_starts_at timestamptz not null,
  later_ends_at timestamptz not null,
  reason text not null check(length(btrim(reason)) between 30 and 500),
  authorized_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (earlier_starts_at < earlier_ends_at and earlier_ends_at < later_starts_at
    and later_starts_at < later_ends_at
    and later_starts_at - earlier_ends_at < interval '24 hours')
);
alter table public.internship_specific_rest_exceptions enable row level security;
revoke all on public.internship_specific_rest_exceptions from public, anon, authenticated;
grant select on public.internship_specific_rest_exceptions to authenticated;
create policy specific_rest_exceptions_coordinator on public.internship_specific_rest_exceptions
  for select to authenticated using (public.internship_is_coordinator());

create function public.internship_specific_rest_exception_immutable() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  raise exception 'A autorização de descanso é imutável.' using errcode='23514';
end;
$$;
revoke all on function public.internship_specific_rest_exception_immutable() from public,anon,authenticated;
create trigger specific_rest_exception_immutable before update or delete
  on public.internship_specific_rest_exceptions for each row
  execute function public.internship_specific_rest_exception_immutable();
create trigger specific_rest_exception_audit after insert
  on public.internship_specific_rest_exceptions for each row
  execute function public.internship_audit_change();

-- A autorização só abrange o substituto, o turno original e a participação
-- posterior identificados, desde que seus intervalos permaneçam idênticos.
create function public.internship_specific_rest_allowed(p_student_id uuid,p_shift_id uuid,p_other_assignment_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists (
    select 1 from public.internship_specific_rest_exceptions e
    join public.internship_assignments outgoing on outgoing.id=e.outgoing_assignment_id
      and outgoing.shift_id=e.earlier_shift_id and outgoing.status='substituida'
      and outgoing.student_id<>e.student_id
    join public.internship_shifts early on early.id=e.earlier_shift_id
      and early.status='publicado' and early.starts_at=e.earlier_starts_at and early.ends_at=e.earlier_ends_at
    join public.internship_assignments later_a on later_a.id=e.later_assignment_id
      and later_a.student_id=e.student_id and later_a.status='prevista'
    join public.internship_shifts later on later.id=later_a.shift_id
      and later.status='publicado' and later.starts_at=e.later_starts_at and later.ends_at=e.later_ends_at
    where e.student_id=p_student_id and (
      (p_shift_id=early.id and p_other_assignment_id=later_a.id)
      or (p_shift_id=later.id and exists (
        select 1 from public.internship_assignments incoming where incoming.id=p_other_assignment_id
          and incoming.shift_id=early.id and incoming.student_id=e.student_id
          and incoming.status='prevista' and incoming.assignment_source='substituicao'
          and incoming.replaces_assignment_id=outgoing.id
      ))
    )
  );
$$;
revoke all on function public.internship_specific_rest_allowed(uuid,uuid,uuid) from public,anon,authenticated;

do $migration$
declare definition text; needle text;
begin
  definition:=pg_get_functiondef('public.internship_check_assignment(uuid,uuid,uuid,text)'::regprocedure);
  needle:=$needle$      and not public.internship_cfsd_t5_history_rest_allowed(p_student_id,p_shift_id,a.id)$needle$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then
    raise exception 'A guarda de descanso mudou; revise antes de aplicar.';
  end if;
  execute replace(definition,needle,needle||E'\n      and not public.internship_specific_rest_allowed(p_student_id,p_shift_id,a.id)');
end;
$migration$;
notify pgrst,'reload schema';
