-- Enquadramento específico T4; nenhum dado ou crédito é lançado pela migração.
-- Mantém o nome legado da tabela de autorizações, distinguindo cada evento por policy.
alter table public.internship_cfsd_activities drop constraint internship_cfsd_activities_supported_class_check;
alter table public.internship_cfsd_activities add constraint internship_cfsd_activities_supported_class_check check(supported_class in ('CFSD 2026.3','CFSD 2026.2'));
alter table public.internship_cfsd_t5_authorizations drop constraint internship_cfsd_t5_authorizations_policy_check;
alter table public.internship_cfsd_t5_authorizations add constraint internship_cfsd_t5_authorizations_policy_check check(policy in ('cfsd_t5_semana_zero_2026_10_12h','cfsd_t4_batismo_2026_11_12h'));
create function public.internship_cfsd_t4_create_activity(
  p_program_id uuid,p_request_id uuid,p_title text,p_location text,p_starts_on date,p_ends_on date,
  p_document_reference text,p_supervisor text
) returns uuid language plpgsql security invoker set search_path=public as $$
declare program public.internship_programs; previous public.internship_cfsd_activities;
  payload jsonb; activity_type uuid; plan_id uuid; site uuid; resource uuid;
begin
  if p_starts_on is distinct from date '2026-11-14' or p_ends_on is distinct from date '2026-11-15' then raise exception 'Esta autorização T4 abrange somente 14–15/11/2026.' using errcode='23514'; end if;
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
  insert into public.internship_cfsd_t5_authorizations(activity_id,program_id,policy,created_by) values(plan_id,p_program_id,'cfsd_t4_batismo_2026_11_12h',auth.uid());
  return plan_id;
end;
$$;
revoke all on function public.internship_cfsd_t4_create_activity(uuid,uuid,text,text,date,date,text,text) from public,anon;
grant execute on function public.internship_cfsd_t4_create_activity(uuid,uuid,text,text,date,date,text,text) to authenticated;

