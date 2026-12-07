-- Corrige apenas referência documental. Reitera a decisão anterior sem alterar horas ou execução.
begin isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $batch$
declare
 p jsonb := $payload${"batchId":"706a5651-710c-4f7e-bdb1-405ccd78de24","actorId":"3c374559-2460-4afc-bfb9-95191fd5c1d5","rows":[{"ref":"35f97959-7b9a-49bd-9153-61206c0a5598","own_id":"09dec00f-efc9-4724-9f2b-87d20a1460db","record_id":"52a72e22-c252-4d95-837b-e50745fe4ff4","own_version":2,"record_hash":"6bff0639b1b579362bb0ac522ca7671d","assignment_id":"005beb6c-9bcd-410f-a57d-00d5a1b02eb5","evaluation_hash":"50ec8f3998000728cc06062648c14841","approved_minutes":720},{"ref":"627c95b1-d6b7-4c15-9a2c-f41d9b5373b3","own_id":"fa5b17ae-6026-4034-b75b-a51642b558c2","record_id":"5ff3ace2-9a94-4372-abdd-1dd50b8c8f8e","own_version":1,"record_hash":"5e4f714f1e4b7626506b64291168adbd","assignment_id":"0321928c-2ef4-4128-abe3-7f6d1afcbb27","evaluation_hash":"a1bc0e92a2187edec7e1af7bc2509100","approved_minutes":720},{"ref":"4cdcd423-7460-460f-a59a-51a7cae120db","own_id":"4bc56f34-a4e0-4e94-866c-cfb01a87d49c","record_id":"862272f7-f1ff-4ab6-acfe-7c3735ea693e","own_version":1,"record_hash":"b7f3d21e28eeff2aa527683d63606cca","assignment_id":"0331e2b2-73b9-4292-840d-ed4b0eca8eac","evaluation_hash":"3d00af5fc438367eea0d433e7c3d19db","approved_minutes":720},{"ref":"4cdcd423-7460-460f-a59a-51a7cae120db","own_id":"6e6bda39-aaee-467e-b49d-e94cf95cfcf2","record_id":"f3d5fe49-1d3e-4c9e-84c8-77c0b8ed5251","own_version":1,"record_hash":"76e7a116853e000a6a3a50f310894782","assignment_id":"03fba233-df76-4209-a8d7-42511eb17945","evaluation_hash":"6f79be49cc6ddbc98d4726e055b01524","approved_minutes":720},{"ref":"4cdcd423-7460-460f-a59a-51a7cae120db","own_id":"aa7d6121-a52f-4173-9a97-dd7cfe2e54a1","record_id":"85384542-fa8a-454c-9970-9e02f9773760","own_version":1,"record_hash":"187f62bfc3e790e8cbbd0eaf1ddb0d7a","assignment_id":"1946147b-5a8c-46d9-9d36-5690cd5b679b","evaluation_hash":"b77ad895273a92542812fa127b5d2f87","approved_minutes":720},{"ref":"545613ce-625e-4fd7-b373-c02c019501c9","own_id":"0b96a830-51cf-436b-b9df-6893429cc7f0","record_id":"fd8d84a1-cbc7-4404-a033-b01c1f2207ef","own_version":2,"record_hash":"98e355cff4d96a94affd752bd0ce4acb","assignment_id":"1fcbab0b-581a-44c4-afa7-a49b13de7a80","evaluation_hash":"69e70952b3732eccbff83b41166867a2","approved_minutes":720},{"ref":"627c95b1-d6b7-4c15-9a2c-f41d9b5373b3","own_id":"bbbae5af-e262-4ea3-8c02-1950078afe31","record_id":"b5747d19-f82a-4bf4-8ba7-dcba9200ca9f","own_version":1,"record_hash":"1296468d375278993fc2ea20aa9b1974","assignment_id":"24c10a17-5699-4adc-940a-de543b6455bb","evaluation_hash":"afbcadd1c1ce87662dd3b23e41680516","approved_minutes":720},{"ref":"4cdcd423-7460-460f-a59a-51a7cae120db","own_id":"94a11fea-da71-48f0-bec0-94bb00cc9d5f","record_id":"af3b6cea-1ad0-4a23-b7f7-0a0d71eec7fb","own_version":1,"record_hash":"2ebb1304ae5c3453d2df2a41af9b23f8","assignment_id":"26ce31f9-2506-45ab-8ae3-5cdaa46d5e4f","evaluation_hash":"537a00c63a2b2427d102bc8f926db5ee","approved_minutes":720},{"ref":"545613ce-625e-4fd7-b373-c02c019501c9","own_id":"f3a48bec-12db-4b8c-bdf6-2086b293181f","record_id":"04177e37-08a4-442d-a438-4f9392cef13a","own_version":2,"record_hash":"e13ad56f5d186c881db4db7aa0cb4ffb","assignment_id":"2774d262-a8de-41e6-b5f8-eb38c9e8ea73","evaluation_hash":"70dd64a31d920a42e291c6e4e1ff65c8","approved_minutes":720},{"ref":"a4212e64-dd4e-4aa1-939a-5c60fea10e53","own_id":"3466a89f-05dd-4c53-9818-dc1c08ef9370","record_id":"58b12ea8-347f-4c50-af31-22493e73ac7f","own_version":3,"record_hash":"9f0136fe06c548647002b37746987b93","assignment_id":"5823a644-73dc-47c0-85fe-6f4feb003037","evaluation_hash":"51129f0921b9b5412eaf70bcbb0c4ae1","approved_minutes":720},{"ref":"35f97959-7b9a-49bd-9153-61206c0a5598","own_id":"7ff6bd79-00f9-4333-8f1a-4c8eb07618b4","record_id":"d87b8f89-56f8-43d6-8e0b-b16e0c789034","own_version":3,"record_hash":"71a90e0f5745bb1402e7cc97dc9d023c","assignment_id":"705d78de-5733-4a76-af03-3d5a9cabbc57","evaluation_hash":"0b350a56b6994f2aad5abc89f48ea8f3","approved_minutes":720},{"ref":"03a570a5-7c54-4a53-881b-dfcd2c52e73e","own_id":"24402d4f-3c75-48fa-8f49-01b52051232f","record_id":"c09ae17d-b135-459a-932f-361ea8cc379e","own_version":2,"record_hash":"e249a44e6e6739df94cd4fc7b736f0e8","assignment_id":"77954ea2-c454-4a83-b874-590130d6bac9","evaluation_hash":"52131605710a26476974b0dcf0b1f8d4","approved_minutes":720},{"ref":"627c95b1-d6b7-4c15-9a2c-f41d9b5373b3","own_id":"5e8e8393-d4bd-4629-86bf-b223aa74b72f","record_id":"c7880336-5a55-4882-9617-b2c57f17f05c","own_version":2,"record_hash":"04cc92a5d81dfd78a27c5df127206bcb","assignment_id":"a39a3643-4e40-4625-82d6-9c853bf2b799","evaluation_hash":"2326ab5e154cb6544f80e06bc4ea5cb4","approved_minutes":720},{"ref":"4cdcd423-7460-460f-a59a-51a7cae120db","own_id":"d7e69f83-b0ef-4d8d-92a4-f976fd04ca36","record_id":"ec4ff7be-9c18-4bc7-b93f-84315c7febeb","own_version":1,"record_hash":"ea2812a4e0f076c9d41102f0c0a4d893","assignment_id":"a8280ccf-8b19-4322-bbac-9a2e21f75356","evaluation_hash":"0a244c2cf98ed655d699f621b93b0fd6","approved_minutes":173},{"ref":"545613ce-625e-4fd7-b373-c02c019501c9","own_id":"4b4f4c5a-0b20-4121-8635-59c7c21bb2ff","record_id":"889ffdc1-697a-48b8-9c90-74805b2901c4","own_version":1,"record_hash":"4a628be074523d9a4d2b039d5a87739f","assignment_id":"bcadbd11-cde8-491d-93df-94f9850f0aeb","evaluation_hash":"a1b0a198a7545c9a5007d74bc438bab1","approved_minutes":720},{"ref":"03a570a5-7c54-4a53-881b-dfcd2c52e73e","own_id":"4ddb148d-b81c-4aa7-88a5-70a3af45f482","record_id":"52350271-06cf-43f5-ad1a-f373882828e2","own_version":1,"record_hash":"57182dd7d2f06ad686f81a7f3cdca83e","assignment_id":"c5264f32-66d2-4391-a524-67dc5a63ce4c","evaluation_hash":"db04d9acc331a80cc5f7e38fd965e63d","approved_minutes":720},{"ref":"03a570a5-7c54-4a53-881b-dfcd2c52e73e","own_id":"ecac08ae-8627-437a-98c8-b3c2909bc244","record_id":"8f5927ed-6dae-45a9-9c1d-5ccc64e34993","own_version":1,"record_hash":"ba7a95230cca666f01d1559f3ce0ed59","assignment_id":"c59458f7-6ce7-4e34-b0a3-1b607749586c","evaluation_hash":"43ab84538d7f49a7bb9fecd3efc98409","approved_minutes":720},{"ref":"545613ce-625e-4fd7-b373-c02c019501c9","own_id":"7c31bd3c-8374-4e7b-a4f1-4298c1ab64e1","record_id":"4ef0bf6e-6fc7-4ec4-9083-a68535b2b4cc","own_version":2,"record_hash":"c0d7f0db2d21a6e5c8038da2e2239c27","assignment_id":"ce97c15d-2f0c-4b99-ba09-e83a371be771","evaluation_hash":"e3d65af67e7add733c2c4bf51c14d001","approved_minutes":720},{"ref":"a4212e64-dd4e-4aa1-939a-5c60fea10e53","own_id":"c2b79033-8a7e-4689-a05e-f334dc7c69ba","record_id":"e10a10fd-1a91-44e4-ae9c-4cd6f532ced1","own_version":1,"record_hash":"d5c39f1929f3199f451e75f99cceaceb","assignment_id":"dd0b1a0d-e687-43b6-8178-cc6bade2a710","evaluation_hash":"19549ec91405c9bcbcaf0e0971b3963d","approved_minutes":1440},{"ref":"a4212e64-dd4e-4aa1-939a-5c60fea10e53","own_id":"4a7b8b80-0cd8-40a5-a6cd-0e4ef5f12fe3","record_id":"44fd9468-01eb-4645-825a-069f513a74e5","own_version":1,"record_hash":"d3a2fb86a24a01c5ca1fa66418dffd90","assignment_id":"e58a3819-60db-4f2a-bb10-fb6b83191e41","evaluation_hash":"9974d532f1e8942a6c7f29b2b370ed50","approved_minutes":720},{"ref":"627c95b1-d6b7-4c15-9a2c-f41d9b5373b3","own_id":"5b9974ac-193d-46ee-91c4-129830d00871","record_id":"1d892d69-b116-4245-bf8b-ba16c0fbd995","own_version":2,"record_hash":"a7d86b0def16f4dc92046e5b0e6a270a","assignment_id":"e8705695-f321-4b1f-9f18-a9d6ca4c5a5d","evaluation_hash":"a5a38ab7bd3737142d567f76263ac340","approved_minutes":720},{"ref":"a4212e64-dd4e-4aa1-939a-5c60fea10e53","own_id":"2c0ba16e-6817-4107-9ac7-6d78c2f7c299","record_id":"dbcda721-f164-478b-a9d3-85161538153b","own_version":4,"record_hash":"7989800c7cc1ebea96fd5c07e09bac71","assignment_id":"ef89efca-6688-4ac3-90a9-b83a1cfd81a0","evaluation_hash":"fb24f2bd8f567e9e6b52089f399ebf5f","approved_minutes":720}]}$payload$::jsonb;
 item jsonb; old_record public.internship_execution_records; new_record public.internship_execution_records;
 own_eval public.internship_evaluations; bad_eval public.internship_evaluations; actor uuid;
 new_id uuid; old_total bigint; new_total bigint; old_balances jsonb; new_balances jsonb;
 tbl text; hashes jsonb; snapshot jsonb:='{}'; n integer:=0; expected text;
 names text[]:=array['duty_assignments','duty_permanence_services','duty_rosters','internship_activity_types','internship_assignments','internship_attendance_points','internship_cadet_reports','internship_cfsd_abm_executions','internship_cfsd_abm_links','internship_cfsd_activities','internship_cfsd_t5_authorizations','internship_cfsd_t5_historical_attestations','internship_cfsd_turns','internship_evaluations','internship_execution_records','internship_official_workload','internship_operation_plans','internship_programs','internship_resources','internship_score_conversions','internship_score_reviews','internship_shift_templates','internship_shifts','internship_sites','schedule_assignments','schedule_documents'];
