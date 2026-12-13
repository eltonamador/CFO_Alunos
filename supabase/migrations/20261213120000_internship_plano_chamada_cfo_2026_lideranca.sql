-- Plano de Chamada CFO 2026 (12 a 13/12/2026), lançado como estágio (Liderança).
-- Escala do Cad Ian Lima (escalante CFO 1º ano): 30 cadetes, 12/12 18h a 13/12 06h (12h);
-- Cad Silva Nunes até 13/12 11h (17h), em atividade separada porque o mesmo recurso
-- não aceita dois turnos publicados no mesmo horário.
-- Exceção ao descanso de 24h em relação à Permanência ABM: Ariadne e Caxias (saíram 12/12 06h)
-- e Gabriel e Giovanna (entraram 13/12 06h). Carolina e V. Martins estavam de Permanência ABM
-- 12/12 06h a 13/12 06h e foram empregados no plano de chamada no mesmo período; a permanência
-- não conta horas de estágio, então não há contagem dupla.
-- Silva Nunes: a guarda do sábado (sexta 18h a sábado 19h) não bloqueia este turno, pois a
-- escala oficial o emprega desde o acionamento de 12/12 18h. Aprovado pela Coordenação.

create function public.internship_plano_chamada_2026_turn(p_shift uuid, p_student uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists (
    select 1 from public.internship_shifts sh
    join public.internship_operation_plans p on p.id=sh.operation_plan_id
    join public.internship_cfsd_turns t on t.id=sh.id and t.activity_id=p.id
    join public.internship_activity_types act on act.id=sh.activity_type_id
      and act.code='apoio_ao_cfsd' and act.training_axis='lideranca'
    where sh.id=p_shift
      and sh.starts_at=timestamptz '2026-12-12 18:00-03'
      and p.starts_at=timestamptz '2026-12-12 00:00-03'
      and ((p.title='Plano de Chamada CFO 2026 — prontidão para busca em selva'
          and sh.ends_at=timestamptz '2026-12-13 06:00-03'
          and p_student in ('33333333-3333-3333-3333-333333333314','33333333-3333-3333-3333-333333333306',
            '33333333-3333-3333-3333-333333333307','33333333-3333-3333-3333-333333333313',
            '33333333-3333-3333-3333-333333333329','33333333-3333-3333-3333-333333333304'))
        or (p.title='Plano de Chamada CFO 2026 — prontidão para busca em selva (até 11h)'
          and sh.ends_at=timestamptz '2026-12-13 11:00-03'
          and p_student='33333333-3333-3333-3333-333333333326'))
  );
$$;
revoke all on function public.internship_plano_chamada_2026_turn(uuid,uuid) from public,anon,authenticated;

-- Permite a Permanência ABM perto do plano de chamada; sobreposição só para Carolina e V. Martins.
create function public.internship_plano_chamada_2026_abm_allowed(
  p_student uuid,p_shift uuid,p_other_starts timestamptz,p_other_ends timestamptz
) returns boolean language sql stable security definer set search_path=public as $$
  select public.internship_plano_chamada_2026_turn(p_shift,p_student)
    and (p_student in ('33333333-3333-3333-3333-333333333329','33333333-3333-3333-3333-333333333304')
      or not exists (select 1 from public.internship_shifts sh where sh.id=p_shift
        and sh.starts_at<p_other_ends and sh.ends_at>p_other_starts));
$$;
revoke all on function public.internship_plano_chamada_2026_abm_allowed(uuid,uuid,timestamptz,timestamptz) from public,anon,authenticated;

do $patch$
declare definition text; needle text;
begin
  definition:=pg_get_functiondef('public.internship_check_assignment(uuid,uuid,uuid,text)'::regprocedure);
  needle:=$old$      and not (ps.roster_id is not null and public.internship_formatura_2026_rest_allowed(p_student_id,p_shift_id,ps.starts_at,ps.ends_at))$old$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda de descanso ABM mudou'; end if;
  definition:=replace(definition,needle,needle||E'\n      and not (ps.roster_id is not null and public.internship_plano_chamada_2026_abm_allowed(p_student_id,p_shift_id,ps.starts_at,ps.ends_at))');
  execute definition;

  definition:=pg_get_functiondef('public.permanence_guard_assignment()'::regprocedure);
  needle:=$old$      and not (svc.roster_id is not null and public.internship_formatura_2026_rest_allowed(new.student_id,sh.id,svc.starts_at,svc.ends_at))$old$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda de permanência mudou'; end if;
  definition:=replace(definition,needle,needle||E'\n      and not (svc.roster_id is not null and public.internship_plano_chamada_2026_abm_allowed(new.student_id,sh.id,svc.starts_at,svc.ends_at))');
  execute definition;
  definition:=pg_get_functiondef('public.internship_guard_weekly_window()'::regprocedure);
  needle:=$old$  if found and public.student_weekly_window_conflict($old$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda de janela semanal mudou'; end if;
  definition:=replace(definition,needle,$new$  if found and not public.internship_plano_chamada_2026_turn(new.shift_id,new.student_id)
    and public.student_weekly_window_conflict($new$);
  execute definition;
end;
$patch$;
notify pgrst,'reload schema';
