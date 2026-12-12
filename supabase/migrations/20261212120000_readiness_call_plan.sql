-- PRONTIDÃO — Plano de Chamada.
-- O plano nasce desativado e invisível aos cadetes. Somente a Coordenação ativa
-- ou desativa manualmente (sem agendamento). Cadetes só leem o plano ativo e só
-- confirmam ciência por função; não há recusa ou indisponibilidade.

create table public.readiness_call_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  activation_label text not null,
  presentation_label text not null,
  uniform text not null,
  materials text[] not null,
  instructions text[] not null default '{}',
  is_active boolean not null default false,
  activated_at timestamptz,
  activated_by uuid references auth.users(id),
  deactivated_at timestamptz,
  deactivated_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
-- No máximo um plano ativo por vez.
create unique index readiness_call_plans_single_active on public.readiness_call_plans ((true)) where is_active;

create table public.readiness_acknowledgements (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.readiness_call_plans(id),
  student_id uuid not null references public.students(id),
  user_id uuid not null references auth.users(id),
  acknowledged_at timestamptz not null default now(),
  unique (plan_id, student_id)
);

create table public.readiness_presences (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.readiness_call_plans(id),
  student_id uuid not null references public.students(id),
  presented_at timestamptz not null default now(),
  registered_by uuid not null references auth.users(id),
  unique (plan_id, student_id)
);

alter table public.readiness_call_plans enable row level security;
alter table public.readiness_acknowledgements enable row level security;
alter table public.readiness_presences enable row level security;

revoke all on public.readiness_call_plans, public.readiness_acknowledgements, public.readiness_presences from anon, authenticated;
grant select on public.readiness_call_plans, public.readiness_acknowledgements, public.readiness_presences to authenticated;

-- Leitura direta apenas para a Coordenação; cadetes usam somente as funções abaixo.
create policy readiness_plans_coord_select on public.readiness_call_plans
  for select to authenticated using (public.internship_is_coordinator());
create policy readiness_acks_coord_select on public.readiness_acknowledgements
  for select to authenticated using (public.internship_is_coordinator());
create policy readiness_presences_coord_select on public.readiness_presences
  for select to authenticated using (public.internship_is_coordinator());

-- Cadete ativo vinculado ao próprio aluno matriculado; null nos demais casos.
create function public.readiness_current_student()
returns uuid language sql stable security definer set search_path = public as $$
  select s.id from public.profiles p join public.students s on s.id = p.student_id
  where p.id = auth.uid() and p.active and p.role = 'aluno'
    and s.deleted_at is null and s.course_status = 'matriculado' and s.situation = 'matriculado';
$$;

-- Ordem de mobilização para o cadete: null enquanto não houver plano ativo.
create function public.readiness_student_view()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'planId', pl.id, 'title', pl.title, 'activationLabel', pl.activation_label,
    'presentationLabel', pl.presentation_label, 'uniform', pl.uniform,
    'materials', to_jsonb(pl.materials), 'instructions', to_jsonb(pl.instructions),
    'acknowledgedAt', ack.acknowledged_at)
  from public.readiness_call_plans pl
  left join public.readiness_acknowledgements ack
    on ack.plan_id = pl.id and ack.student_id = public.readiness_current_student()
  where pl.is_active and public.readiness_current_student() is not null;
$$;

-- Confirmação de ciência: idempotente, horário do servidor, sem duplicidade.
create function public.readiness_acknowledge()
returns timestamptz language plpgsql volatile security definer set search_path = public as $$
declare v_student uuid := public.readiness_current_student(); v_plan uuid; v_at timestamptz;
begin
  if v_student is null then
    raise exception 'Somente cadetes ativos confirmam ciência.' using errcode = '42501';
  end if;
  select id into v_plan from public.readiness_call_plans where is_active for share;
  if v_plan is null then
    raise exception 'Nenhum plano de chamada ativo.' using errcode = '23514';
  end if;
  insert into public.readiness_acknowledgements (plan_id, student_id, user_id)
    values (v_plan, v_student, auth.uid())
    on conflict (plan_id, student_id) do nothing;
  select acknowledged_at into v_at from public.readiness_acknowledgements
    where plan_id = v_plan and student_id = v_student;
  return v_at;
