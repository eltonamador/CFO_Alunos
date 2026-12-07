-- Enquadramento restrito à escala histórica de apoio à selva CFSD T4.
alter table public.internship_cfsd_t5_authorizations drop constraint internship_cfsd_t5_authorizations_policy_check;
alter table public.internship_cfsd_t5_authorizations add constraint internship_cfsd_t5_authorizations_policy_check check(policy in ('cfsd_t5_semana_zero_2026_10_12h','cfsd_t4_batismo_2026_11_12h','cfsd_t4_selva_2026_11_12h'));

create function public.internship_cfsd_t4_selva_create_activity(
  p_program_id uuid,p_request_id uuid,p_title text,p_location text,p_starts_on date,p_ends_on date,
  p_document_reference text,p_supervisor text
) returns uuid language plpgsql security invoker set search_path=public as $$
declare program public.internship_programs; previous public.internship_cfsd_activities;
  payload jsonb; activity_type uuid; plan_id uuid; site uuid; resource uuid;
begin
  if p_starts_on is distinct from date '2026-11-29' or p_ends_on is distinct from date '2026-11-30' then raise exception 'Esta autorização T4 abrange somente 29–30/11/2026.' using errcode='23514'; end if;
  if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação cadastra apoio ao CFSD.' using errcode='42501'; end if;
  if p_request_id is null or length(btrim(coalesce(p_title,''))) not between 3 and 160
    or length(btrim(coalesce(p_location,''))) not between 3 and 160
    or length(btrim(coalesce(p_document_reference,''))) not between 5 and 200
    or length(btrim(coalesce(p_supervisor,''))) not between 3 and 120
    or p_starts_on is null or p_ends_on is null or p_ends_on<p_starts_on then
    raise exception 'Confira título, local, período, documento autorizador e supervisor.' using errcode='23514'; end if;
  payload:=jsonb_build_object('program',p_program_id,'title',btrim(p_title),'location',btrim(p_location),
    'start',p_starts_on,'end',p_ends_on,'document',btrim(p_document_reference),'supervisor',btrim(p_supervisor));
  perform pg_advisory_xact_lock(hashtext('cfsd-activity:'||p_request_id::text));
  select * into previous from public.internship_cfsd_activities where request_id=p_request_id;
  if found then
    if previous.request_payload<>payload then raise exception 'Solicitação reutilizada com outros dados.' using errcode='40001'; end if;
    return previous.id;
  end if;
  select * into program from public.internship_programs where id=p_program_id and status='publicado' for update;
  if not found or program.timezone<>'America/Belem' or p_starts_on<program.starts_on or p_ends_on>program.ends_on then
    raise exception 'O período deve estar dentro do programa de estágio publicado.' using errcode='23514'; end if;
  select id into activity_type from public.internship_activity_types where program_id=p_program_id
    and code='apoio_ao_cfsd' and training_axis='lideranca' and active;
  if activity_type is null then raise exception 'Ative a modalidade Apoio ao CFSD na vertente Liderança.' using errcode='23514'; end if;
  if exists(select 1 from public.internship_cfsd_activities a join public.internship_operation_plans p on p.id=a.id
    where a.program_id=p_program_id and lower(btrim(p.title))=lower(btrim(p_title))
      and (p.starts_at at time zone program.timezone)::date=p_starts_on
      and ((p.ends_at-interval '1 second') at time zone program.timezone)::date=p_ends_on) then
    raise exception 'Esta atividade já está cadastrada no período.' using errcode='23505'; end if;
  plan_id:=gen_random_uuid();
  insert into public.internship_operation_plans(id,program_id,code,title,status,starts_at,ends_at,document_reference,officer_name,created_by,authorized_by,authorized_at)
  values(plan_id,p_program_id,'cfsd_'||replace(plan_id::text,'-',''),btrim(p_title),'autorizado',
    p_starts_on::timestamp at time zone program.timezone,(p_ends_on+1)::timestamp at time zone program.timezone,
    btrim(p_document_reference),btrim(p_supervisor),auth.uid(),auth.uid(),now());
  insert into public.internship_sites(program_id,site_type,code,name)
    values(p_program_id,'outro','cfsd_'||replace(plan_id::text,'-',''),btrim(p_location)) returning id into site;
  insert into public.internship_resources(site_id,code,display_name,resource_type,capacity_per_shift)
    values(site,'equipe_cfsd','Equipe de apoio CFSD T4','equipe_operacional',30) returning id into resource;
  insert into public.internship_cfsd_activities(id,program_id,activity_type_id,site_id,resource_id,supported_class,request_id,request_payload,created_by)
    values(plan_id,p_program_id,activity_type,site,resource,'CFSD 2026.2',p_request_id,payload,auth.uid());
  insert into public.internship_cfsd_t5_authorizations(activity_id,program_id,policy,created_by) values(plan_id,p_program_id,'cfsd_t4_selva_2026_11_12h',auth.uid());
  return plan_id;
