-- USB/AR: standing authorization for ordinary completed services only.
-- Existing decisions (including pending ones), points and schedules are never rewritten.
create table public.internship_gbm_credit_authorizations (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null unique references public.internship_programs(id),
  effective_on date not null,
  active boolean not null default true,
  reference text not null check (length(btrim(reference)) between 20 and 500),
  authorized_by uuid not null references auth.users(id),
  authorized_at timestamptz not null default now(),
  request_id uuid not null unique
);
alter table public.internship_gbm_credit_authorizations enable row level security;
revoke all on public.internship_gbm_credit_authorizations from public,anon,authenticated,service_role;
grant select,insert,update on public.internship_gbm_credit_authorizations to authenticated;
create policy gbm_credit_read on public.internship_gbm_credit_authorizations
  for select to authenticated using (public.internship_is_coordinator());
create policy gbm_credit_insert on public.internship_gbm_credit_authorizations
  for insert to authenticated with check (public.internship_is_coordinator() and authorized_by=(select auth.uid()));
create policy gbm_credit_update on public.internship_gbm_credit_authorizations
  for update to authenticated using (public.internship_is_coordinator())
  with check (public.internship_is_coordinator());

create function internship_private.guard_gbm_authorization() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
  if not public.internship_is_coordinator() then
    raise exception 'Somente a Coordenação autoriza a regra de USB/AR.' using errcode='42501';
  end if;
  if tg_op='UPDATE' then
    if (to_jsonb(new)-'active') is distinct from (to_jsonb(old)-'active') then
      raise exception 'Preserve a autorização; somente sua ativação pode mudar.' using errcode='23514';
    end if;
  else
    if new.authorized_by is distinct from auth.uid() or not exists (
      select 1 from public.internship_programs p where p.id=new.program_id and p.status='publicado'
        and new.effective_on between p.starts_on and p.ends_on
    ) then raise exception 'Confira programa, vigência e autoridade.' using errcode='23514'; end if;
    new.authorized_at:=now();
  end if;
  return new;
end;
$$;
revoke all on function internship_private.guard_gbm_authorization() from public,anon,authenticated,service_role;
create trigger gbm_authorization_guard before insert or update on public.internship_gbm_credit_authorizations
  for each row execute function internship_private.guard_gbm_authorization();
create trigger gbm_authorization_audit after insert or update on public.internship_gbm_credit_authorizations
  for each row execute function public.internship_audit_change();

create function public.internship_authorize_gbm_automatic(
  p_program_id uuid,p_effective_on date,p_reference text,p_request_id uuid
) returns uuid language plpgsql security invoker set search_path=pg_catalog,public as $$
declare existing public.internship_gbm_credit_authorizations;
begin
  if not public.internship_is_coordinator() then
    raise exception 'Somente a Coordenação autoriza a regra de USB/AR.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtext('gbm-rule:'||p_program_id::text));
  select * into existing from public.internship_gbm_credit_authorizations where program_id=p_program_id;
  if found then
    if existing.request_id is distinct from p_request_id or existing.effective_on is distinct from p_effective_on
      or existing.reference is distinct from btrim(p_reference) then
      raise exception 'Já existe outra autorização de USB/AR para este programa.' using errcode='40001'; end if;
    return existing.id;
  end if;
  insert into public.internship_gbm_credit_authorizations(program_id,effective_on,reference,authorized_by,request_id)
    values(p_program_id,p_effective_on,btrim(p_reference),auth.uid(),p_request_id) returning * into existing;
  return existing.id;
