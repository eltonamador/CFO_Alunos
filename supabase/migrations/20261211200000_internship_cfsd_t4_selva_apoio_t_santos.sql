-- Selva T4 (29–30/11/2026): a Coordenação decidiu, em 11/12/2026, reconhecer como apoio
-- à selva também o serviço ABM "Apoio 1" do Cad T. Santos de 30/11 06h a 01/12 06h,
-- no mesmo enquadramento do serviço de Campos (crédito de 12h).
do $patch$
declare def text; needle text;
begin
  def:=pg_get_functiondef('public.internship_cfsd_abm_snapshot(uuid)'::regprocedure);
  needle:=$old$or (d.duty_date=date '2026-11-29' and d.id='617ccc70-827b-4647-b46f-8ea313c7425b'::uuid and d.student_id='33333333-3333-3333-3333-333333333315'::uuid)$old$;
  if (length(def)-length(replace(def,needle,'')))/length(needle)<>1 then raise exception 'Fonte ABM mudou'; end if;
  execute replace(def,needle,needle||$new$ or (d.duty_date=date '2026-11-30' and d.id='1b909847-4ddd-452b-906d-81694b13d9e0'::uuid and d.student_id='33333333-3333-3333-3333-333333333320'::uuid)$new$);

  def:=pg_get_functiondef('public.internship_cfsd_abm_guard_link()'::regprocedure);
  needle:=$old$    if snapshot->>'date' is distinct from '2026-11-29'
      or new.duty_assignment_id<>'617ccc70-827b-4647-b46f-8ea313c7425b'::uuid
      or new.student_id<>'33333333-3333-3333-3333-333333333315'::uuid then$old$;
  if (length(def)-length(replace(def,needle,'')))/length(needle)<>1 then raise exception 'Guarda do vínculo ABM mudou'; end if;
  execute replace(def,needle,$new$    if not ((snapshot->>'date'='2026-11-29'
        and new.duty_assignment_id='617ccc70-827b-4647-b46f-8ea313c7425b'::uuid
        and new.student_id='33333333-3333-3333-3333-333333333315'::uuid)
      or (snapshot->>'date'='2026-11-30'
        and new.duty_assignment_id='1b909847-4ddd-452b-906d-81694b13d9e0'::uuid
        and new.student_id='33333333-3333-3333-3333-333333333320'::uuid)) then$new$);
end $patch$;