end;
$$;
revoke all on function public.internship_cfsd_t4_selva_create_activity(uuid,uuid,text,text,date,date,text,text) from public,anon;
grant execute on function public.internship_cfsd_t4_selva_create_activity(uuid,uuid,text,text,date,date,text,text) to authenticated;

-- Os atestos são apenas para os pares históricos identificados nas fontes.
-- Não permitem sobreposição e não afetam a escala de novos serviços.
create function public.internship_cfsd_t4_selva_prior_rest(
  p_student uuid,p_shift uuid,p_source uuid,p_kind text
) returns boolean language sql stable security definer set search_path=public as $$
  select exists (
    select 1 from public.internship_shifts target
    join public.internship_cfsd_t5_authorizations authz
      on authz.activity_id=target.operation_plan_id and authz.policy='cfsd_t4_selva_2026_11_12h'
    where target.id=p_shift
      and target.starts_at=timestamptz '2026-11-29 18:00-03'
      and target.ends_at=timestamptz '2026-11-30 06:00-03'
      and target.ends_at<=now()
      and (
        (p_kind='estagio' and exists (
          select 1 from public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id
          where a.id=p_source and a.student_id=p_student and a.status='prevista' and sh.status='publicado'
            and sh.starts_at=timestamptz '2026-11-28 19:45-03'
            and sh.ends_at=timestamptz '2026-11-29 07:45-03'
            and (p_student,p_source) in (
              ('33333333-3333-3333-3333-333333333302'::uuid,'ff534085-4bd8-475b-ace5-b8c0fbc3fe03'::uuid),
              ('33333333-3333-3333-3333-333333333307'::uuid,'66e4f6f1-ad78-4f42-9c08-760b46d5ed96'::uuid),
              ('33333333-3333-3333-3333-333333333309'::uuid,'87f56307-2960-4fa7-bc68-a6519bf330f0'::uuid),
              ('33333333-3333-3333-3333-333333333313'::uuid,'51b43c33-c2c4-4ed7-a8a7-cd9bb8d6838e'::uuid),
              ('33333333-3333-3333-3333-333333333317'::uuid,'5528df91-7eac-4012-a429-a5ba2d2e0c2a'::uuid),
              ('33333333-3333-3333-3333-333333333318'::uuid,'6a41036a-10d1-4070-a939-d350cf201a6e'::uuid)
            )
        ))
        or (p_kind='abm' and exists (
          select 1 from public.duty_assignments d join public.duty_permanence_services ps on ps.roster_id=d.roster_id
          where d.id=p_source and d.student_id=p_student and d.status in ('prevista','confirmada')
            and ps.starts_at=timestamptz '2026-11-28 06:00-03'
            and ps.ends_at=timestamptz '2026-11-29 06:00-03'
            and (p_student,p_source) in (
              ('33333333-3333-3333-3333-333333333311'::uuid,'ddc52f16-d541-4d91-a724-962aa4077032'::uuid),
              ('33333333-3333-3333-3333-333333333324'::uuid,'17a92ad3-d167-4a72-8575-87acf1181af0'::uuid)
            )
        ))
      )
  );
$$;
revoke all on function public.internship_cfsd_t4_selva_prior_rest(uuid,uuid,uuid,text) from public,anon,authenticated;