end;
$$;
revoke all on function public.internship_authorize_gbm_automatic(uuid,date,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.internship_authorize_gbm_automatic(uuid,date,text,uuid) to authenticated;

-- Internal receipts link the exact evidence; no extra user-facing status is introduced.
create table internship_private.gbm_credit_applications (
  assignment_id uuid primary key references public.internship_assignments(id),
  authorization_id uuid not null references public.internship_gbm_credit_authorizations(id),
  record_id uuid not null unique references public.internship_execution_records(id),
  evaluation_id uuid not null references public.internship_evaluations(id),
  entry_point_id uuid not null references public.internship_attendance_points(id),
  exit_point_id uuid not null references public.internship_attendance_points(id),
  evidence_hash text not null,
  applied_at timestamptz not null default now()
);
alter table internship_private.gbm_credit_applications enable row level security;
revoke all on internship_private.gbm_credit_applications from public,anon,authenticated,service_role;
create policy gbm_applications_owner on internship_private.gbm_credit_applications
  for all to postgres using (true) with check (true);

-- Owner/cron only, SECURITY INVOKER, without setting or impersonating a JWT.
-- Default is a read-only preview of decisions. Cron explicitly supplies true.
create function internship_private.process_gbm_credits(p_apply boolean default false) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public,internship_private as $$
declare
  candidate record; a public.internship_assignments; sh public.internship_shifts;
  program public.internship_programs; rule public.internship_gbm_credit_authorizations;
  template public.internship_shift_templates; expected_entry timestamptz; expected_exit timestamptz;
  activity public.internship_activity_types; site public.internship_sites; resource public.internship_resources;
  e public.internship_evaluations; entry public.internship_attendance_points; departure public.internship_attendance_points;
  reasons text[]; new_record uuid; source_hash text; applied integer:=0; eligible integer:=0;
  pending jsonb:='[]'; ready jsonb:='[]';
  justification constant text:='Por determinação da Coordenação: carga integral do serviço de USB/AR encerrado, comprovada pelos pontos de entrada e saída e pela ficha própria do avaliador.';
begin
  if auth.uid() is not null then raise exception 'Rotina interna do agendador.' using errcode='42501'; end if;
  if not pg_try_advisory_xact_lock(hashtext('internship-gbm-auto-credit')) then
    return jsonb_build_object('applied',0,'busy',true); end if;
  for candidate in
    select a0.id from public.internship_assignments a0
    join public.internship_shifts s on s.id=a0.shift_id
    join public.internship_activity_types t on t.id=s.activity_type_id and t.code in ('usb','ar')
    join public.internship_gbm_credit_authorizations r on r.program_id=s.program_id and r.active
    join public.internship_programs p on p.id=s.program_id and p.status='publicado'
    where a0.status='prevista' and s.status='publicado' and s.ends_at<=now()
      and (s.starts_at at time zone p.timezone)::date>=r.effective_on
      and not exists (select 1 from public.internship_execution_records x where x.assignment_id=a0.id)
      and not exists (select 1 from internship_private.gbm_credit_applications x where x.assignment_id=a0.id)
    order by s.ends_at,a0.id
  loop
    begin
      -- The same assignment lock used by points, invites and manual homologation.
      select * into a from public.internship_assignments where id=candidate.id and status='prevista' for update skip locked;
      if not found then continue; end if;
      if not pg_try_advisory_xact_lock(hashtext('internship-change:'||a.id::text)) then continue; end if;
      select * into sh from public.internship_shifts where id=a.shift_id and status='publicado' for share;
      if not found then continue; end if;
      select * into program from public.internship_programs where id=sh.program_id and status='publicado' for share;
      if not found then continue; end if;
      select * into rule from public.internship_gbm_credit_authorizations where program_id=sh.program_id and active for share;
      if not found or exists (select 1 from public.internship_execution_records x where x.assignment_id=a.id)
        or exists (select 1 from internship_private.gbm_credit_applications x where x.assignment_id=a.id)
        or (sh.starts_at at time zone program.timezone)::date<rule.effective_on
        or sh.ends_at>now() then continue; end if;
      perform 1 from public.profiles where id=rule.authorized_by and active and role='coordenacao' for share;
      if not found then continue; end if;
      reasons:=array[]::text[];
      select * into activity from public.internship_activity_types where id=sh.activity_type_id for share;
      select * into site from public.internship_sites where id=sh.site_id for share;
      select * into resource from public.internship_resources where id=sh.resource_id for share;
      if activity.code not in ('usb','ar') or not activity.active or site.site_type<>'gbm' or not site.active
        or not resource.active or resource.resource_type is distinct from activity.code
        or sh.planned_minutes not in (720,1440) or extract(epoch from sh.ends_at-sh.starts_at)<>sh.planned_minutes*60
        or (sh.starts_at at time zone program.timezone)::date not between program.starts_on and program.ends_on then
        reasons:=array_append(reasons,'jornada_ou_modalidade_divergente'); end if;
      perform 1 from public.students where id=a.student_id and class_id=program.class_id
        and deleted_at is null and course_status='matriculado' for share;
      if not found then reasons:=array_append(reasons,'cadete_inativo'); end if;
      -- Weekday templates already include ABM travel in their curricular interval.
      -- Compare OBM points with the arrival/relief in the exact template linked to this shift.
      expected_entry:=sh.starts_at; expected_exit:=sh.ends_at;
      if sh.template_id is not null then
        select * into template from public.internship_shift_templates where id=sh.template_id for share;
        if not found or template.program_id<>sh.program_id or template.activity_type_id<>sh.activity_type_id
          or template.journey_minutes<>sh.planned_minutes
          or template.counting_start_time is distinct from (sh.starts_at at time zone program.timezone)::time
          or extract(isodow from sh.starts_at at time zone program.timezone)::integer<>all(template.start_weekdays) then
          reasons:=array_append(reasons,'padrao_operacional_divergente');
        elsif template.includes_travel then
          expected_entry:=((sh.starts_at at time zone program.timezone)::date+template.obm_arrival_time) at time zone program.timezone;
          if expected_entry<sh.starts_at then expected_entry:=expected_entry+interval '1 day'; end if;
          expected_exit:=((sh.ends_at at time zone program.timezone)::date+template.obm_departure_time) at time zone program.timezone;
          if expected_exit>sh.ends_at then expected_exit:=expected_exit-interval '1 day'; end if;
          if expected_entry>=expected_exit or expected_entry<sh.starts_at or expected_exit>sh.ends_at then
            reasons:=array_append(reasons,'padrao_operacional_divergente'); end if;
        end if;
      end if;
      if exists (select 1 from public.internship_cadet_reports r where r.assignment_id=a.id
        and (r.report_type<>'presenca' or nullif(btrim(r.reason),'') is not null or r.reported_exit_at is not null)) then
        reasons:=array_append(reasons,'relato_para_conferencia'); end if;
      if exists (select 1 from public.internship_handovers h where sh.id in (h.outgoing_shift_id,h.incoming_shift_id)) then
        reasons:=array_append(reasons,'passagem_de_servico'); end if;
      if exists (select 1 from public.internship_change_requests r where r.status='pendente'
        and a.id in (r.assignment_id,r.other_assignment_id))
        or exists (select 1 from public.internship_cancellation_request_items i
          join public.internship_cancellation_requests r on r.id=i.request_id
          where i.assignment_id=a.id and r.status='pendente') then
        reasons:=array_append(reasons,'alteracao_pendente'); end if;
      if internship_private.beach_instruction_conflict(sh.program_id,sh.starts_at,sh.ends_at) then
        reasons:=array_append(reasons,'instrucao_ou_qts'); end if;
      select * into entry from public.internship_attendance_points where assignment_id=a.id and point_type='entrada' for share;
      select * into departure from public.internship_attendance_points where assignment_id=a.id and point_type='saida' for share;
      if entry.id is null or departure.id is null then
        reasons:=array_append(reasons,'ponto_ausente');
      else
        if entry.student_id<>a.student_id or departure.student_id<>a.student_id
          or entry.location_status<>'dentro' or departure.location_status<>'dentro' then
          reasons:=array_append(reasons,'localizacao_ou_titular_divergente'); end if;
        -- No grace period or full-credit exception is presumed from the 14–19/11 order.
        if entry.recorded_at>expected_entry or departure.recorded_at<expected_exit
          or entry.recorded_at<expected_entry-interval '4 hours' or departure.recorded_at>expected_exit+interval '4 hours'
          or departure.recorded_at>now() then reasons:=array_append(reasons,'horarios_para_conferencia'); end if;
      end if;
      select * into e from public.internship_evaluations where assignment_id=a.id order by version desc limit 1 for share;
      if e.id is null or e.status not in ('respondida','liberada') then
        reasons:=array_append(reasons,'ficha_ausente_ou_nao_recebida');
      else
        if e.student_id<>a.student_id or e.context is distinct from public.internship_evaluation_context(a.id)
          or e.submitted_at is null or e.submitted_at<sh.ends_at or e.submitted_at>now()
          or length(btrim(coalesce(e.evaluator_name,''))) not between 3 and 120
          or length(btrim(coalesce(e.evaluator_unit,'')))<2 then
          reasons:=array_append(reasons,'ficha_divergente'); end if;
        begin
          perform public.internship_validate_evaluation(e.ratings,e.guidance,e.incident,e.incident_note);
          perform public.internship_validate_evaluation_details(e.details,activity.code);
          perform public.internship_validate_evaluation_basis(e.ratings,e.details,e.guidance);
        exception when check_violation or invalid_parameter_value or invalid_text_representation then
          reasons:=array_append(reasons,'ficha_incompleta');
        end;
        if e.incident is distinct from false or nullif(btrim(e.incident_note),'') is not null
          or e.details->>'coordinationNotified' is distinct from 'false'
          or exists (select 1 from jsonb_each_text(
            (case when jsonb_typeof(e.ratings)='object' then e.ratings else '{}'::jsonb end) ||
            (case when jsonb_typeof(e.details->'technicalRatings')='object' then e.details->'technicalRatings' else '{}'::jsonb end)) r
            where r.value in ('reforco','insuficiente')) then
          reasons:=array_append(reasons,'ocorrencia_ou_avaliacao_para_conferencia'); end if;
        if upper(regexp_replace(coalesce(e.details->>'vehiclePrefix',''),'[^a-zA-Z0-9]','','g'))
          !~ ('^'||upper(activity.code)||'[0-9]+$') then
          reasons:=array_append(reasons,'viatura_ausente_ou_divergente'); end if;
      end if;
      if cardinality(reasons)>0 then
        pending:=pending||jsonb_build_array(jsonb_build_object('assignmentId',a.id,'reasons',reasons)); continue;
      end if;
      eligible:=eligible+1;
      ready:=ready||jsonb_build_array(jsonb_build_object('assignmentId',a.id,'approvedMinutes',sh.planned_minutes));
      if not coalesce(p_apply,false) then continue; end if;
      source_hash:=md5(jsonb_build_array(to_jsonb(a),to_jsonb(sh),to_jsonb(e),to_jsonb(entry),to_jsonb(departure),to_jsonb(rule),
        jsonb_build_object('templateId',sh.template_id,'expectedEntry',expected_entry,'expectedExit',expected_exit))::text);
      insert into public.internship_execution_records(assignment_id,validation_status,attendance_status,
        actual_starts_at,actual_ends_at,approved_minutes,supervisor_name,supervisor_unit,paper_reference,
        decision_reason,entered_by,validated_by,validated_at)
      values(a.id,'homologado','integral',sh.starts_at,sh.ends_at,sh.planned_minutes,e.evaluator_name,e.evaluator_unit,
        'Avaliação '||e.id::text||' · versão '||e.version,justification,rule.authorized_by,rule.authorized_by,now())
        returning id into new_record;
      insert into internship_private.gbm_credit_applications(assignment_id,authorization_id,record_id,
        evaluation_id,entry_point_id,exit_point_id,evidence_hash)
        values(a.id,rule.id,new_record,e.id,entry.id,departure.id,source_hash);
      insert into public.audit_logs(actor_id,actor_role,entity,entity_id,action,after_data,reason)
        values(rule.authorized_by,'coordenacao','internship_gbm_credit',new_record,'insert',
          jsonb_build_object('assignmentId',a.id,'evaluationId',e.id,'entryPointId',entry.id,
            'exitPointId',departure.id,'approvedMinutes',sh.planned_minutes,'authorizationId',rule.id,'evidenceHash',source_hash),
          justification);
      applied:=applied+1;
    exception when unique_violation then
      pending:=pending||jsonb_build_array(jsonb_build_object('assignmentId',candidate.id,'reasons',array['decisao_concorrente']));
    end;
  end loop;
  return jsonb_build_object('applied',applied,'eligible',eligible,'ready',ready,'pending',pending);
end;
$$;
revoke all on function internship_private.process_gbm_credits(boolean) from public,anon,authenticated,service_role;

-- No authorization, retrospective hours or changes to existing functions in this migration.
-- Each activation is an audited, explicit Coordination action using the RPC above.
select cron.schedule('internship-gbm-auto-credit','*/5 * * * *','select internship_private.process_gbm_credits(true);');
notify pgrst,'reload schema';
