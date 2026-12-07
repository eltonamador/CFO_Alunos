-- Confirmed distribution for CFO I. Seed planning choices without creating shifts or reservations.
do $seed$
declare
  program uuid := '345ddc36-01c1-4c86-8410-9bcd2d38ba6f';
  staged integer;
begin
  if not exists (select 1 from public.internship_programs where id=program) then return; end if;
  insert into public.internship_shift_templates(program_id,activity_type_id,code,name,start_weekdays,
    journey_minutes,abm_departure_time,obm_arrival_time,obm_departure_time,abm_return_time,end_day_offset,
    includes_travel)
  select program,a.id,v.code,v.name,v.days,720,null,v.start_time,v.end_time,null,0,false
  from (values
    ('ar','COMP-AR-D12','AR complementar diurna',array[2,3,4,5],time '06:00',time '18:00'),
    ('usb','COMP-USB-D12','USB complementar diurna',array[2,3,4,5],time '06:00',time '18:00'),
    ('ar','COMP-DOM-AR-D12','AR complementar de domingo',array[7],time '07:45',time '19:45')
  ) v(activity,code,name,days,start_time,end_time)
  join public.internship_activity_types a on a.program_id=program and a.code=v.activity and a.active;

  insert into public.internship_prepared_week_slots(program_id,week_start,shift_date,site_id,template_id,student_id,complementary)
  select program,date '2026-12-07',v.day,site.id,t.id,s.id,v.complementary from (values
    (date '2026-12-07','gbm_1','DU-AR-12',3,false),
    (date '2026-12-07','gbm_1','DU-USB-12',23,false),
    (date '2026-12-07','gbm_2','DU-AR-12',26,false),
    (date '2026-12-07','gbm_2','DU-USB-12',14,false),
    (date '2026-12-07','gbm_5','DU-AR-12',15,false),
    (date '2026-12-07','gbm_5','DU-USB-12',8,false),
    (date '2026-12-08','gbm_1','COMP-USB-D12',30,true),
    (date '2026-12-08','gbm_2','COMP-USB-D12',4,true),
    (date '2026-12-08','gbm_5','COMP-USB-D12',6,true),
    (date '2026-12-08','gbm_1','DU-AR-12',11,false),
    (date '2026-12-08','gbm_1','DU-USB-12',25,false),
    (date '2026-12-08','gbm_2','DU-AR-12',17,false),
    (date '2026-12-08','gbm_2','DU-USB-12',20,false),
    (date '2026-12-08','gbm_5','DU-AR-12',5,false),
    (date '2026-12-08','gbm_5','DU-USB-12',31,false),
    (date '2026-12-09','gbm_1','COMP-AR-D12',24,true),
    (date '2026-12-09','gbm_1','COMP-USB-D12',26,true),
    (date '2026-12-09','gbm_2','COMP-USB-D12',2,true),
    (date '2026-12-09','gbm_1','DU-AR-12',8,false),
    (date '2026-12-09','gbm_1','DU-USB-12',22,false),
    (date '2026-12-09','gbm_2','DU-AR-12',4,false),
    (date '2026-12-09','gbm_2','DU-USB-12',12,false),
    (date '2026-12-09','gbm_5','DU-AR-12',1,false),
    (date '2026-12-09','gbm_5','DU-USB-12',21,false),
    (date '2026-12-10','gbm_1','COMP-AR-D12',23,true),
    (date '2026-12-10','gbm_1','COMP-USB-D12',5,true),
    (date '2026-12-10','gbm_2','COMP-AR-D12',11,true),
    (date '2026-12-10','gbm_2','COMP-USB-D12',9,true),
    (date '2026-12-10','gbm_1','DU-AR-12',13,false),
    (date '2026-12-10','gbm_1','DU-USB-12',29,false),
    (date '2026-12-10','gbm_2','DU-AR-12',10,false),
    (date '2026-12-10','gbm_2','DU-USB-12',20,false),
    (date '2026-12-10','gbm_5','DU-AR-12',26,false),
    (date '2026-12-10','gbm_5','DU-USB-12',19,false),
    (date '2026-12-11','gbm_1','COMP-AR-D12',8,true),
    (date '2026-12-11','gbm_2','COMP-AR-D12',15,true),
    (date '2026-12-11','gbm_5','COMP-AR-D12',22,true),
    (date '2026-12-11','gbm_1','DU-AR-12',12,false),
    (date '2026-12-11','gbm_1','DU-USB-12',31,false),
    (date '2026-12-11','gbm_2','DU-AR-12',5,false),
    (date '2026-12-11','gbm_2','DU-USB-12',25,false),
    (date '2026-12-11','gbm_5','DU-AR-12',1,false),
    (date '2026-12-11','gbm_5','DU-USB-12',18,false),
    (date '2026-12-12','gbm_1','SAB-AR-24',30,false),
    (date '2026-12-12','gbm_1','SAB-USB-M12',3,false),
    (date '2026-12-12','gbm_2','SAB-AR-24',23,false),
    (date '2026-12-12','gbm_2','SAB-USB-M12',9,false),
    (date '2026-12-12','gbm_5','SAB-AR-24',16,false),
    (date '2026-12-12','gbm_5','SAB-USB-M12',2,false),
    (date '2026-12-12','gbm_1','SAB-USB-T12',17,false),
    (date '2026-12-12','gbm_2','SAB-USB-T12',15,false),
    (date '2026-12-12','gbm_5','SAB-USB-T12',26,false),
    (date '2026-12-13','gbm_1','COMP-DOM-AR-D12',25,true),
    (date '2026-12-13','gbm_1','DOM-USB-D12',20,false),
    (date '2026-12-13','gbm_2','COMP-DOM-AR-D12',10,true),
    (date '2026-12-13','gbm_2','DOM-USB-D12',11,false),
    (date '2026-12-13','gbm_5','COMP-DOM-AR-D12',13,true),
    (date '2026-12-13','gbm_5','DOM-USB-D12',6,false)
  ) v(day,site_code,template_code,student_number,complementary)
  join public.internship_programs p on p.id=program
  join public.students s on s.class_id=p.class_id and s.student_number=v.student_number and s.deleted_at is null and s.course_status='matriculado'
  join public.internship_sites site on site.program_id=program and site.code=v.site_code and site.active and site.site_type='gbm'
  join public.internship_shift_templates t on t.program_id=program and t.code=v.template_code and t.active
    and extract(isodow from v.day)::integer=any(t.start_weekdays);
  get diagnostics staged=row_count;
  if staged<>58 then raise exception 'A prévia requer 58 postos. Encontrados %.', staged; end if;
end $seed$;
