-- Autorização expressa da Coordenação em 03/12/2026. Lote atômico;
-- qualquer divergência reverte as 12 homologações e o cadastro da atividade.
begin;
select set_config('request.jwt.claim.sub','3c374559-2460-4afc-bfb9-95191fd5c1d5',true);
set local role authenticated;
do $batch$
declare
 program constant uuid:='345ddc36-01c1-4c86-8410-9bcd2d38ba6f';
 campos constant uuid:='617ccc70-827b-4647-b46f-8ea313c7425b';
 people constant uuid[]:=array[
  '33333333-3333-3333-3333-333333333301','33333333-3333-3333-3333-333333333302',
  '33333333-3333-3333-3333-333333333307','33333333-3333-3333-3333-333333333309',
  '33333333-3333-3333-3333-333333333311','33333333-3333-3333-3333-333333333313',
  '33333333-3333-3333-3333-333333333314','33333333-3333-3333-3333-333333333315',
  '33333333-3333-3333-3333-333333333317','33333333-3333-3333-3333-333333333318',
  '33333333-3333-3333-3333-333333333322','33333333-3333-3333-3333-333333333324']::uuid[];
 direct_people constant uuid[]:=array[
  '33333333-3333-3333-3333-333333333301','33333333-3333-3333-3333-333333333302',
  '33333333-3333-3333-3333-333333333307','33333333-3333-3333-3333-333333333309',
  '33333333-3333-3333-3333-333333333311','33333333-3333-3333-3333-333333333313',
  '33333333-3333-3333-3333-333333333314','33333333-3333-3333-3333-333333333317',
  '33333333-3333-3333-3333-333333333318','33333333-3333-3333-3333-333333333322',
  '33333333-3333-3333-3333-333333333324']::uuid[];
 activity uuid; shift uuid; link uuid; source jsonb; item record; tbl text;
 snapshot jsonb:='{}'; hashes jsonb; current_hashes jsonb; loads jsonb;
 before_minutes bigint; after_minutes bigint;
 tables constant text[]:=array['duty_assignments','duty_permanence_services','duty_rosters',
 'internship_activity_types','internship_assignments','internship_attendance_points','internship_cadet_reports',
 'internship_cfsd_abm_executions','internship_cfsd_abm_links','internship_cfsd_activities',
 'internship_cfsd_t5_authorizations','internship_cfsd_t5_historical_attestations','internship_cfsd_turns',
 'internship_evaluations','internship_execution_records','internship_official_workload','internship_operation_plans',
 'internship_programs','internship_resources','internship_score_conversions','internship_score_reviews',
 'internship_shift_templates','internship_shifts','internship_sites','schedule_assignments','schedule_documents'];
 reference constant text:='Escala_apoio_selva_CFSD_T4_29-30_nov_2026.pdf; atesto da Coordenação em 03/12/2026; Cap Trajano.';
 reason constant text:='Coordenação confirmou o cumprimento integral dos 12 cadetes e autorizou 12h de Liderança cada. Campos integrou o mesmo serviço ABM. Preservar compromissos anteriores; intervalos históricos inferiores a 24h registrados exclusivamente para este evento.';
