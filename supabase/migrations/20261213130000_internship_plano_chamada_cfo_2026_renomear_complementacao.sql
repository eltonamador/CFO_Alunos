-- Plano de Chamada CFO 2026: o serviço passa a se chamar "Complementação do Estágio com Liderança",
-- a pedido da Coordenação em 13/12/2026. Título, missão, local e equipe são protegidos depois da
-- publicação; as travas são suspensas só nesta transação e só estas duas atividades mudam.
-- Horas homologadas não mudam. Antes/depois fica em audit_logs.
-- A exceção de descanso passa a identificar as atividades pelo id, e não mais pelo título.
create or replace function public.internship_plano_chamada_2026_turn(p_shift uuid, p_student uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists (
    select 1 from public.internship_shifts sh
    join public.internship_cfsd_turns t on t.id=sh.id and t.activity_id=sh.operation_plan_id
    join public.internship_activity_types act on act.id=sh.activity_type_id
      and act.code='apoio_ao_cfsd' and act.training_axis='lideranca'
    where sh.id=p_shift
      and sh.starts_at=timestamptz '2026-12-12 18:00-03'
      and ((sh.operation_plan_id='175ae3a9-68d5-46e3-90b6-fb6cfd413ffa'
          and sh.ends_at=timestamptz '2026-12-13 06:00-03'
          and p_student in ('33333333-3333-3333-3333-333333333314','33333333-3333-3333-3333-333333333306',
            '33333333-3333-3333-3333-333333333307','33333333-3333-3333-3333-333333333313',
            '33333333-3333-3333-3333-333333333329','33333333-3333-3333-3333-333333333304'))
        or (sh.operation_plan_id='78a059a2-707e-4bb5-8641-b453c964b64f'
          and sh.ends_at=timestamptz '2026-12-13 11:00-03'
          and p_student='33333333-3333-3333-3333-333333333326'))
  );
$$;
revoke all on function public.internship_plano_chamada_2026_turn(uuid,uuid) from public,anon,authenticated;

create temp table pc_before on commit drop as
  select 'internship_operation_plans' entity, p.id, to_jsonb(p) j from public.internship_operation_plans p where p.id in ('175ae3a9-68d5-46e3-90b6-fb6cfd413ffa','78a059a2-707e-4bb5-8641-b453c964b64f')
  union all select 'internship_cfsd_turns', t.id, to_jsonb(t) from public.internship_cfsd_turns t where t.activity_id in ('175ae3a9-68d5-46e3-90b6-fb6cfd413ffa','78a059a2-707e-4bb5-8641-b453c964b64f')
  union all select 'internship_sites', s.id, to_jsonb(s) from public.internship_sites s join public.internship_cfsd_activities a on a.site_id=s.id where a.id in ('175ae3a9-68d5-46e3-90b6-fb6cfd413ffa','78a059a2-707e-4bb5-8641-b453c964b64f')
  union all select 'internship_resources', r.id, to_jsonb(r) from public.internship_resources r join public.internship_cfsd_activities a on a.resource_id=r.id where a.id in ('175ae3a9-68d5-46e3-90b6-fb6cfd413ffa','78a059a2-707e-4bb5-8641-b453c964b64f');

alter table public.internship_operation_plans disable trigger cfsd_plan_history;
alter table public.internship_operation_plans disable trigger internship_operation_plan_guard;
alter table public.internship_cfsd_turns disable trigger cfsd_turn_definition;
alter table public.internship_sites disable trigger internship_site_catalog_guard;
alter table public.internship_resources disable trigger internship_resource_catalog_guard;

update public.internship_operation_plans
  set title='Complementação do Estágio com Liderança — Plano de Chamada CFO 2026'
    ||case when id='78a059a2-707e-4bb5-8641-b453c964b64f' then ' (até 11h)' else '' end
  where id in ('175ae3a9-68d5-46e3-90b6-fb6cfd413ffa','78a059a2-707e-4bb5-8641-b453c964b64f');
update public.internship_cfsd_turns
  set mission='Complementação do Estágio com Liderança — Plano de Chamada CFO 2026 ('
    ||case when activity_id='78a059a2-707e-4bb5-8641-b453c964b64f' then '17h' else '12h' end||')'
  where activity_id in ('175ae3a9-68d5-46e3-90b6-fb6cfd413ffa','78a059a2-707e-4bb5-8641-b453c964b64f');
update public.internship_sites s
  set name='Complementação do Estágio com Liderança — Plano de Chamada CFO 2026 (ABM)'
  from public.internship_cfsd_activities a where a.site_id=s.id and a.id in ('175ae3a9-68d5-46e3-90b6-fb6cfd413ffa','78a059a2-707e-4bb5-8641-b453c964b64f');
update public.internship_resources r
  set display_name='Complementação do Estágio com Liderança'
  from public.internship_cfsd_activities a where a.resource_id=r.id and a.id in ('175ae3a9-68d5-46e3-90b6-fb6cfd413ffa','78a059a2-707e-4bb5-8641-b453c964b64f');

alter table public.internship_operation_plans enable trigger cfsd_plan_history;
alter table public.internship_operation_plans enable trigger internship_operation_plan_guard;
alter table public.internship_cfsd_turns enable trigger cfsd_turn_definition;
alter table public.internship_sites enable trigger internship_site_catalog_guard;
alter table public.internship_resources enable trigger internship_resource_catalog_guard;

insert into public.audit_logs(actor_id, actor_role, entity, entity_id, action, before_data, after_data, reason)
select '3c374559-2460-4afc-bfb9-95191fd5c1d5','coordenacao',b.entity,b.id,'update',b.j,
  coalesce((select to_jsonb(p) from public.internship_operation_plans p where p.id=b.id),
    (select to_jsonb(t) from public.internship_cfsd_turns t where t.id=b.id),
    (select to_jsonb(s) from public.internship_sites s where s.id=b.id),
    (select to_jsonb(r) from public.internship_resources r where r.id=b.id)),
  'Serviço renomeado para "Complementação do Estágio com Liderança" a pedido da Coordenação.'
from pc_before b;
notify pgrst,'reload schema';