do $patch$ declare definition text; needle text:=$old$  if not exists(select 1 from public.internship_cfsd_activities a$old$; replacement text:=$new$  if new.policy='cfsd_t4_batismo_2026_11_12h' then
    if not exists(select 1 from public.internship_cfsd_activities a join public.internship_operation_plans p on p.id=a.id join public.internship_programs ip on ip.id=a.program_id where a.id=new.activity_id and a.program_id=new.program_id and a.supported_class='CFSD 2026.2' and ip.status='publicado' and p.starts_at=timestamptz '2026-11-14 00:00-03' and p.ends_at=timestamptz '2026-11-16 00:00-03') or exists(select 1 from public.internship_cfsd_turns where activity_id=new.activity_id) then raise exception 'Confira o enquadramento T4 de 14–15/11/2026.' using errcode='23514'; end if;
    new.created_at:=now();
    insert into public.audit_logs(actor_id,actor_role,entity,entity_id,action,before_data,after_data,reason) values(auth.uid(),public.current_role(),'internship_cfsd_t5_authorizations',new.activity_id,'insert',null,to_jsonb(new),'Autorização específica T4 de 12h de Liderança por participação.');
    return new;
  end if;
  if not exists(select 1 from public.internship_cfsd_activities a$new$; begin
 select pg_get_functiondef('public.internship_cfsd_t5_guard_authorization()'::regprocedure) into definition;
 if strpos(definition,needle)=0 then raise exception 'Definição mudou: internship_cfsd_t5_guard_authorization()'; end if;
 execute replace(definition,needle,replacement);
end $patch$;

do $patch$ declare definition text; needle text:=$old$and d.duty_date between date '2026-10-26' and date '2026-10-30'$old$; replacement text:=$new$and (d.duty_date between date '2026-10-26' and date '2026-10-30' or (d.duty_date=date '2026-11-14' and d.id in ('02f5c6f2-edb5-4ce5-b88b-11b98d4e17b1'::uuid,'0d9f6d61-0d4d-43fa-b952-742f2335685b'::uuid)))$new$; begin
 select pg_get_functiondef('public.internship_cfsd_abm_snapshot(uuid)'::regprocedure) into definition;
 if strpos(definition,needle)=0 then raise exception 'Definição mudou: internship_cfsd_abm_snapshot(uuid)'; end if;
 execute replace(definition,needle,replacement);
end $patch$;

do $patch$ declare definition text; needle text:=$old$  if snapshot is null or snapshot is distinct from new.source_snapshot$old$; replacement text:=$new$  if exists(select 1 from public.internship_cfsd_t5_authorizations t where t.activity_id=new.activity_id and t.policy='cfsd_t4_batismo_2026_11_12h') then
    if snapshot->>'date' is distinct from '2026-11-14' or new.duty_assignment_id not in ('02f5c6f2-edb5-4ce5-b88b-11b98d4e17b1'::uuid,'0d9f6d61-0d4d-43fa-b952-742f2335685b'::uuid) then raise exception 'O vínculo T4 exige a fonte ABM de 14/11 autorizada.' using errcode='23514'; end if;
  elsif (snapshot->>'date')::date not between date '2026-10-26' and date '2026-10-30' then raise exception 'Não misture fontes T4 e T5.' using errcode='23514'; end if;
  if snapshot is null or snapshot is distinct from new.source_snapshot$new$; begin
 select pg_get_functiondef('public.internship_cfsd_abm_guard_link()'::regprocedure) into definition;
 if strpos(definition,needle)=0 then raise exception 'Definição mudou: internship_cfsd_abm_guard_link()'; end if;
 execute replace(definition,needle,replacement);
end $patch$;

do $patch$ declare definition text; needle text:=$old$  local_start:=sh.starts_at at time zone 'America/Belem';$old$; replacement text:=$new$  if exists(select 1 from public.internship_cfsd_t5_authorizations where activity_id=new.activity_id and policy='cfsd_t4_batismo_2026_11_12h') then
    if sh.starts_at<>timestamptz '2026-11-14 16:00-03' or sh.ends_at<>timestamptz '2026-11-15 04:00-03' then raise exception 'T4: intervalo atestado de 14/11 16h a 15/11 04h.' using errcode='23514'; end if;
    return new;
  end if;
  local_start:=sh.starts_at at time zone 'America/Belem';$new$; begin
 select pg_get_functiondef('public.internship_cfsd_t5_guard_turn()'::regprocedure) into definition;
 if strpos(definition,needle)=0 then raise exception 'Definição mudou: internship_cfsd_t5_guard_turn()'; end if;
 execute replace(definition,needle,replacement);
end $patch$;

do $patch$ declare definition text; needle text:=$old$begin
$old$; replacement text:=$new$begin
  if exists(select 1 from public.internship_shifts t4_shift join public.internship_cfsd_t5_authorizations t on t.activity_id=t4_shift.operation_plan_id where t4_shift.id=p_shift_id and t.policy='cfsd_t4_batismo_2026_11_12h') and p_student_id not in ('33333333-3333-3333-3333-333333333307'::uuid,'33333333-3333-3333-3333-333333333316'::uuid,'33333333-3333-3333-3333-333333333321'::uuid,'33333333-3333-3333-3333-333333333325'::uuid) then raise exception 'Este turno T4 abrange os quatro oficineiros atestados; apoios logísticos usam vínculo ABM.' using errcode='23514'; end if;
$new$; begin
 select pg_get_functiondef('public.internship_cfsd_check_participation(uuid,uuid)'::regprocedure) into definition;
 if strpos(definition,needle)=0 then raise exception 'Definição mudou: internship_cfsd_check_participation(uuid,uuid)'; end if;
 execute replace(definition,needle,replacement);
end $patch$;

notify pgrst,'reload schema';
