-- Lote determinado pela Coordenação em 20/11/2026, após as confirmações no chat.
-- Horas apenas: não declara conferência de WhatsApp nem libera avaliações/notas.
begin isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $batch$
declare
 p jsonb := $payload${"batchId":"12b1df44-f20f-40d5-bf3d-123686945559","actorId":"3c374559-2460-4afc-bfb9-95191fd5c1d5","programId":"345ddc36-01c1-4c86-8410-9bcd2d38ba6f","rows":[{"exit":{"id":"8f8bb6f1-535d-4229-b3a2-4e5fc64d1ce0","assignment_id":"83bb1c5a-57a9-4e81-ab67-2e8bd68bf3e1","student_id":"33333333-3333-3333-3333-333333333301","point_type":"saida","recorded_at":"2026-11-18T07:44:07.163441+00:00","location_status":"fora"},"name":"RIVALDO","entry":{"id":"c8b53958-1b91-4d70-9fd8-3122e61cda54","assignment_id":"83bb1c5a-57a9-4e81-ab67-2e8bd68bf3e1","student_id":"33333333-3333-3333-3333-333333333301","point_type":"entrada","recorded_at":"2026-11-17T23:59:02.226201+00:00","location_status":"dentro"},"ends_at":"2026-11-18T09:00:00+00:00","activity":"ar","starts_at":"2026-11-17T21:00:00+00:00","student_id":"33333333-3333-3333-3333-333333333301","assignment_id":"83bb1c5a-57a9-4e81-ab67-2e8bd68bf3e1","evaluation_id":"7fb44185-644d-42c8-bd15-6cc908dd08e5","planned_minutes":720,"supervisor_name":"Cap Gesian","evaluation_version":1,"source_fingerprint":"7779ecb4cd520569f7210fa04b6819f9","approved_minutes":720,"actual_starts_at":"2026-11-17T23:59:00.000Z","actual_ends_at":"2026-11-18T07:44:00.000Z","attendance_status":"parcial","paper_reference":"Avaliação digital 7fb44185-644d-42c8-bd15-6cc908dd08e5 · v1 · atesto Coordenação 21/11/2026 · lote 12b1df44-f20f-40d5-bf3d-123686945559","decision_reason":"Coordenação confirmou cumprimento e autorizou a carga integral; divergências de GPS e ausências de ponto foram atestadas em 21/11/2026, preservados registros originais.","occurrence_reason":"Cumprimento e horário de saída atestados pela Coordenação."},{"exit":{"id":"b9ba0807-5755-4bc7-a097-62bfb0f51aea","assignment_id":"3d94fd75-2821-4a1c-94d8-b3b959d5730a","student_id":"33333333-3333-3333-3333-333333333313","point_type":"saida","recorded_at":"2026-11-16T08:03:27.077086+00:00","location_status":"dentro"},"name":"GIOVANNA","entry":{"id":"5eeae975-ca02-4e6d-a04a-20cb73d503fc","assignment_id":"3d94fd75-2821-4a1c-94d8-b3b959d5730a","student_id":"33333333-3333-3333-3333-333333333313","point_type":"entrada","recorded_at":"2026-11-15T22:30:52.737111+00:00","location_status":"fora"},"ends_at":"2026-11-16T10:45:00+00:00","activity":"usb","starts_at":"2026-11-15T22:45:00+00:00","student_id":"33333333-3333-3333-3333-333333333313","assignment_id":"3d94fd75-2821-4a1c-94d8-b3b959d5730a","evaluation_id":"5c230cef-eee6-4a9b-8947-148d3b4ac6bf","planned_minutes":720,"supervisor_name":"2º TEN HERIKA","evaluation_version":2,"source_fingerprint":"e60ebc0373c10270d97f6051b0ca6b43","approved_minutes":720,"actual_starts_at":"2026-11-15T22:30:00.000Z","actual_ends_at":"2026-11-16T08:03:00.000Z","attendance_status":"parcial","paper_reference":"Avaliação digital 5c230cef-eee6-4a9b-8947-148d3b4ac6bf · v2 · atesto Coordenação 21/11/2026 · lote 12b1df44-f20f-40d5-bf3d-123686945559","decision_reason":"Coordenação confirmou cumprimento e autorizou a carga integral; divergências de GPS e ausências de ponto foram atestadas em 21/11/2026, preservados registros originais.","occurrence_reason":"Cumprimento e horário de saída atestados pela Coordenação."},{"exit":null,"name":"DIAS JUNIOR","entry":{"id":"80c34932-b957-42ef-9824-a54f7e0dc550","assignment_id":"2d6dbfda-f387-49f6-a0db-c2e0f044b988","student_id":"33333333-3333-3333-3333-333333333316","point_type":"entrada","recorded_at":"2026-11-17T23:46:27.222852+00:00","location_status":"dentro"},"ends_at":"2026-11-18T09:00:00+00:00","activity":"usb","starts_at":"2026-11-17T21:00:00+00:00","student_id":"33333333-3333-3333-3333-333333333316","assignment_id":"2d6dbfda-f387-49f6-a0db-c2e0f044b988","evaluation_id":"5cec0610-be27-4f3a-ae6c-27c9ee978b3e","planned_minutes":720,"supervisor_name":"2 Ten Nilson","evaluation_version":2,"source_fingerprint":"6824e24a3efe6afc25a7406b75405fca","approved_minutes":720,"actual_starts_at":"2026-11-17T23:46:00.000Z","actual_ends_at":"2026-11-18T08:32:00.000Z","attendance_status":"parcial","paper_reference":"Avaliação digital 5cec0610-be27-4f3a-ae6c-27c9ee978b3e · v2 · atesto Coordenação 21/11/2026 · lote 12b1df44-f20f-40d5-bf3d-123686945559","decision_reason":"Coordenação confirmou cumprimento e autorizou a carga integral; divergências de GPS e ausências de ponto foram atestadas em 21/11/2026, preservados registros originais.","occurrence_reason":"Cumprimento e horário de saída atestados pela Coordenação."},{"exit":null,"name":"J. BORGES","entry":{"id":"d0703914-97de-4ff2-863e-ce42576face9","assignment_id":"833f2181-2221-4610-8ff4-fd57ba41566b","student_id":"33333333-3333-3333-3333-333333333328","point_type":"entrada","recorded_at":"2026-11-15T16:27:39.061352+00:00","location_status":"praia_livre"},"ends_at":"2026-11-15T21:00:00+00:00","activity":"guarda_vida","starts_at":"2026-11-15T13:00:00+00:00","student_id":"33333333-3333-3333-3333-333333333328","assignment_id":"833f2181-2221-4610-8ff4-fd57ba41566b","evaluation_id":"cb84299c-eed4-45ee-8f05-eb20c98a0bbf","planned_minutes":480,"supervisor_name":"2° Ten Nilson","evaluation_version":1,"source_fingerprint":"6ca7876b46be78954f699a206abf8582","approved_minutes":540,"actual_starts_at":"2026-11-15T15:57:00.000Z","actual_ends_at":"2026-11-15T21:30:00.000Z","attendance_status":"parcial","paper_reference":"Avaliação digital cb84299c-eed4-45ee-8f05-eb20c98a0bbf · v1 · atesto Coordenação 21/11/2026 · lote 12b1df44-f20f-40d5-bf3d-123686945559","decision_reason":"Coordenação confirmou cumprimento e autorizou a carga integral; divergências de GPS e ausências de ponto foram atestadas em 21/11/2026, preservados registros originais. Praia: término atestado às 18h e 30 min de mobilização e desmobilização.","occurrence_reason":"Cumprimento e horário de saída atestados pela Coordenação."},{"exit":{"id":"fe72473e-ebf1-4963-af89-88916a34fbe6","assignment_id":"5007ec2c-cafa-43ab-b43d-3366edeee796","student_id":"33333333-3333-3333-3333-333333333329","point_type":"saida","recorded_at":"2026-11-16T09:04:30.830337+00:00","location_status":"fora"},"name":"CAROLINA","entry":{"id":"91b1bc87-a9d7-420a-8cfb-1bfaa509031b","assignment_id":"5007ec2c-cafa-43ab-b43d-3366edeee796","student_id":"33333333-3333-3333-3333-333333333329","point_type":"entrada","recorded_at":"2026-11-15T16:33:06.689823+00:00","location_status":"dentro"},"ends_at":"2026-11-16T10:45:00+00:00","activity":"ar","starts_at":"2026-11-15T10:45:00+00:00","student_id":"33333333-3333-3333-3333-333333333329","assignment_id":"5007ec2c-cafa-43ab-b43d-3366edeee796","evaluation_id":"60c020f7-b5f4-4b5f-a3e1-e275c82ca0e2","planned_minutes":1440,"supervisor_name":"Ten Herika","evaluation_version":2,"source_fingerprint":"24ef31dd7dc94fbcf9d474205f10f9a4","approved_minutes":1440,"actual_starts_at":"2026-11-15T16:33:00.000Z","actual_ends_at":"2026-11-16T09:04:00.000Z","attendance_status":"parcial","paper_reference":"Avaliação digital 60c020f7-b5f4-4b5f-a3e1-e275c82ca0e2 · v2 · atesto Coordenação 21/11/2026 · lote 12b1df44-f20f-40d5-bf3d-123686945559","decision_reason":"Coordenação confirmou cumprimento e autorizou a carga integral; divergências de GPS e ausências de ponto foram atestadas em 21/11/2026, preservados registros originais.","occurrence_reason":"Cumprimento e horário de saída atestados pela Coordenação."},{"exit":null,"name":"HAMILTON","entry":{"id":"cfbbfba2-e9d9-45d9-9bce-6c077fd85ff2","assignment_id":"cd2632eb-db58-4858-a58c-508063da4848","student_id":"711a0481-3a38-42e4-8aed-bec0cb22ef49","point_type":"entrada","recorded_at":"2026-11-15T16:26:22.372432+00:00","location_status":"praia_livre"},"ends_at":"2026-11-15T21:00:00+00:00","activity":"guarda_vida","starts_at":"2026-11-15T13:00:00+00:00","student_id":"711a0481-3a38-42e4-8aed-bec0cb22ef49","assignment_id":"cd2632eb-db58-4858-a58c-508063da4848","evaluation_id":"ce7e8fc0-7e1e-4174-a14e-5ffad7e25b81","planned_minutes":480,"supervisor_name":"2° Ten Nilson","evaluation_version":1,"source_fingerprint":"0d6f73e13038fd476d43503c57bdd69f","approved_minutes":540,"actual_starts_at":"2026-11-15T15:56:00.000Z","actual_ends_at":"2026-11-15T21:30:00.000Z","attendance_status":"parcial","paper_reference":"Avaliação digital ce7e8fc0-7e1e-4174-a14e-5ffad7e25b81 · v1 · atesto Coordenação 21/11/2026 · lote 12b1df44-f20f-40d5-bf3d-123686945559","decision_reason":"Coordenação confirmou cumprimento e autorizou a carga integral; divergências de GPS e ausências de ponto foram atestadas em 21/11/2026, preservados registros originais. Praia: término atestado às 18h e 30 min de mobilização e desmobilização.","occurrence_reason":"Cumprimento e horário de saída atestados pela Coordenação."},{"exit":{"id":"e9786b3a-a9d0-4e22-a882-684941e38db6","assignment_id":"1d5c58d9-8256-4062-abb2-763912094042","student_id":"33333333-3333-3333-3333-333333333329","point_type":"saida","recorded_at":"2026-11-18T20:56:49.293025+00:00","location_status":"fora"},"name":"CAROLINA","entry":{"id":"093e8b33-d4fe-4a37-923b-4a25da95a449","assignment_id":"1d5c58d9-8256-4062-abb2-763912094042","student_id":"33333333-3333-3333-3333-333333333329","point_type":"entrada","recorded_at":"2026-11-18T00:04:31.741323+00:00","location_status":"dentro"},"ends_at":"2026-11-18T09:00:00+00:00","activity":"usb","starts_at":"2026-11-17T21:00:00+00:00","student_id":"33333333-3333-3333-3333-333333333329","assignment_id":"1d5c58d9-8256-4062-abb2-763912094042","evaluation_id":"244813da-44dd-49dc-a461-61cbfb821047","planned_minutes":720,"supervisor_name":"Ten Ranon","evaluation_version":2,"source_fingerprint":"36bf9e975d3a474f7f492fd84a553bae","approved_minutes":720,"actual_starts_at":"2026-11-18T00:04:00.000Z","actual_ends_at":"2026-11-18T09:00:00.000Z","attendance_status":"parcial","paper_reference":"Avaliação digital 244813da-44dd-49dc-a461-61cbfb821047 · v2 · atesto Coordenação 21/11/2026 · lote 12b1df44-f20f-40d5-bf3d-123686945559","decision_reason":"Coordenação confirmou cumprimento e determinou considerar saída às 06h de 18/11; ponto posterior fora do local preservado sem alteração.","occurrence_reason":"Saída às 06h atestada pela Coordenação; ponto original preservado."}]}$payload$::jsonb;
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
 if jsonb_array_length(p->'rows')<>7
  or (select count(distinct x->>'assignment_id') from jsonb_array_elements(p->'rows') x)<>7
  or (select sum((x->>'approved_minutes')::integer) from jsonb_array_elements(p->'rows') x)<>5400
  or p->>'batchId'<>'12b1df44-f20f-40d5-bf3d-123686945559' then raise exception 'Lote diferente da prévia conferida'; end if;

 perform a.id from public.internship_assignments a join jsonb_to_recordset(p->'rows') x(assignment_id uuid) on x.assignment_id=a.id order by a.id for update of a;
 get diagnostics locked=row_count;
 if locked<>7 then raise exception 'Participações incompletas'; end if;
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
   or context.ends_at>now() or (context.starts_at at time zone 'America/Belem')::date not between '2026-11-15' and '2026-11-17'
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
        (e.assignment_id in ('5007ec2c-cafa-43ab-b43d-3366edeee796','83bb1c5a-57a9-4e81-ab67-2e8bd68bf3e1','1d5c58d9-8256-4062-abb2-763912094042') and departure.location_status='fora'))
      or departure.recorded_at<=entry.recorded_at or departure.recorded_at>now()
      or (case when e.assignment_id='1d5c58d9-8256-4062-abb2-763912094042'
        then (item->>'actual_ends_at')::timestamptz is distinct from '2026-11-18T09:00:00Z'::timestamptz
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
 if existing_count<>7 or exists(select assignment_id from public.internship_official_workload where program_id=(p->>'programId')::uuid group by assignment_id having count(*)>1) then raise exception 'Conciliação final duplicada ou incompleta'; end if;
 raise notice 'Lote concluído: % novas participações, % minutos; 26 fontes anteriores preservadas',cardinality(applied),added_minutes;
end;
$batch$;
commit;
