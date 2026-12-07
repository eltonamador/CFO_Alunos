-- Lote determinado pela Coordenação em 20/11/2026, após as confirmações no chat.
-- Horas apenas: não declara conferência de WhatsApp nem libera avaliações/notas.
begin isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $batch$
declare
 p jsonb := $payload$__PAYLOAD__$payload$::jsonb;
 item jsonb; context record; e public.internship_evaluations;
 entry public.internship_attendance_points; departure public.internship_attendance_points;
 current_record public.internship_execution_records; result public.internship_execution_records;
 actor uuid; new_id uuid; locked integer; fingerprint text; tbl text; hashes jsonb;
 snapshot jsonb:='{}'; before_loads jsonb; before_minutes bigint; after_minutes bigint;
 applied uuid[]:='{}'; added_minutes integer:=0; expected_delta integer; existing_count integer;
 names text[]:=array['duty_assignments','duty_permanence_services','duty_rosters','internship_activity_types','internship_assignments','internship_attendance_points','internship_cadet_reports','internship_cfsd_abm_executions','internship_cfsd_abm_links','internship_cfsd_activities','internship_cfsd_t5_authorizations','internship_cfsd_t5_historical_attestations','internship_cfsd_turns','internship_evaluations','internship_execution_records','internship_official_workload','internship_operation_plans','internship_programs','internship_resources','internship_score_conversions','internship_score_reviews','internship_shift_templates','internship_shifts','internship_sites','schedule_assignments','schedule_documents'];
