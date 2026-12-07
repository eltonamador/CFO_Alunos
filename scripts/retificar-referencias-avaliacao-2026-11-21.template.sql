-- Corrige apenas referência documental. Reitera a decisão anterior sem alterar horas ou execução.
begin isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $batch$
declare
 p jsonb := $payload$__PAYLOAD__$payload$::jsonb;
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