begin
 if not public.internship_cfsd_can_manage() then raise exception 'Coordenação ativa exigida'; end if;
 if exists(select 1 from public.internship_cfsd_t5_authorizations where program_id=program and policy='cfsd_t4_selva_2026_11_12h')
   then raise exception 'Evento já cadastrado: conferir, não repetir.'; end if;
 if (select count(*) from public.students where id=any(people) and deleted_at is null and course_status='matriculado'
     and class_id=(select class_id from public.internship_programs where id=program))<>12
   then raise exception 'Confira os 12 cadetes ativos da turma.'; end if;
 if exists(select 1 from public.internship_cfsd_abm_links where duty_assignment_id=campos)
   then raise exception 'Serviço ABM de Campos já possui vínculo; conferir duplicidade.'; end if;
 foreach tbl in array tables loop
  execute format($q$select coalesce(jsonb_agg(md5(to_jsonb(t)::text) order by md5(to_jsonb(t)::text)),'[]'::jsonb) from public.%I t$q$,tbl) into hashes;
  snapshot:=snapshot||jsonb_build_object(tbl,hashes);
 end loop;
 select coalesce(sum(approved_minutes),0) into before_minutes from public.internship_official_workload where program_id=program;
 select jsonb_object_agg(student_id::text,minutes) into loads from
   (select student_id,sum(approved_minutes) minutes from public.internship_official_workload where program_id=program group by student_id) x;
 activity:=public.internship_cfsd_t4_selva_create_activity(program,'fe718255-4001-4deb-89a9-6a3356933bb1',
   'Apoio às atividades de selva — CFSD T4, 29–30/11/2026','Academia Bombeiro Militar — ABM',
   '2026-11-29','2026-11-30',reference,'Cap Trajano');
 shift:=public.internship_cfsd_create_turn(activity,'4b0b6fc0-0d8a-4e25-9444-301863d2b489',
   '2026-11-29 18:00-03','2026-11-30 06:00-03',
   'Apoio às atividades de selva do CFSD T4, cumprimento confirmado pela Coordenação.',direct_people,'[]');
 perform public.internship_cfsd_set_turn_status(shift,'rascunho','publicado',reason);
 for item in select id from public.internship_assignments where shift_id=shift order by student_id loop
  perform public.internship_cfsd_homologate(item.id,null,'integral','2026-11-29 18:00-03',
    '2026-11-30 06:00-03',720,'Cap Trajano',reference,reason);
 end loop;
 select x->'snapshot' into source from jsonb_array_elements(public.internship_cfsd_abm_context(program)->'sources') x
  where x->>'id'=campos::text;
 if source is null or source->>'studentId'<>'33333333-3333-3333-3333-333333333315'
   then raise exception 'Fonte ABM de Campos indisponível ou divergente.'; end if;
 link:=public.internship_cfsd_abm_link(activity,'2d2e1d27-275a-4999-bbc7-9ab4f81dcc92',campos,
   'Apoio ao Dia ao 1º Ano',source,'Coordenação confirmou apoio à selva no mesmo serviço ABM de Campos; ocupação na fonte original.',true);
 perform public.internship_cfsd_abm_decide(link,'rascunho','confirmado',reason);
 perform public.internship_cfsd_abm_homologate(link,null,'integral','2026-11-29 18:00-03',
   '2026-11-30 06:00-03',720,'Cap Trajano',reference,reason);
 select coalesce(sum(approved_minutes),0) into after_minutes from public.internship_official_workload where program_id=program;
 if after_minutes-before_minutes<>8640 then raise exception 'O acréscimo deve ser exatamente 144h.'; end if;
 for item in select s.id,coalesce(sum(w.approved_minutes),0) minutes from public.students s
   left join public.internship_official_workload w on w.student_id=s.id and w.program_id=program
   where s.class_id=(select class_id from public.internship_programs where id=program)
     and s.deleted_at is null and s.course_status='matriculado' group by s.id loop
  if item.minutes-coalesce((loads->>item.id::text)::bigint,0)<>(case when item.id=any(people) then 720 else 0 end)
   then raise exception 'Saldo inesperado para %',item.id; end if;
 end loop;
 foreach tbl in array tables loop
  execute format($q$select coalesce(jsonb_agg(md5(to_jsonb(t)::text)),'[]'::jsonb) from public.%I t$q$,tbl) into current_hashes;
  if exists(select value from jsonb_array_elements_text(snapshot->tbl) except select value from jsonb_array_elements_text(current_hashes))
   then raise exception 'Registro anterior alterado em %',tbl; end if;
 end loop;
 if exists(select assignment_id from public.internship_official_workload where program_id=program group by assignment_id having count(*)>1)
   then raise exception 'Duplicidade no livro oficial.'; end if;
 raise notice 'Atividade %, turno %, vínculo %, acréscimo 144h',activity,shift,link;
end;
$batch$;
commit;
