-- Estruturas e operações apenas. Nenhuma escala ou hora existente é modificada.
create function public.internship_cfsd_can_manage() returns boolean
language sql stable security invoker set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.profiles p
    where p.id = auth.uid() and p.active and p.role = 'coordenacao');
$$;
revoke all on function public.internship_cfsd_can_manage() from public, anon;
grant execute on function public.internship_cfsd_can_manage() to authenticated;

create table public.internship_cfsd_activities (
  id uuid primary key references public.internship_operation_plans(id) on delete restrict,
  program_id uuid not null references public.internship_programs(id) on delete restrict,
  activity_type_id uuid not null,
  site_id uuid not null,
  resource_id uuid not null,
  supported_class text not null default 'CFSD 2026.3' check (supported_class = 'CFSD 2026.3'),
  request_id uuid not null unique,
  request_payload jsonb not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (id,program_id) references public.internship_operation_plans(id,program_id),
  foreign key (activity_type_id,program_id) references public.internship_activity_types(id,program_id),
  foreign key (site_id,program_id) references public.internship_sites(id,program_id),
  foreign key (resource_id,site_id) references public.internship_resources(id,site_id)
);
create table public.internship_cfsd_turns (
  id uuid primary key references public.internship_shifts(id) on delete restrict,
  activity_id uuid not null references public.internship_cfsd_activities(id) on delete restrict,
  mission text not null check (length(btrim(mission)) between 3 and 500),
  source_links jsonb not null default '[]'::jsonb check (jsonb_typeof(source_links) = 'array'),
  request_id uuid not null unique,
  request_payload jsonb not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index internship_cfsd_activities_program on public.internship_cfsd_activities(program_id);
create index internship_cfsd_turns_activity on public.internship_cfsd_turns(activity_id);
alter table public.internship_cfsd_activities enable row level security;
alter table public.internship_cfsd_turns enable row level security;
revoke all on public.internship_cfsd_activities,public.internship_cfsd_turns from public,anon,authenticated;
grant select,insert on public.internship_cfsd_activities,public.internship_cfsd_turns to authenticated;
create policy cfsd_activities_coord on public.internship_cfsd_activities for all to authenticated
  using (public.internship_cfsd_can_manage()) with check (public.internship_cfsd_can_manage());
create policy cfsd_turns_coord on public.internship_cfsd_turns for all to authenticated
  using (public.internship_cfsd_can_manage()) with check (public.internship_cfsd_can_manage());
create trigger internship_cfsd_activity_audit after insert on public.internship_cfsd_activities
  for each row execute function public.internship_audit_change();
create trigger internship_cfsd_turn_audit after insert on public.internship_cfsd_turns
  for each row execute function public.internship_audit_change();

-- Metadados e documento ficam vinculados de forma imutável ao serviço original.
create function public.internship_cfsd_guard_definition() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op <> 'INSERT' then
    raise exception 'A definição do apoio ao CFSD deve ser preservada no histórico.' using errcode='23514';
  end if;
  if auth.uid() is null or not public.internship_cfsd_can_manage() or new.created_by <> auth.uid() then
    raise exception 'Somente a Coordenação cadastra apoio ao CFSD.' using errcode='42501';
  end if;
  if tg_table_name = 'internship_cfsd_activities' then
    if not exists (select 1 from public.internship_activity_types t
      join public.internship_operation_plans p on p.id=new.id and p.program_id=new.program_id
      join public.internship_resources r on r.id=new.resource_id and r.site_id=new.site_id
      where t.id=new.activity_type_id and t.program_id=new.program_id
        and t.code='apoio_ao_cfsd' and t.training_axis='lideranca' and t.active
        and p.status='autorizado' and p.created_by=auth.uid() and r.resource_type='equipe_operacional') then
      raise exception 'Selecione a modalidade autorizada de Apoio ao CFSD na vertente Liderança.' using errcode='23514';
    end if;
  elsif not exists (
    select 1 from public.internship_shifts sh
    join public.internship_cfsd_activities a on a.id=new.activity_id
    where sh.id=new.id and sh.status='rascunho' and sh.created_by=auth.uid()
      and sh.program_id=a.program_id and sh.operation_plan_id=a.id
      and sh.activity_type_id=a.activity_type_id and sh.site_id=a.site_id and sh.resource_id=a.resource_id
  ) then
    raise exception 'O turno deve ser um novo rascunho da própria atividade de CFSD.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function public.internship_cfsd_guard_definition() from public,anon,authenticated;
create trigger cfsd_activity_definition before insert or update or delete on public.internship_cfsd_activities
  for each row execute function public.internship_cfsd_guard_definition();
create trigger cfsd_turn_definition before insert or update or delete on public.internship_cfsd_turns
  for each row execute function public.internship_cfsd_guard_definition();

create function public.internship_cfsd_guard_plan() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if exists(select 1 from public.internship_cfsd_activities where id=old.id) then
    raise exception 'Preserve o documento e a autorização da atividade de CFSD; cadastre outra atividade para uma nova missão.' using errcode='23514';
  end if;
  return case when tg_op='DELETE' then old else new end;
end;
$$;
revoke all on function public.internship_cfsd_guard_plan() from public,anon,authenticated;
create trigger cfsd_plan_history before update or delete on public.internship_operation_plans
  for each row execute function public.internship_cfsd_guard_plan();

-- Complementa os gatilhos existentes de descanso, QTS, aniversário e impedimentos.
-- O PDF vinculado representa o mesmo compromisso, após conferência manual dos horários.
-- O repositório legado guarda data/função, mas não horários estruturados de cadetes.
create function public.internship_cfsd_check_participation(p_shift_id uuid,p_student_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare
  sh public.internship_shifts;
  turn public.internship_cfsd_turns;
  activity public.internship_cfsd_activities;
  plan public.internship_operation_plans;
  program public.internship_programs;
  linked uuid;
  source record;
begin
  select * into turn from public.internship_cfsd_turns where id=p_shift_id;
  if not found then return; end if;
  select * into sh from public.internship_shifts where id=p_shift_id;
  select * into activity from public.internship_cfsd_activities where id=turn.activity_id;
  select * into plan from public.internship_operation_plans where id=activity.id;
  select * into program from public.internship_programs where id=activity.program_id;
  if sh.program_id<>activity.program_id or sh.activity_type_id<>activity.activity_type_id
    or sh.operation_plan_id is distinct from activity.id or sh.site_id<>activity.site_id
    or sh.resource_id<>activity.resource_id or sh.starts_at<plan.starts_at or sh.ends_at>plan.ends_at
    or not exists(select 1 from public.internship_activity_types t where t.id=activity.activity_type_id
      and t.program_id=program.id and t.code='apoio_ao_cfsd' and t.training_axis='lideranca')
    or program.status<>'publicado' or not exists(select 1 from public.students s where s.id=p_student_id
      and s.class_id=program.class_id and s.deleted_at is null and s.course_status='matriculado') then
    raise exception 'Confira atividade, período e cadete ativo do CFO.' using errcode='23514';
  end if;
  select (x->>'assignmentId')::uuid into linked from jsonb_array_elements(turn.source_links) x
    where x->>'studentId'=p_student_id::text;
  if linked is not null and not exists (
    select 1 from public.schedule_assignments s join public.schedule_documents d on d.id=s.document_id
    where s.id=linked and s.student_id=p_student_id and s.status='published'
      and d.publication_status='published' and d.class_id=program.class_id
      and upper(coalesce(s.duty_function,'')) ~ '(^|[^A-Z])CFSD([^A-Z]|$)'
      and s.duty_date=(sh.starts_at at time zone program.timezone)::date
      and exists(select 1 from jsonb_array_elements(turn.source_links) x
        where x->>'assignmentId'=s.id::text and x->>'confirmed'='true'
          and x->'sourceSnapshot'=jsonb_build_object('documentId',s.document_id,'date',s.duty_date,
            'function',s.duty_function,'publishedAtEpoch',extract(epoch from s.published_at)))
  ) then
    raise exception 'Confira o vínculo com PDF: mesmo cadete, data, apoio ao CFSD e horários conferidos manualmente. A fonte não pode ter mudado.' using errcode='23514';
  end if;
  for source in
    select s.id,s.duty_date
    from public.schedule_assignments s join public.schedule_documents d on d.id=s.document_id
    where s.student_id=p_student_id and s.status='published' and d.publication_status='published'
      and d.class_id=program.class_id
      and (s.duty_date is null or s.duty_date between (sh.starts_at at time zone program.timezone)::date-2
        and (sh.ends_at at time zone program.timezone)::date+1)
  loop
    if source.id=linked then continue; end if;
    raise exception 'Há escala PDF sem horário estruturado próxima deste turno. Concilie o compromisso; só vincule quando for o mesmo apoio ao CFSD com horários conferidos.' using errcode='23514';
  end loop;
end;
$$;
revoke all on function public.internship_cfsd_check_participation(uuid,uuid) from public,anon,authenticated;

create function public.internship_cfsd_guard_assignment() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if exists(select 1 from public.internship_cfsd_turns where id=new.shift_id) then
    if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação altera participações de CFSD.' using errcode='42501'; end if;
    if new.status='prevista' then perform public.internship_cfsd_check_participation(new.shift_id,new.student_id); end if;
  end if;
  return new;
end;
$$;
revoke all on function public.internship_cfsd_guard_assignment() from public,anon,authenticated;
create trigger zz_cfsd_assignment_guard before insert or update on public.internship_assignments
  for each row execute function public.internship_cfsd_guard_assignment();

create function public.internship_cfsd_guard_shift() returns trigger
language plpgsql security definer set search_path=public as $$
declare cadet record;
begin
  if exists(select 1 from public.internship_activity_types where id=new.activity_type_id and code='apoio_ao_cfsd') then
    if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação altera turnos de CFSD.' using errcode='42501'; end if;
    if new.status='publicado' then
      if not exists(select 1 from public.internship_cfsd_turns where id=new.id)
        or not exists(select 1 from public.internship_assignments where shift_id=new.id and status='prevista') then
        raise exception 'Cadastre a atividade, a missão e os cadetes antes de confirmar o turno de CFSD.' using errcode='23514';
      end if;
      for cadet in select student_id from public.internship_assignments where shift_id=new.id and status='prevista' order by student_id loop
        perform public.internship_cfsd_check_participation(new.id,cadet.student_id);
      end loop;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.internship_cfsd_guard_shift() from public,anon,authenticated;
create trigger zz_cfsd_shift_guard before insert or update on public.internship_shifts
  for each row execute function public.internship_cfsd_guard_shift();

create function public.internship_cfsd_guard_execution() returns trigger
language plpgsql security definer set search_path=public as $$
declare sh public.internship_shifts; student uuid;
begin
  select s.* into sh from public.internship_assignments a
    join public.internship_shifts s on s.id=a.shift_id where a.id=new.assignment_id;
  select student_id into student from public.internship_assignments where id=new.assignment_id;
  if not exists(select 1 from public.internship_cfsd_turns where id=sh.id) then return new; end if;
  if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação homologa Liderança.' using errcode='42501'; end if;
  perform public.internship_cfsd_check_participation(sh.id,student);
  if new.attendance_status in ('falta','dispensa') and coalesce(new.approved_minutes,0)<>0 then
    raise exception 'Falta ou dispensa no apoio ao CFSD não concede horas.' using errcode='23514';
  end if;
  if new.actual_starts_at<sh.starts_at or new.actual_ends_at>sh.ends_at
    or coalesce(new.approved_minutes,0)>coalesce(new.calculated_minutes,
      (extract(epoch from (new.actual_ends_at-new.actual_starts_at))/60)::integer,0) then
    raise exception 'Homologue somente os minutos efetivamente cumpridos dentro do turno de CFSD.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function public.internship_cfsd_guard_execution() from public,anon,authenticated;
create trigger zz_cfsd_execution_guard before insert on public.internship_execution_records
  for each row execute function public.internship_cfsd_guard_execution();

create function public.internship_cfsd_audit_execution() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if exists(select 1 from public.internship_assignments a
    join public.internship_cfsd_turns t on t.id=a.shift_id where a.id=new.assignment_id) then
    insert into public.audit_logs(actor_id,actor_role,entity,entity_id,action,before_data,after_data,reason)
      values(auth.uid(),public.current_role(),'internship_execution_records',new.id,'insert',null,to_jsonb(new),new.decision_reason);
  end if;
  return new;
end;
$$;
revoke all on function public.internship_cfsd_audit_execution() from public,anon,authenticated;
create trigger cfsd_execution_audit after insert on public.internship_execution_records
  for each row execute function public.internship_cfsd_audit_execution();

create function public.internship_cfsd_guard_evaluation() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if exists(select 1 from public.internship_assignments a
    join public.internship_cfsd_turns t on t.id=a.shift_id where a.id=new.assignment_id) then
    raise exception 'Apoio ao CFSD usa atesto de execução e homologação de Liderança, sem ficha técnica de GBM ou praia.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function public.internship_cfsd_guard_evaluation() from public,anon,authenticated;
create trigger cfsd_evaluation_guard before insert on public.internship_evaluations
  for each row execute function public.internship_cfsd_guard_evaluation();

create function public.internship_cfsd_create_activity(
  p_program_id uuid,p_request_id uuid,p_title text,p_location text,p_starts_on date,p_ends_on date,
  p_document_reference text,p_supervisor text
) returns uuid language plpgsql security invoker set search_path=public as $$
declare program public.internship_programs; previous public.internship_cfsd_activities;
  payload jsonb; activity_type uuid; plan_id uuid; site uuid; resource uuid;
begin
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
    values(site,'equipe_cfsd','Equipe de acompanhamento CFSD T5','equipe_operacional',30) returning id into resource;
  insert into public.internship_cfsd_activities(id,program_id,activity_type_id,site_id,resource_id,request_id,request_payload,created_by)
    values(plan_id,p_program_id,activity_type,site,resource,p_request_id,payload,auth.uid());
  return plan_id;
end;
$$;

create function public.internship_cfsd_create_turn(
  p_activity_id uuid,p_request_id uuid,p_starts_at timestamptz,p_ends_at timestamptz,p_mission text,
  p_student_ids uuid[],p_source_links jsonb default '[]'::jsonb
) returns uuid language plpgsql security invoker set search_path=public as $$
declare activity public.internship_cfsd_activities; plan public.internship_operation_plans;
  previous public.internship_cfsd_turns; payload jsonb; students uuid[]; shift_id uuid; student uuid; links jsonb; checked_links jsonb;
begin
  if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação cadastra turnos de CFSD.' using errcode='42501'; end if;
  if p_request_id is null or p_starts_at is null or p_ends_at is null or p_ends_at<=p_starts_at
    or p_ends_at-p_starts_at>interval '72 hours' or mod(extract(epoch from (p_ends_at-p_starts_at)),60)<>0
    or length(btrim(coalesce(p_mission,''))) not between 3 and 500
    or coalesce(cardinality(p_student_ids),0) not between 1 and 30
    or exists(select 1 from unnest(p_student_ids) s where s is null)
    or (select count(distinct s) from unnest(p_student_ids) s)<>cardinality(p_student_ids)
    or p_source_links is null or jsonb_typeof(p_source_links)<>'array' then
    raise exception 'Confira missão, horários completos e cadetes distintos do turno.' using errcode='23514'; end if;
  select array_agg(s order by s) into students from unnest(p_student_ids) s;
  if exists(select 1 from jsonb_array_elements(p_source_links) x where
    (x->>'studentId')::uuid is null or (x->>'assignmentId')::uuid is null
    or x->>'confirmed' is distinct from 'true'
    or not ((x->>'studentId')::uuid=any(students)))
    or (select count(distinct x->>'studentId') from jsonb_array_elements(p_source_links) x)<>jsonb_array_length(p_source_links) then
    raise exception 'Cada vínculo com PDF deve pertencer a um cadete selecionado.' using errcode='23514'; end if;
  select coalesce(jsonb_agg(x order by x->>'studentId'),'[]'::jsonb) into links from jsonb_array_elements(p_source_links) x;
  payload:=jsonb_build_object('activity',p_activity_id,'startEpoch',extract(epoch from p_starts_at),'endEpoch',extract(epoch from p_ends_at),'mission',btrim(p_mission),'students',students,'sources',links);
  perform pg_advisory_xact_lock(hashtext('cfsd-turn:'||p_request_id::text));
  select * into previous from public.internship_cfsd_turns where request_id=p_request_id;
  if found then
    if previous.request_payload<>payload then raise exception 'Solicitação reutilizada com outros dados.' using errcode='40001'; end if;
    return previous.id;
  end if;
  select * into activity from public.internship_cfsd_activities where id=p_activity_id;
  if not found then raise exception 'Atividade de CFSD indisponível.' using errcode='23514'; end if;
  perform 1 from public.internship_programs where id=activity.program_id and status='publicado' for update;
  if not found then raise exception 'Programa indisponível.' using errcode='23514'; end if;
  select * into plan from public.internship_operation_plans where id=activity.id;
  select coalesce(jsonb_agg(x||jsonb_build_object('sourceSnapshot',jsonb_build_object(
    'documentId',s.document_id,'date',s.duty_date,'function',s.duty_function,'publishedAtEpoch',extract(epoch from s.published_at)))),'[]'::jsonb)
    into checked_links from jsonb_array_elements(links) x
    join public.schedule_assignments s on s.id=(x->>'assignmentId')::uuid;
  if jsonb_array_length(checked_links)<>jsonb_array_length(links) then
    raise exception 'Um vínculo com PDF ficou indisponível. Confira a fonte.' using errcode='23514'; end if;
  if p_starts_at<plan.starts_at or p_ends_at>plan.ends_at then raise exception 'O turno deve estar dentro do período da atividade.' using errcode='23514'; end if;
  if exists(select 1 from public.internship_cfsd_turns t join public.internship_shifts sh on sh.id=t.id
    where t.activity_id=activity.id and sh.status<>'cancelado' and sh.starts_at=p_starts_at and sh.ends_at=p_ends_at) then
    raise exception 'Já existe um turno neste intervalo da atividade.' using errcode='23505'; end if;
  foreach student in array students loop perform pg_advisory_xact_lock(hashtext(student::text)); end loop;
  insert into public.internship_shifts(program_id,activity_type_id,site_id,resource_id,operation_plan_id,
    starts_at,ends_at,capacity,status,planned_supervisor_name,created_by)
  values(activity.program_id,activity.activity_type_id,activity.site_id,activity.resource_id,activity.id,
    p_starts_at,p_ends_at,cardinality(students),'rascunho',plan.officer_name,auth.uid()) returning id into shift_id;
  insert into public.internship_cfsd_turns(id,activity_id,mission,source_links,request_id,request_payload,created_by)
    values(shift_id,activity.id,btrim(p_mission),checked_links,p_request_id,payload,auth.uid());
  foreach student in array students loop
    insert into public.internship_assignments(shift_id,student_id,assignment_source,created_by)
      values(shift_id,student,'manual',auth.uid());
  end loop;
  return shift_id;
end;
$$;

create function public.internship_cfsd_set_turn_status(p_turn_id uuid,p_expected_status text,p_status text,p_reason text)
returns uuid language plpgsql security invoker set search_path=public as $$
declare sh public.internship_shifts; cadet record;
begin
  if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação confirma turnos de CFSD.' using errcode='42501'; end if;
  if p_status is null or p_status not in ('publicado','cancelado') or length(btrim(coalesce(p_reason,''))) not between 5 and 500 then
    raise exception 'Informe a decisão e uma justificativa.' using errcode='23514'; end if;
  select s.* into sh from public.internship_shifts s join public.internship_cfsd_turns t on t.id=s.id
    where s.id=p_turn_id for update of s;
  if not found or sh.status is distinct from p_expected_status or sh.status<>'rascunho' then
    raise exception 'Somente um rascunho de CFSD inalterado pode ser confirmado ou descartado.' using errcode='40001'; end if;
  -- Publicação deliberada somente do novo rascunho; revalida cada cadete em ordem estável.
  for cadet in select id,student_id,assignment_source from public.internship_assignments where shift_id=sh.id and status='prevista' order by student_id loop
    perform pg_advisory_xact_lock(hashtext(cadet.student_id::text));
  end loop;
  if p_status='publicado' then
    -- O gatilho existente revalida elegibilidade; o AFTER existente verifica a frequência de 24h.
    update public.internship_shifts set status='publicado',published_by=auth.uid(),published_at=now() where id=sh.id;
  else
    update public.internship_shifts set status='cancelado',change_reason=btrim(p_reason) where id=sh.id;
  end if;
  return sh.id;
end;
$$;

create function public.internship_cfsd_homologate(
  p_assignment_id uuid,p_expected_record_id uuid,p_attendance_status text,p_actual_starts_at timestamptz,
  p_actual_ends_at timestamptz,p_approved_minutes integer,p_supervisor_name text,p_paper_reference text,
  p_decision_reason text default null
) returns uuid language plpgsql security invoker set search_path=public as $$
declare current_id uuid;
begin
  if not public.internship_cfsd_can_manage() then raise exception 'Somente a Coordenação homologa Liderança.' using errcode='42501'; end if;
  perform 1 from public.internship_assignments a join public.internship_cfsd_turns t on t.id=a.shift_id
    where a.id=p_assignment_id for update of a;
  if not found then raise exception 'Participação de CFSD indisponível.' using errcode='23514'; end if;
  select r.id into current_id from public.internship_execution_records r where r.assignment_id=p_assignment_id
    and not exists(select 1 from public.internship_execution_records child where child.revision_of_id=r.id);
  if current_id is distinct from p_expected_record_id then raise exception 'As horas mudaram. Atualize a ficha antes de homologar.' using errcode='40001'; end if;
  if length(btrim(coalesce(p_supervisor_name,''))) not between 3 and 120
    or length(btrim(coalesce(p_paper_reference,''))) not between 5 and 200 then
    raise exception 'Identifique o supervisor e o atesto de execução.' using errcode='23514'; end if;
  return public.internship_homologate_execution(p_assignment_id,p_attendance_status,p_actual_starts_at,p_actual_ends_at,
    p_approved_minutes,p_supervisor_name,p_paper_reference,null,null,p_decision_reason);
end;
$$;

create function public.internship_cfsd_context(p_program_id uuid) returns jsonb
language plpgsql stable security invoker set search_path=public as $$
declare result jsonb;
begin
  if not public.internship_cfsd_can_manage() then raise exception 'Consulta restrita à Coordenação.' using errcode='42501'; end if;
  select jsonb_build_object(
    'activities',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'title',p.title,'location',s.name,
      'startsAt',p.starts_at,'endsAt',p.ends_at,'documentReference',p.document_reference,'supervisor',p.officer_name) order by p.starts_at,a.id)
      from public.internship_cfsd_activities a join public.internship_operation_plans p on p.id=a.id
      join public.internship_sites s on s.id=a.site_id where a.program_id=p_program_id),'[]'::jsonb),
    'turns',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'activityId',t.activity_id,'mission',t.mission,
      'startsAt',sh.starts_at,'endsAt',sh.ends_at,'plannedMinutes',sh.planned_minutes,'status',sh.status,
      'participants',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'studentId',a.student_id,
        'name',s.war_name,'number',s.student_number,'status',a.status,
        'record',(select jsonb_build_object('id',r.id,'validationStatus',r.validation_status,'attendance',r.attendance_status,'actualStartsAt',r.actual_starts_at,
          'actualEndsAt',r.actual_ends_at,'approvedMinutes',r.approved_minutes,'supervisor',r.supervisor_name,
          'reference',r.paper_reference,'reason',r.decision_reason) from public.internship_execution_records r
          where r.assignment_id=a.id and not exists(select 1 from public.internship_execution_records child where child.revision_of_id=r.id))) order by s.student_number,a.id)
        from public.internship_assignments a join public.students s on s.id=a.student_id where a.shift_id=t.id),'[]'::jsonb)) order by sh.starts_at,t.id)
      from public.internship_cfsd_turns t join public.internship_cfsd_activities ac on ac.id=t.activity_id
      join public.internship_shifts sh on sh.id=t.id where ac.program_id=p_program_id),'[]'::jsonb),
    'sources',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'studentId',s.student_id,'date',s.duty_date,
      'function',s.duty_function,'start',null,'end',null) order by s.duty_date,s.id)
      from public.schedule_assignments s join public.schedule_documents d on d.id=s.document_id
      join public.internship_programs p on p.class_id=d.class_id and p.id=p_program_id
      where s.status='published' and d.publication_status='published' and s.duty_date between p.starts_on and p.ends_on
        and upper(coalesce(s.duty_function,'')) ~ '(^|[^A-Z])CFSD([^A-Z]|$)'),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;