end;
$$;

-- Ativação/desativação manual pela Coordenação, com auditoria.
create function public.readiness_set_active(p_plan_id uuid, p_active boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_before public.readiness_call_plans; v_after public.readiness_call_plans;
begin
  if not public.internship_is_coordinator() then
    raise exception 'Somente a Coordenação ativa o plano de chamada.' using errcode = '42501';
  end if;
  select * into v_before from public.readiness_call_plans where id = p_plan_id for update;
  if v_before.id is null then raise exception 'Plano não encontrado.' using errcode = '23514'; end if;
  if v_before.is_active = p_active then return; end if;
  update public.readiness_call_plans set is_active = p_active,
    activated_at = case when p_active then now() else activated_at end,
    activated_by = case when p_active then auth.uid() else activated_by end,
    deactivated_at = case when p_active then deactivated_at else now() end,
    deactivated_by = case when p_active then deactivated_by else auth.uid() end
  where id = p_plan_id returning * into v_after;
  insert into public.audit_logs (actor_id, actor_role, entity, entity_id, action, before_data, after_data, reason)
  values (auth.uid(), public.current_role(), 'readiness_call_plans', p_plan_id, 'update',
    to_jsonb(v_before), to_jsonb(v_after),
    case when p_active then 'Plano de chamada ATIVADO manualmente pela Coordenação.'
      else 'Plano de chamada DESATIVADO manualmente pela Coordenação.' end);
end;
$$;

-- Apresentação presencial, separada da ciência; registrada pela Coordenação.
create function public.readiness_set_presence(p_plan_id uuid, p_student_id uuid, p_present boolean)
returns timestamptz language plpgsql volatile security definer set search_path = public as $$
declare v_at timestamptz; v_old public.readiness_presences;
begin
  if not public.internship_is_coordinator() then
    raise exception 'Somente a Coordenação registra a apresentação.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.readiness_call_plans where id = p_plan_id)
    or not exists (select 1 from public.students where id = p_student_id and deleted_at is null) then
    raise exception 'Plano ou cadete inválido.' using errcode = '23514';
  end if;
  if p_present then
    insert into public.readiness_presences (plan_id, student_id, registered_by)
      values (p_plan_id, p_student_id, auth.uid())
      on conflict (plan_id, student_id) do nothing;
    select presented_at into v_at from public.readiness_presences where plan_id = p_plan_id and student_id = p_student_id;
  else
    delete from public.readiness_presences where plan_id = p_plan_id and student_id = p_student_id
      returning * into v_old;
    if v_old.id is not null then
      insert into public.audit_logs (actor_id, actor_role, entity, entity_id, action, before_data, after_data, reason)
      values (auth.uid(), public.current_role(), 'readiness_presences', v_old.id, 'delete',
        to_jsonb(v_old), null, 'Registro de apresentação desfeito pela Coordenação.');
    end if;
  end if;
  return v_at;
end;
$$;

revoke all on function public.readiness_current_student(), public.readiness_student_view(),
  public.readiness_acknowledge(), public.readiness_set_active(uuid, boolean),
  public.readiness_set_presence(uuid, uuid, boolean) from public, anon;
grant execute on function public.readiness_student_view(), public.readiness_acknowledge(),
  public.readiness_set_active(uuid, boolean), public.readiness_set_presence(uuid, uuid, boolean) to authenticated;

insert into public.readiness_call_plans (code, title, activation_label, presentation_label, uniform, materials, instructions)
values (
  'prontidao_2026_12_12',
  'Ordem de Mobilização — Plano de Chamada',
  '12/12/2026, às 18h00',
  '20h00, na ABM',
  'Prontidão Cáqui',
  array['Prontidão Cáqui','Prontidão Laranja','Cabo da vida','Capacete','Mochila de selva','Jantar','Café da manhã',
    'Demais materiais que julgar necessários para uma operação de busca em ambiente de selva'],
  array['Todo material deverá estar acondicionado no interior do veículo.']
);

notify pgrst, 'reload schema';
