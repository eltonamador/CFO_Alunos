-- Solicitação expressa da Coordenação em 02/12/2026.
-- Lote atômico: exceção identificada e substituição pela RPC existente.
begin;
set local timezone = 'UTC';
do $operation$
declare
  v_actor constant uuid := '3c374559-2460-4afc-bfb9-95191fd5c1d5';
  v_outgoing constant uuid := '38afb0e0-1370-4166-a6fc-8f4dc3f81d16';
  v_student constant uuid := '33333333-3333-3333-3333-333333333329';
  v_early constant uuid := '79bb912b-6824-4c0a-9787-29bd515864fa';
  v_later constant uuid := '994ae29c-9d17-47dd-88e5-18a70ad91bf2';
  v_new uuid;
  v_reason constant text := 'Substituição autorizada pela Coordenação: titular com ausência justificada por atestado até 02/12, sem crédito neste plantão; Carolina autorizada excepcionalmente com 12 horas de descanso até o serviço seguinte.';
begin
  perform set_config('request.jwt.claim.sub',v_actor::text,true);
  if not public.internship_is_coordinator() then
    raise exception 'Perfil da Coordenação inativo ou não identificado.';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_student::text));
  perform 1 from public.internship_assignments where id in (v_outgoing,v_later) order by id for update;
  perform 1 from public.internship_shifts where id in
    (v_early,'cf6472d0-bcf7-4e31-a41c-b5fa5688fa39') order by id for update;
  if now() >= timestamptz '2026-12-02 18:00:00-03' then
    raise exception 'O plantão iniciou; é necessária a rotina de passagem.';
  end if;
  if not exists (
    select 1 from public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id
    where a.id=v_outgoing and a.student_id='33333333-3333-3333-3333-333333333320'
      and a.shift_id=v_early and a.status='prevista' and sh.status='publicado'
      and md5(jsonb_build_object('assignment',to_jsonb(a),'shift',to_jsonb(sh))::text)='9dc3f32b454a8fc1cb71225d36ea4107'
  ) or not exists (
    select 1 from public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id
    where a.id=v_later and a.student_id=v_student and a.status='prevista' and sh.status='publicado'
      and md5(jsonb_build_object('assignment',to_jsonb(a),'shift',to_jsonb(sh))::text)='e7ad8477b3704924a493d6adbf318970'
  ) then raise exception 'A participação ou os turnos mudaram: nova conferência necessária.' using errcode='40001'; end if;
  if exists(select 1 from public.internship_attendance_points where assignment_id=v_outgoing)
    or exists(select 1 from public.internship_execution_records where assignment_id=v_outgoing)
    or exists(select 1 from public.internship_evaluations where assignment_id=v_outgoing)
    or exists(select 1 from public.internship_cadet_reports where assignment_id=v_outgoing)
    or exists(select 1 from public.internship_diary_entries where assignment_id=v_outgoing)
    or exists(select 1 from public.internship_change_requests where assignment_id=v_outgoing)
    or exists(select 1 from public.internship_cancellation_request_items where assignment_id=v_outgoing)
    or exists(select 1 from public.internship_handovers where v_outgoing in (outgoing_assignment_id,incoming_assignment_id))
  then raise exception 'Há registro ou pedido posterior: confira antes de substituir.' using errcode='40001'; end if;
  if not exists(select 1 from public.students where id=v_student and deleted_at is null and course_status='matriculado') then
    raise exception 'Cadete substituta não está matriculada.'; end if;
  insert into public.internship_specific_rest_exceptions(student_id,outgoing_assignment_id,earlier_shift_id,
    later_assignment_id,earlier_starts_at,earlier_ends_at,later_starts_at,later_ends_at,reason,authorized_by)
  values (v_student,v_outgoing,v_early,v_later,'2026-12-02 18:00-03','2026-12-03 06:00-03',
    '2026-12-03 18:00-03','2026-12-04 06:00-03',v_reason,v_actor);
  v_new:=public.internship_substitute_assignment(v_outgoing,v_student,v_reason);
  if not exists(select 1 from public.internship_assignments where id=v_new and shift_id=v_early
      and student_id=v_student and status='prevista' and assignment_source='substituicao'
      and replaces_assignment_id=v_outgoing)
    or not exists(select 1 from public.internship_assignments where id=v_outgoing and status='substituida')
    or exists(select 1 from public.internship_execution_records where assignment_id=v_outgoing)
    or not exists(select 1 from public.internship_assignments a join public.internship_shifts sh on sh.id=a.shift_id
      where a.id=v_later and md5(jsonb_build_object('assignment',to_jsonb(a),'shift',to_jsonb(sh))::text)='e7ad8477b3704924a493d6adbf318970')
  then raise exception 'A conferência posterior à substituição falhou.'; end if;
  raise notice 'Substituição concluída. Nova participação: %', v_new;
end;
$operation$;
commit;