begin
 select id into strict actor from public.profiles where id=(p->>'actorId')::uuid and active and role='coordenacao';
 perform set_config('request.jwt.claim.sub',actor::text,true);
 perform set_config('role','authenticated',true);
 if not public.internship_has_role(array['coordenacao']) or auth.uid() is distinct from actor then raise exception 'Coordenação ativa exigida'; end if;
 if jsonb_array_length(p->'rows')<>20
  or (select count(distinct x->>'assignment_id') from jsonb_array_elements(p->'rows') x)<>20
  or (select sum((x->>'approved_minutes')::integer) from jsonb_array_elements(p->'rows') x)<>15300
  or p->>'batchId'<>'eca42755-32ea-5d15-a59f-b4ec799c9677' then raise exception 'Lote diferente da prévia conferida'; end if;

 perform a.id from public.internship_assignments a join jsonb_to_recordset(p->'rows') x(assignment_id uuid) on x.assignment_id=a.id order by a.id for update of a;
 get diagnostics locked=row_count;
 if locked<>20 then raise exception 'Participações incompletas'; end if;
 -- A ficha é consultada com RLS; o lote não precisa nem recebe permissão de UPDATE.
 perform s.id from public.internship_shifts s join public.internship_assignments a on a.shift_id=s.id join jsonb_to_recordset(p->'rows') x(assignment_id uuid) on x.assignment_id=a.id order by s.id for share of s;
 -- Pontos são imutáveis; nenhuma permissão de UPDATE é requerida para consultá-los.
 foreach tbl in array names loop
  execute format('select coalesce(jsonb_agg(md5(to_jsonb(t)::text)),''[]''::jsonb) from public.%I t',tbl) into hashes;
  snapshot:=snapshot||jsonb_build_object(tbl,hashes);
 end loop;
 select sum(approved_minutes) into before_minutes from public.internship_official_workload where program_id=(p->>'programId')::uuid;
 select jsonb_object_agg(student_id::text,minutes) into before_loads from(select student_id,sum(approved_minutes) minutes from public.internship_official_workload where program_id=(p->>'programId')::uuid group by student_id) w;

 for item in select value from jsonb_array_elements(p->'rows') order by value->>'assignment_id' loop
  select r.* into current_record from public.internship_execution_records r where r.assignment_id=(item->>'assignment_id')::uuid and not exists(select 1 from public.internship_execution_records child where child.revision_of_id=r.id);
  if current_record.id is not null then
   if current_record.paper_reference=item->>'paper_reference' and current_record.validation_status='homologado'
    and current_record.attendance_status=item->>'attendance_status' and current_record.approved_minutes=(item->>'approved_minutes')::integer
    and current_record.actual_starts_at=(item->>'actual_starts_at')::timestamptz and current_record.actual_ends_at=(item->>'actual_ends_at')::timestamptz
    and current_record.revision_of_id is null then continue; end if;
   raise exception 'Já existe decisão diferente para %. Conciliar sem recreditar.',item->>'name';
  end if;
  if exists(select 1 from public.internship_execution_records where assignment_id=(item->>'assignment_id')::uuid) then raise exception 'Histórico inesperado'; end if;
  select a.student_id,a.status assignment_status,s.status shift_status,s.program_id,s.starts_at,s.ends_at,s.planned_minutes,t.code activity,s.id shift_id
   into strict context from public.internship_assignments a join public.internship_shifts s on s.id=a.shift_id join public.internship_activity_types t on t.id=s.activity_type_id where a.id=(item->>'assignment_id')::uuid;
  select * into strict e from public.internship_evaluations where id=(item->>'evaluation_id')::uuid;
  if context.assignment_status<>'prevista' or context.shift_status<>'publicado' or context.program_id<>(p->>'programId')::uuid
   or context.student_id<>(item->>'student_id')::uuid or context.activity<>item->>'activity'
   or context.starts_at<>(item->>'starts_at')::timestamptz or context.ends_at<>(item->>'ends_at')::timestamptz
   or context.ends_at>now() or (context.starts_at at time zone 'America/Belem')::date not between '2026-11-14' and '2026-11-19'
   or not exists(select 1 from public.students st where st.id=context.student_id and st.deleted_at is null and st.course_status='matriculado')
   or exists(select 1 from public.internship_handovers h where context.shift_id in(h.outgoing_shift_id,h.incoming_shift_id)) then raise exception 'Contexto alterado para %',item->>'name'; end if;
  if e.assignment_id<>(item->>'assignment_id')::uuid or e.version<>(item->>'evaluation_version')::integer or e.status not in('respondida','liberada')
   or e.context is distinct from public.internship_evaluation_assignment(e.assignment_id) or e.incident is distinct from false or e.submitted_at is null
   or e.evaluator_name is distinct from item->>'supervisor_name'
   or exists(select 1 from public.internship_evaluations n where n.assignment_id=e.assignment_id and n.version>e.version) then raise exception 'Avaliação alterada para %',item->>'name'; end if;
  select __FINGERPRINT__ into fingerprint from public.internship_assignments a join public.internship_shifts s on s.id=a.shift_id join lateral(select e0.* from public.internship_evaluations e0 where e0.assignment_id=a.id order by version desc limit 1) ev_source on true where a.id=(item->>'assignment_id')::uuid;
  if fingerprint is distinct from item->>'source_fingerprint' then raise exception 'Fonte mudou; renovar conferência para %',item->>'name'; end if;
  if (select count(*) from public.internship_attendance_points where assignment_id=e.assignment_id)<>2 then raise exception 'Par de pontos incompleto'; end if;
  select * into strict entry from public.internship_attendance_points where assignment_id=e.assignment_id and point_type='entrada';
  select * into strict departure from public.internship_attendance_points where assignment_id=e.assignment_id and point_type='saida';
  if entry.id<>(item->'entry'->>'id')::uuid or departure.id<>(item->'exit'->>'id')::uuid or entry.student_id<>context.student_id or departure.student_id<>context.student_id
   or entry.location_status not in('dentro','praia_livre') or departure.location_status not in('dentro','praia_livre')
   or departure.recorded_at<=entry.recorded_at or departure.recorded_at>now()
   or (item->>'actual_starts_at')::timestamptz is distinct from date_trunc('minute',entry.recorded_at)-(case when context.activity='guarda_vida' then interval '30 minutes' else interval '0' end)
   or (item->>'actual_ends_at')::timestamptz is distinct from date_trunc('minute',departure.recorded_at)+(case when context.activity='guarda_vida' then interval '30 minutes' else interval '0' end)
   or (item->>'approved_minutes')::integer<>(context.planned_minutes+case when context.activity='guarda_vida' then 60 else 0 end)
   or (context.activity='guarda_vida' and (context.planned_minutes<>480 or (context.starts_at at time zone 'America/Belem')::date<>'2026-11-15')) then raise exception 'Pontos/carga divergentes para %',item->>'name'; end if;

  new_id:=public.internship_homologate_execution(e.assignment_id,item->>'attendance_status',(item->>'actual_starts_at')::timestamptz,(item->>'actual_ends_at')::timestamptz,(item->>'approved_minutes')::integer,item->>'supervisor_name',item->>'paper_reference',item->>'occurrence_reason',true,item->>'decision_reason');
  select * into strict result from public.internship_execution_records where id=new_id;
  if result.revision_of_id is not null or result.validation_status<>'homologado' or result.attendance_status<>item->>'attendance_status'
   or result.approved_minutes<>(item->>'approved_minutes')::integer or result.actual_starts_at<>(item->>'actual_starts_at')::timestamptz
   or result.actual_ends_at<>(item->>'actual_ends_at')::timestamptz or result.entered_by<>actor or result.validated_by<>actor then raise exception 'Resultado inesperado'; end if;
  applied:=array_append(applied,e.assignment_id); added_minutes:=added_minutes+result.approved_minutes;
 end loop;
 select sum(approved_minutes) into after_minutes from public.internship_official_workload where program_id=(p->>'programId')::uuid;
 if after_minutes-before_minutes<>added_minutes then raise exception 'Acréscimo global diferente do lote'; end if;
 for context in select student_id,sum(approved_minutes) minutes from public.internship_official_workload where program_id=(p->>'programId')::uuid group by student_id loop
  select coalesce(sum((x->>'approved_minutes')::integer),0) into expected_delta from jsonb_array_elements(p->'rows') x where x->>'student_id'=context.student_id::text and (x->>'assignment_id')::uuid=any(applied);
  if context.minutes-coalesce((before_loads->>context.student_id::text)::bigint,0)<>expected_delta then raise exception 'Saldo inesperado para %',context.student_id; end if;
 end loop;
 foreach tbl in array names loop
  execute format('select coalesce(jsonb_agg(md5(to_jsonb(t)::text)),''[]''::jsonb) from public.%I t',tbl) into hashes;
  if not hashes @> (snapshot->tbl) then raise exception 'Registro anterior alterado em %',tbl; end if;
  if tbl not in('internship_execution_records','internship_official_workload') and jsonb_array_length(hashes)<>jsonb_array_length(snapshot->tbl) then raise exception 'Gravação indevida em %',tbl; end if;
 end loop;
 select count(*) into existing_count from public.internship_official_workload w join jsonb_to_recordset(p->'rows') x(assignment_id uuid) on x.assignment_id=w.assignment_id where w.program_id=(p->>'programId')::uuid;
 if existing_count<>20 or exists(select assignment_id from public.internship_official_workload where program_id=(p->>'programId')::uuid group by assignment_id having count(*)>1) then raise exception 'Conciliação final duplicada ou incompleta'; end if;
 raise notice 'Lote concluído: % novas participações, % minutos; 26 fontes anteriores preservadas',cardinality(applied),added_minutes;
end;
$batch$;
commit;