-- Subtotal, sem duplicar o total oficial. Cadete consulta apenas suas próprias horas.
create function public.internship_leadership_workload(p_program_id uuid)
returns table(student_id uuid,approved_minutes bigint,performed_minutes bigint,reserved_minutes bigint)
language plpgsql stable security definer set search_path=public as $$
declare own_id uuid; manager boolean;
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and active) then
    raise exception 'Acesso negado.' using errcode='42501'; end if;
  manager:=public.internship_can_manage(); own_id:=public.current_student_id();
  if not manager and not exists(select 1 from public.profiles where id=auth.uid() and role='aluno' and active) then
    raise exception 'Acesso negado.' using errcode='42501'; end if;
  return query select s.id,
    coalesce(sum(r.approved_minutes) filter(where r.validation_status='homologado'),0)::bigint,
    coalesce(sum(r.calculated_minutes),0)::bigint,
    coalesce(sum(sh.planned_minutes) filter(where a.id is not null and r.validation_status is distinct from 'homologado'),0)::bigint
  from public.students s join public.internship_programs p on p.class_id=s.class_id and p.id=p_program_id
  left join (public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id
    join public.internship_cfsd_turns t on t.id=sh.id
    join public.internship_cfsd_activities ac on ac.id=t.activity_id and ac.program_id=p_program_id)
    on a.student_id=s.id and a.status='prevista' and sh.status='publicado'
  left join public.internship_execution_records r on r.assignment_id=a.id
    and not exists(select 1 from public.internship_execution_records child where child.revision_of_id=r.id)
  where s.deleted_at is null and s.course_status='matriculado' and (manager or s.id=own_id)
  group by s.id;
end;
$$;

revoke all on function public.internship_cfsd_create_activity(uuid,uuid,text,text,date,date,text,text),
  public.internship_cfsd_create_turn(uuid,uuid,timestamptz,timestamptz,text,uuid[],jsonb),
  public.internship_cfsd_set_turn_status(uuid,text,text,text),
  public.internship_cfsd_homologate(uuid,uuid,text,timestamptz,timestamptz,integer,text,text,text),
  public.internship_cfsd_context(uuid),public.internship_leadership_workload(uuid) from public,anon;
grant execute on function public.internship_cfsd_create_activity(uuid,uuid,text,text,date,date,text,text),
  public.internship_cfsd_create_turn(uuid,uuid,timestamptz,timestamptz,text,uuid[],jsonb),
  public.internship_cfsd_set_turn_status(uuid,text,text,text),
  public.internship_cfsd_homologate(uuid,uuid,text,timestamptz,timestamptz,integer,text,text,text),
  public.internship_cfsd_context(uuid),public.internship_leadership_workload(uuid) to authenticated;
notify pgrst,'reload schema';