begin
 select id into strict actor from public.profiles where id=(p->>'actorId')::uuid and active and role='coordenacao';
 perform set_config('request.jwt.claim.sub',actor::text,true); perform set_config('role','authenticated',true);
 if not public.internship_has_role(array['coordenacao']) or auth.uid() is distinct from actor then raise exception 'Coordenação ativa exigida'; end if;
 if p->>'batchId'<>'706a5651-710c-4f7e-bdb1-405ccd78de24' or jsonb_array_length(p->'rows')<>22
  or (select count(distinct x->>'assignment_id') from jsonb_array_elements(p->'rows') x)<>22 then raise exception 'Lote diferente da conferência'; end if;
 perform a.id from public.internship_assignments a join jsonb_to_recordset(p->'rows') x(assignment_id uuid) on x.assignment_id=a.id order by a.id for update of a;
 get diagnostics n=row_count; if n<>22 then raise exception 'Participações incompletas'; end if;
 foreach tbl in array names loop
  execute format('select coalesce(jsonb_agg(md5(to_jsonb(t)::text)),''[]''::jsonb) from public.%I t',tbl) into hashes;
  snapshot:=snapshot||jsonb_build_object(tbl,hashes);
 end loop;
 select coalesce(sum(approved_minutes),0) into old_total from public.internship_official_workload;
 select jsonb_object_agg(student_id::text,minutes) into old_balances from (select student_id,sum(approved_minutes) minutes from public.internship_official_workload group by student_id) w;
 for item in select value from jsonb_array_elements(p->'rows') order by value->>'assignment_id' loop
  select * into strict old_record from public.internship_execution_records where id=(item->>'record_id')::uuid;
  -- Repetição só é reconhecida se a revisão tiver a mesma origem e o mesmo lote.
  if exists(select 1 from public.internship_execution_records r where r.revision_of_id=old_record.id
    and r.paper_reference=replace(old_record.paper_reference,item->>'ref',item->>'own_id')
    and r.decision_reason like '%'||(p->>'batchId')||'%' and r.approved_minutes=old_record.approved_minutes
    and not exists(select 1 from public.internship_execution_records c where c.revision_of_id=r.id)) then continue; end if;
  if old_record.assignment_id<>(item->>'assignment_id')::uuid or old_record.validation_status<>'homologado'
    or md5(to_jsonb(old_record)::text)<>item->>'record_hash'
    or old_record.approved_minutes<>(item->>'approved_minutes')::integer
    or old_record.supervisor_unit is not null
    or exists(select 1 from public.internship_execution_records c where c.revision_of_id=old_record.id)
    then raise exception 'Ficha alterada; refazer conferência'; end if;
  select * into strict own_eval from public.internship_evaluations where id=(item->>'own_id')::uuid;
  select * into strict bad_eval from public.internship_evaluations where id=(item->>'ref')::uuid;
  if own_eval.assignment_id<>old_record.assignment_id or own_eval.status<>'liberada'
    or own_eval.version<>(item->>'own_version')::integer or md5(to_jsonb(own_eval)::text)<>item->>'evaluation_hash'
    or own_eval.context is distinct from public.internship_evaluation_assignment(old_record.assignment_id)
    or own_eval.student_id is distinct from (select a.student_id from public.internship_assignments a where a.id=old_record.assignment_id)
    or exists(select 1 from public.internship_evaluations later where later.assignment_id=own_eval.assignment_id and later.version>own_eval.version)
    or bad_eval.assignment_id=old_record.assignment_id or position(bad_eval.id::text in old_record.paper_reference)=0
    then raise exception 'Referência ou avaliação própria mudou'; end if;
  expected:=replace(old_record.paper_reference,bad_eval.id::text,own_eval.id::text);
  new_id:=public.internship_homologate_execution(old_record.assignment_id,old_record.attendance_status,
    old_record.actual_starts_at,old_record.actual_ends_at,old_record.approved_minutes,old_record.supervisor_name,
    expected,old_record.occurrence_reason,old_record.occurrence_justified,
    'Retificação documental com ficha própria liberada; versão e decisão anteriores preservadas. Lote '||(p->>'batchId')||'. '||coalesce(old_record.decision_reason,''));
  select * into strict new_record from public.internship_execution_records where id=new_id;
  if new_record.revision_of_id<>old_record.id or new_record.approved_minutes<>old_record.approved_minutes
    or new_record.attendance_status<>old_record.attendance_status
    or new_record.actual_starts_at is distinct from old_record.actual_starts_at
    or new_record.actual_ends_at is distinct from old_record.actual_ends_at
    or new_record.supervisor_name is distinct from old_record.supervisor_name
    or new_record.supervisor_unit is distinct from old_record.supervisor_unit
    or new_record.occurrence_reason is distinct from old_record.occurrence_reason
    or new_record.occurrence_justified is distinct from old_record.occurrence_justified
    or new_record.paper_reference is distinct from expected then raise exception 'Revisão alterou dados de execução'; end if;
 end loop;
 select coalesce(sum(approved_minutes),0) into new_total from public.internship_official_workload;
 select jsonb_object_agg(student_id::text,minutes) into new_balances from (select student_id,sum(approved_minutes) minutes from public.internship_official_workload group by student_id) w;
 if old_total<>new_total or old_balances is distinct from new_balances then raise exception 'A revisão alterou carga'; end if;
 foreach tbl in array names loop
  execute format('select coalesce(jsonb_agg(md5(to_jsonb(t)::text)),''[]''::jsonb) from public.%I t',tbl) into hashes;
  if tbl='internship_official_workload' then continue; end if;
  if not hashes @> (snapshot->tbl) then raise exception 'Registro anterior alterado em %',tbl; end if;
  if tbl<>'internship_execution_records' and jsonb_array_length(hashes)<>jsonb_array_length(snapshot->tbl) then raise exception 'Gravação inesperada em %',tbl; end if;
 end loop;
 if exists(select assignment_id from public.internship_official_workload group by assignment_id having count(*)>1) then raise exception 'Duplicidade no livro'; end if;
end;
$batch$;
commit;