do $patch$
declare definition text; needle text; replacement text;
begin
  definition:=pg_get_functiondef('public.internship_cfsd_t5_guard_authorization()'::regprocedure);
  needle:=$old$  if new.policy='cfsd_t4_batismo_2026_11_12h' then$old$;
  replacement:=$new$  if new.policy='cfsd_t4_selva_2026_11_12h' then
    if not exists(select 1 from public.internship_cfsd_activities a
      join public.internship_operation_plans p on p.id=a.id
      join public.internship_programs ip on ip.id=a.program_id
      where a.id=new.activity_id and a.program_id=new.program_id and a.supported_class='CFSD 2026.2'
        and ip.status='publicado' and p.starts_at=timestamptz '2026-11-29 00:00-03'
        and p.ends_at=timestamptz '2026-12-01 00:00-03')
      or exists(select 1 from public.internship_cfsd_turns where activity_id=new.activity_id)
      or exists(select 1 from public.internship_cfsd_t5_authorizations prior
        where prior.program_id=new.program_id and prior.policy=new.policy)
    then raise exception 'Confira o enquadramento histórico da selva T4.' using errcode='23514'; end if;
    new.created_at:=now();
    insert into public.audit_logs(actor_id,actor_role,entity,entity_id,action,before_data,after_data,reason)
      values(auth.uid(),public.current_role(),'internship_cfsd_t5_authorizations',new.activity_id,'insert',null,to_jsonb(new),'Autorização de 12h para o apoio à selva T4 atestado.');
    return new;
  end if;
  if new.policy='cfsd_t4_batismo_2026_11_12h' then$new$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda de autorização mudou'; end if;
  execute replace(definition,needle,replacement);

  definition:=pg_get_functiondef('public.internship_cfsd_t5_guard_turn()'::regprocedure);
  needle:=$old$  local_start:=sh.starts_at at time zone 'America/Belem';$old$;
  replacement:=$new$  if exists(select 1 from public.internship_cfsd_t5_authorizations where activity_id=new.activity_id and policy='cfsd_t4_selva_2026_11_12h') then
    if sh.starts_at<>timestamptz '2026-11-29 18:00-03' or sh.ends_at<>timestamptz '2026-11-30 06:00-03'
      then raise exception 'Confira o intervalo atestado da selva T4.' using errcode='23514'; end if;
    return new;
  end if;
  local_start:=sh.starts_at at time zone 'America/Belem';$new$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda de turno mudou'; end if;
  execute replace(definition,needle,replacement);

  definition:=pg_get_functiondef('public.internship_cfsd_check_participation(uuid,uuid)'::regprocedure);
  needle:=$old$  select * into turn from public.internship_cfsd_turns where id=p_shift_id;$old$;
  replacement:=$new$  if exists(select 1 from public.internship_shifts selva_shift join public.internship_cfsd_t5_authorizations t on t.activity_id=selva_shift.operation_plan_id where selva_shift.id=p_shift_id and t.policy='cfsd_t4_selva_2026_11_12h')
    and p_student_id not in ('33333333-3333-3333-3333-333333333301','33333333-3333-3333-3333-333333333302','33333333-3333-3333-3333-333333333307','33333333-3333-3333-3333-333333333309','33333333-3333-3333-3333-333333333311','33333333-3333-3333-3333-333333333313','33333333-3333-3333-3333-333333333314','33333333-3333-3333-3333-333333333317','33333333-3333-3333-3333-333333333318','33333333-3333-3333-3333-333333333322','33333333-3333-3333-3333-333333333324') then
    raise exception 'Turno da selva T4 restrito aos cadetes atestados; Campos usa vínculo ABM.' using errcode='23514'; end if;
  select * into turn from public.internship_cfsd_turns where id=p_shift_id;$new$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda de participantes mudou'; end if;
  execute replace(definition,needle,replacement);

  definition:=pg_get_functiondef('public.internship_check_assignment(uuid,uuid,uuid,text)'::regprocedure);
  needle:=$old$      and not public.internship_specific_rest_allowed(p_student_id,p_shift_id,a.id)$old$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda de descanso de estágio mudou'; end if;
  definition:=replace(definition,needle,needle||E'\n      and not public.internship_cfsd_t4_selva_prior_rest(p_student_id,p_shift_id,a.id,''estagio'')');
  needle:=$old$    where d.student_id = p_student_id and d.status in ('prevista','confirmada')
      and ($old$;
  replacement:=$new$    where d.student_id = p_student_id and d.status in ('prevista','confirmada')
      and not public.internship_cfsd_t4_selva_prior_rest(p_student_id,p_shift_id,d.id,'abm')
      and ($new$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda de descanso ABM mudou'; end if;
  execute replace(definition,needle,replacement);
end;
$patch$;

-- Conciliação exclusiva do serviço ABM de Campos, se confirmado como a
-- mesma ocupação. O serviço de 24h permanece intacto e o atesto credita 12h.
do $patch$
declare definition text; needle text; replacement text;
begin
  definition:=pg_get_functiondef('public.internship_cfsd_abm_snapshot(uuid)'::regprocedure);
  needle:=$old$or (d.duty_date=date '2026-11-14' and d.id in ('02f5c6f2-edb5-4ce5-b88b-11b98d4e17b1'::uuid,'0d9f6d61-0d4d-43fa-b952-742f2335685b'::uuid))$old$;
  replacement:=needle||$new$ or (d.duty_date=date '2026-11-29' and d.id='617ccc70-827b-4647-b46f-8ea313c7425b'::uuid and d.student_id='33333333-3333-3333-3333-333333333315'::uuid)$new$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Fonte ABM mudou'; end if;
  execute replace(definition,needle,replacement);

  definition:=pg_get_functiondef('public.internship_cfsd_abm_guard_link()'::regprocedure);
  needle:=$old$  elsif (snapshot->>'date')::date not between date '2026-10-26' and date '2026-10-30' then$old$;
  replacement:=$new$  elsif exists(select 1 from public.internship_cfsd_t5_authorizations t where t.activity_id=new.activity_id and t.policy='cfsd_t4_selva_2026_11_12h') then
    if snapshot->>'date' is distinct from '2026-11-29'
      or new.duty_assignment_id<>'617ccc70-827b-4647-b46f-8ea313c7425b'::uuid
      or new.student_id<>'33333333-3333-3333-3333-333333333315'::uuid then
      raise exception 'A selva T4 exige o serviço ABM de Campos confirmado pela Coordenação.' using errcode='23514';
    end if;
  elsif (snapshot->>'date')::date not between date '2026-10-26' and date '2026-10-30' then$new$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda do vínculo ABM mudou'; end if;
  execute replace(definition,needle,replacement);
end;
$patch$;
notify pgrst,'reload schema';

