-- Formatura e Promoção CBMAP 2026 (09 e 10/12/2026), lançada como Liderança.
-- Escala do Cad Ian Lima (escalante CFO 1º ano), 13h às 21h nos dois dias, 8h por dia.
-- Quem tinha plantão GBM a partir das 18h no mesmo dia recebe só 13h às 18h (5h),
-- para não contar duas vezes o mesmo horário. A Coordenação aprovou em 11/12/2026.
-- A exceção cobre apenas o descanso mínimo de 24h; a sobreposição continua proibida.
-- Os turnos de 5h ficam numa segunda atividade ("até 18h") porque o mesmo recurso
-- não aceita dois turnos publicados no mesmo horário.

create function public.internship_formatura_2026_turn(p_shift uuid, p_student uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists (
    select 1 from public.internship_shifts sh
    join public.internship_operation_plans p on p.id=sh.operation_plan_id
    join public.internship_cfsd_turns t on t.id=sh.id and t.activity_id=p.id
    join public.internship_activity_types act on act.id=sh.activity_type_id
      and act.code='apoio_ao_cfsd' and act.training_axis='lideranca'
    join (values
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333302'::uuid), -- Ian Lima
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333305'::uuid), -- Sabrina
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333306'::uuid), -- Caxias
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333307'::uuid), -- Gabriel
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333310'::uuid), -- Geovan
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333311'::uuid), -- Gleiton
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333313'::uuid), -- Giovanna
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333314'::uuid), -- Ariadne
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333315'::uuid), -- Campos
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333317'::uuid), -- Sales
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333318'::uuid), -- Serra Dias
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333319'::uuid), -- Freire
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333323'::uuid), -- M Nascimento
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333324'::uuid), -- Artur
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333325'::uuid), -- Fredson
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333326'::uuid), -- Silva Nunes
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333329'::uuid), -- Carolina
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','33333333-3333-3333-3333-333333333330'::uuid), -- Juliana
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 21:00-03','711a0481-3a38-42e4-8aed-bec0cb22ef49'::uuid), -- Hamilton
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 18:00-03','33333333-3333-3333-3333-333333333312'::uuid), -- Fernandes
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 18:00-03','33333333-3333-3333-3333-333333333321'::uuid), -- Joao
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 18:00-03','33333333-3333-3333-3333-333333333308'::uuid), -- Pablo
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 18:00-03','33333333-3333-3333-3333-333333333301'::uuid), -- Rivaldo
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 18:00-03','33333333-3333-3333-3333-333333333322'::uuid), -- Samilo
    (timestamptz '2026-12-09 13:00-03',timestamptz '2026-12-09 18:00-03','33333333-3333-3333-3333-333333333304'::uuid), -- V Martins
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333301'::uuid), -- Rivaldo
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333302'::uuid), -- Ian Lima
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333303'::uuid), -- P Amaral
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333304'::uuid), -- V Martins
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333305'::uuid), -- Sabrina
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333306'::uuid), -- Caxias
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333307'::uuid), -- Gabriel
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333308'::uuid), -- Pablo
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333309'::uuid), -- Cristine
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333311'::uuid), -- Gleiton
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333312'::uuid), -- Fernandes
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333314'::uuid), -- Ariadne
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333315'::uuid), -- Campos
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333316'::uuid), -- Dias Junior
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333317'::uuid), -- Sales
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333318'::uuid), -- Serra Dias
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333321'::uuid), -- Joao
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333322'::uuid), -- Samilo
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333323'::uuid), -- M Nascimento
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333325'::uuid), -- Fredson
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','33333333-3333-3333-3333-333333333330'::uuid), -- Juliana
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 21:00-03','711a0481-3a38-42e4-8aed-bec0cb22ef49'::uuid), -- Hamilton
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 18:00-03','33333333-3333-3333-3333-333333333329'::uuid), -- Carolina
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 18:00-03','33333333-3333-3333-3333-333333333319'::uuid), -- Freire
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 18:00-03','33333333-3333-3333-3333-333333333310'::uuid), -- Geovan
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 18:00-03','33333333-3333-3333-3333-333333333313'::uuid), -- Giovanna
    (timestamptz '2026-12-10 13:00-03',timestamptz '2026-12-10 18:00-03','33333333-3333-3333-3333-333333333326'::uuid) -- Silva Nunes
    ) roster(starts_at,ends_at,student_id)
      on roster.starts_at=sh.starts_at and roster.ends_at=sh.ends_at and roster.student_id=p_student
    where sh.id=p_shift
      and p.title in ('Formatura e Promoção CBMAP 2026 — treinamento e cerimônia',
        'Formatura e Promoção CBMAP 2026 — treinamento e cerimônia (até 18h)')
      and p.starts_at=timestamptz '2026-12-09 00:00-03'
      and p.ends_at=timestamptz '2026-12-11 00:00-03'
  );
$$;
revoke all on function public.internship_formatura_2026_turn(uuid,uuid) from public,anon,authenticated;

-- Libera o descanso de 24h entre um turno da formatura e outro compromisso do mesmo
-- cadete, desde que os horários não se sobreponham.
create function public.internship_formatura_2026_rest_allowed(
  p_student uuid,p_shift uuid,p_other_starts timestamptz,p_other_ends timestamptz,p_other_shift uuid default null
) returns boolean language sql stable security definer set search_path=public as $$
  select (public.internship_formatura_2026_turn(p_shift,p_student)
      or (p_other_shift is not null and public.internship_formatura_2026_turn(p_other_shift,p_student)))
    and not exists (select 1 from public.internship_shifts sh where sh.id=p_shift
      and sh.starts_at<p_other_ends and sh.ends_at>p_other_starts);
$$;
revoke all on function public.internship_formatura_2026_rest_allowed(uuid,uuid,timestamptz,timestamptz,uuid) from public,anon,authenticated;

do $patch$
declare definition text; needle text;
begin
  definition:=pg_get_functiondef('public.internship_check_assignment(uuid,uuid,uuid,text)'::regprocedure);
  needle:=$old$      and not public.internship_cfsd_t4_selva_prior_rest(p_student_id,p_shift_id,a.id,'estagio')$old$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda de descanso de estágio mudou'; end if;
  definition:=replace(definition,needle,needle||E'\n      and not public.internship_formatura_2026_rest_allowed(p_student_id,p_shift_id,sh.starts_at,sh.ends_at,sh.id)');
  needle:=$old$      and not public.internship_cfsd_t4_selva_prior_rest(p_student_id,p_shift_id,d.id,'abm')$old$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda de descanso ABM mudou'; end if;
  definition:=replace(definition,needle,needle||E'\n      and not (ps.roster_id is not null and public.internship_formatura_2026_rest_allowed(p_student_id,p_shift_id,ps.starts_at,ps.ends_at))');
  execute definition;

  definition:=pg_get_functiondef('public.permanence_guard_assignment()'::regprocedure);
  needle:=$old$    where a.student_id = new.student_id and a.status = 'prevista'
      and sh.status = 'publicado'$old$;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 then raise exception 'Guarda de permanência mudou'; end if;
  definition:=replace(definition,needle,needle||E'\n      and not (svc.roster_id is not null and public.internship_formatura_2026_rest_allowed(new.student_id,sh.id,svc.starts_at,svc.ends_at))');
  execute definition;
end;
$patch$;
notify pgrst,'reload schema';
