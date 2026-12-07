-- Lote autorizado no chat de 20/11/2026: seis participações, 72h, Cap Trajano.
-- Falha em qualquer conferência reverte integralmente o lote.
begin;
select set_config('request.jwt.claim.sub','3c374559-2460-4afc-bfb9-95191fd5c1d5',true);
set local role authenticated;
do $batch$
declare program uuid:='345ddc36-01c1-4c86-8410-9bcd2d38ba6f'; activity uuid; shift uuid; link uuid;
 item record; src jsonb; snapshot jsonb:='{}'; hashes jsonb; current_hashes jsonb; tbl text;
 before_minutes bigint; after_minutes bigint; loads jsonb; r uuid;
 names text[]:=ARRAY['duty_assignments','duty_permanence_services','duty_rosters','internship_activity_types','internship_assignments','internship_attendance_points','internship_cadet_reports','internship_cfsd_abm_executions','internship_cfsd_abm_links','internship_cfsd_activities','internship_cfsd_t5_authorizations','internship_cfsd_t5_historical_attestations','internship_cfsd_turns','internship_evaluations','internship_execution_records','internship_official_workload','internship_operation_plans','internship_programs','internship_resources','internship_score_conversions','internship_score_reviews','internship_shift_templates','internship_shifts','internship_sites','schedule_assignments','schedule_documents'];
 reference text:='Atesto da Coordenação no chat de 20/11/2026; Escala apoio batismo de fogo T4.pdf, 14/11; Cap Trajano; 12h por participação.';
 reason text:='Cumprimento dos seis cadetes confirmado expressamente pela Coordenação neste chat em 20/11/2026: 12h de Liderança cada. Início 14/11 às 16h e término 12h depois, 15/11 às 04h. Preservar escalas, pontos e créditos anteriores.';
begin
 if not public.internship_cfsd_can_manage() then raise exception 'Coordenação ativa exigida'; end if;
 if exists(select 1 from public.internship_cfsd_activities where request_id='fcf9b60b-60c8-5d3f-ba2f-9bc1be9ba67a') then raise exception 'Lote T4 já cadastrado. Conferir versões, não repetir.'; end if;
 foreach tbl in array names loop
  execute format($q$select coalesce(jsonb_agg(md5(to_jsonb(t)::text) order by md5(to_jsonb(t)::text)),'[]'::jsonb) from public.%I t$q$,tbl) into hashes;
  snapshot:=snapshot||jsonb_build_object(tbl,hashes);
 end loop;
 select sum(approved_minutes) into before_minutes from public.internship_official_workload where program_id=program;
 select jsonb_object_agg(student_id::text,minutes) into loads from(select student_id,sum(approved_minutes) minutes from public.internship_official_workload where program_id=program group by student_id) x;
 activity:=public.internship_cfsd_t4_create_activity(program,'fcf9b60b-60c8-5d3f-ba2f-9bc1be9ba67a','Batismo de Fogo — Apoio ao CFSD T4 (2026.2), 14–15/11/2026','Academia Bombeiro Militar — ABM','2026-11-14','2026-11-15',reference,'Cap Trajano');
 shift:=public.internship_cfsd_create_turn(activity,'022b2d2a-2274-5a2f-baed-5444640fc162','2026-11-14 16:00-03','2026-11-15 04:00-03','Oficinas: Dias Junior — SALT; Fredson — STER; Gabriel — SAQ; João — CIU.',array['33333333-3333-3333-3333-333333333307','33333333-3333-3333-3333-333333333316','33333333-3333-3333-3333-333333333321','33333333-3333-3333-3333-333333333325']::uuid[],'[]');
 perform public.internship_cfsd_set_turn_status(shift,'rascunho','publicado',reason);
 for item in select id from public.internship_assignments where shift_id=shift order by student_id loop
  perform public.internship_cfsd_homologate(item.id,null,'integral','2026-11-14 16:00-03','2026-11-15 04:00-03',720,'Cap Trajano',reference,reason);
 end loop;
 for item in select * from(values ('02f5c6f2-edb5-4ce5-b88b-11b98d4e17b1'::uuid,'Cadete de Dia ao 1º Ano','d0f21481-3610-513b-ac6f-bade3d412a88'::uuid),('0d9f6d61-0d4d-43fa-b952-742f2335685b'::uuid,'Apoio ao Dia ao 1º Ano','83e14b63-b383-5618-b362-7ee724591f41'::uuid)) v(duty_id,source_function,request_id) loop
  select x->'snapshot' into src from jsonb_array_elements(public.internship_cfsd_abm_context(program)->'sources') x where x->>'id'=item.duty_id::text;
  if src is null then raise exception 'Fonte ABM indisponível'; end if;
  link:=public.internship_cfsd_abm_link(activity,item.request_id,item.duty_id,item.source_function,src,'Mesmo apoio T4: apoio logístico de Sabrina/Caxias atestado pela Coordenação; ocupação exclusivamente no ABM original.',true);
  perform public.internship_cfsd_abm_decide(link,'rascunho','confirmado',reason);
  perform public.internship_cfsd_abm_homologate(link,null,'integral','2026-11-14 16:00-03','2026-11-15 04:00-03',720,'Cap Trajano',reference,reason);
 end loop;
 select sum(approved_minutes) into after_minutes from public.internship_official_workload where program_id=program;
 if after_minutes-before_minutes<>4320 then raise exception 'Acréscimo deve ser exatamente 72h'; end if;
 for item in select s.id,coalesce(sum(w.approved_minutes),0) minutes from public.students s left join public.internship_official_workload w on w.student_id=s.id and w.program_id=program where s.class_id=(select class_id from public.internship_programs where id=program) and s.deleted_at is null and s.course_status='matriculado' group by s.id loop
  if item.minutes-coalesce((loads->>item.id::text)::bigint,0)<>(case when item.id=any(array['33333333-3333-3333-3333-333333333305','33333333-3333-3333-3333-333333333306','33333333-3333-3333-3333-333333333307','33333333-3333-3333-3333-333333333316','33333333-3333-3333-3333-333333333321','33333333-3333-3333-3333-333333333325']::uuid[]) then 720 else 0 end) then raise exception 'Saldo inesperado para %',item.id; end if;
 end loop;
 foreach tbl in array names loop
  execute format($q$select coalesce(jsonb_agg(md5(to_jsonb(t)::text)),'[]'::jsonb) from public.%I t$q$,tbl) into current_hashes;
  if exists(select value from jsonb_array_elements_text(snapshot->tbl) except select value from jsonb_array_elements_text(current_hashes)) then raise exception 'Registro anterior alterado em %',tbl; end if;
 end loop;
 if exists(select assignment_id from public.internship_official_workload where program_id=program group by assignment_id having count(*)>1) then raise exception 'Duplicidade no livro oficial'; end if;
 raise notice 'Atividade %, turno %, 72h e 26 fontes anteriores preservadas',activity,shift;
end;
$batch$;
select id activity_id from public.internship_cfsd_activities where request_id='fcf9b60b-60c8-5d3f-ba2f-9bc1be9ba67a';
commit;
