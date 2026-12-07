-- Lote determinado pela Coordenação em 20/11/2026, após as confirmações no chat.
-- Horas apenas: não declara conferência de WhatsApp nem libera avaliações/notas.
begin isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $batch$
declare
 p jsonb := $payload${"batchId":"4d7d62df-28b1-454f-a843-4d9921c35de9","actorId":"3c374559-2460-4afc-bfb9-95191fd5c1d5","programId":"345ddc36-01c1-4c86-8410-9bcd2d38ba6f","rows":[{"exit":{"id":"e97af3f8-432f-4efc-890b-ed15755e5682","assignment_id":"0299497f-1986-4676-86f1-1f060011f940","student_id":"33333333-3333-3333-3333-333333333319","point_type":"saida","recorded_at":"2026-11-21T10:59:44.138469+00:00","location_status":"fora"},"name":"FREIRE","entry":{"id":"d9613b15-64c4-4b18-ab00-d716f592a909","assignment_id":"0299497f-1986-4676-86f1-1f060011f940","student_id":"33333333-3333-3333-3333-333333333319","point_type":"entrada","recorded_at":"2026-11-20T22:52:25.410493+00:00","location_status":"dentro"},"ends_at":"2026-11-21T09:00:00+00:00","activity":"usb","starts_at":"2026-11-20T21:00:00+00:00","student_id":"33333333-3333-3333-3333-333333333319","assignment_id":"0299497f-1986-4676-86f1-1f060011f940","evaluation_id":"a458f12a-2527-4d51-ab41-9f6a7e0499db","planned_minutes":720,"supervisor_name":"Tenente Di Lorena","evaluation_version":1,"source_fingerprint":"a5dfcab8376dc025512e5538ced69d87","approved_minutes":720,"actual_starts_at":"2026-11-20T22:52:00.000Z","actual_ends_at":"2026-11-21T09:00:00.000Z","attendance_status":"parcial","paper_reference":"Avaliação digital a458f12a-2527-4d51-ab41-9f6a7e0499db · v1 · Coordenação 21/11/2026 · lote 4d7d62df-28b1-454f-a843-4d9921c35de9","decision_reason":"Coordenação confirmou cumprimento, autorizou 12h e determinou considerar saída às 06h de 21/11; ponto posterior fora do local preservado.","occurrence_reason":"Saída às 06h atestada pela Coordenação; ponto original preservado."}]}$payload$::jsonb;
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
 if p->'rows'->0->>'assignment_id'<>'0299497f-1986-4676-86f1-1f060011f940' or jsonb_array_length(p->'rows')<>1
  or (select count(distinct x->>'assignment_id') from jsonb_array_elements(p->'rows') x)<>1
  or (select sum((x->>'approved_minutes')::integer) from jsonb_array_elements(p->'rows') x)<>720
  or p->>'batchId'<>'4d7d62df-28b1-454f-a843-4d9921c35de9' then raise exception 'Lote diferente da prévia conferida'; end if;

 perform a.id from public.internship_assignments a join jsonb_to_recordset(p->'rows') x(assignment_id uuid) on x.assignment_id=a.id order by a.id for update of a;
 get diagnostics locked=row_count;
 if locked<>1 then raise exception 'Participações incompletas'; end if;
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
   or context.ends_at>now() or (context.starts_at at time zone 'America/Belem')::date <> '2026-11-20'
   or not exists(select 1 from public.students st where st.id=context.student_id and st.deleted_at is null and st.course_status='matriculado')
   or exists(select 1 from public.internship_handovers h where context.shift_id in(h.outgoing_shift_id,h.incoming_shift_id)) then raise exception 'Contexto alterado para %',item->>'name'; end if;
  if e.assignment_id<>(item->>'assignment_id')::uuid or e.version<>(item->>'evaluation_version')::integer or e.status not in('respondida','liberada')
   or e.context is distinct from public.internship_evaluation_assignment(e.assignment_id) or e.incident is distinct from false or e.submitted_at is null
   or e.evaluator_name is distinct from item->>'supervisor_name'
   or exists(select 1 from public.internship_evaluations n where n.assignment_id=e.assignment_id and n.version>e.version) then raise exception 'Avaliação alterada para %',item->>'name'; end if;
  select md5(jsonb_build_object('assignment',to_jsonb(a),'shift',to_jsonb(s),'evaluation',to_jsonb(ev_source),'points',coalesce((select jsonb_agg(to_jsonb(pt_src) order by pt_src.id) from public.internship_attendance_points pt_src where pt_src.assignment_id=a.id),'[]'::jsonb),'reports',coalesce((select jsonb_agg(to_jsonb(r) order by r.id) from public.internship_cadet_reports r where r.assignment_id=a.id),'[]'::jsonb))::text) into fingerprint from public.internship_assignments a join public.internship_shifts s on s.id=a.shift_id join lateral(select e0.* from public.internship_evaluations e0 where e0.assignment_id=a.id order by version desc limit 1) ev_source on true where a.id=(item->>'assignment_id')::uuid;
  if fingerprint is distinct from item->>'source_fingerprint' then raise exception 'Fonte mudou; renovar conferência para %',item->>'name'; end if;
  if (select count(*) from public.internship_attendance_points where assignment_id=e.assignment_id)
    <> (case when jsonb_typeof(item->'exit')='null' then 1 else 2 end) then raise exception 'Pontos alterados'; end if;
  select * into strict entry from public.internship_attendance_points where assignment_id=e.assignment_id and point_type='entrada';
  if entry.id<>(item->'entry'->>'id')::uuid or entry.student_id<>context.student_id
    or entry.location_status is distinct from item->'entry'->>'location_status'
    or (entry.location_status not in ('dentro','praia_livre') and not
      (e.assignment_id='3d94fd75-2821-4a1c-94d8-b3b959d5730a' and entry.location_status='fora'))
    or (item->>'actual_starts_at')::timestamptz is distinct from date_trunc('minute',entry.recorded_at)-(case when context.activity='guarda_vida' then interval '30 minutes' else interval '0' end)
    then raise exception 'Entrada alterada para %',item->>'name'; end if;
  if jsonb_typeof(item->'exit')='null' then
    if not (e.assignment_id in ('833f2181-2221-4610-8ff4-fd57ba41566b','cd2632eb-db58-4858-a58c-508063da4848')
      and (item->>'actual_ends_at')::timestamptz='2026-11-15T21:30:00Z'::timestamptz
      or e.assignment_id='2d6dbfda-f387-49f6-a0db-c2e0f044b988'
      and (item->>'actual_ends_at')::timestamptz='2026-11-18T08:32:00Z'::timestamptz)
      then raise exception 'Atesto de saída não abrangido'; end if;
  else
    select * into strict departure from public.internship_attendance_points where assignment_id=e.assignment_id and point_type='saida';
    if departure.id<>(item->'exit'->>'id')::uuid or departure.student_id<>context.student_id
      or departure.location_status is distinct from item->'exit'->>'location_status'
      or (departure.location_status not in ('dentro','praia_livre') and not
        (e.assignment_id in ('5007ec2c-cafa-43ab-b43d-3366edeee796','83bb1c5a-57a9-4e81-ab67-2e8bd68bf3e1','0299497f-1986-4676-86f1-1f060011f940') and departure.location_status='fora'))
      or departure.recorded_at<=entry.recorded_at or departure.recorded_at>now()
      or (case when e.assignment_id='0299497f-1986-4676-86f1-1f060011f940'
        then (item->>'actual_ends_at')::timestamptz is distinct from '2026-11-21T09:00:00Z'::timestamptz
        else (item->>'actual_ends_at')::timestamptz is distinct from date_trunc('minute',departure.recorded_at) end)
      then raise exception 'Saída alterada para %',item->>'name'; end if;
  end if;
  if (item->>'actual_ends_at')::timestamptz<=(item->>'actual_starts_at')::timestamptz
    or (item->>'approved_minutes')::integer<>(context.planned_minutes+case when context.activity='guarda_vida' then 60 else 0 end)
    or (context.activity='guarda_vida' and (context.planned_minutes<>480 or (context.starts_at at time zone 'America/Belem')::date<>'2026-11-15'))
    then raise exception 'Carga/atesto divergente para %',item->>'name'; end if;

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
 if existing_count<>1 or exists(select assignment_id from public.internship_official_workload where program_id=(p->>'programId')::uuid group by assignment_id having count(*)>1) then raise exception 'Conciliação final duplicada ou incompleta'; end if;
 raise notice 'Lote concluído: % novas participações, % minutos; 26 fontes anteriores preservadas',cardinality(applied),added_minutes;
end;
$batch$;
commit;
