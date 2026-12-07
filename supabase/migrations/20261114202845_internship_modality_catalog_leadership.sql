-- Catálogo e vertente Liderança. Não cria turnos, participações ou créditos.
alter table public.internship_activity_types
  drop constraint internship_activity_types_training_axis_check,
  add constraint internship_activity_types_training_axis_check
    check (training_axis in ('aph', 'salvamento', 'integrado', 'lideranca')),
  add column description text not null default ''
    check (length(description) <= 2000);

-- A delegação operacional do estágio não inclui decisões sobre o catálogo curricular.
drop policy internship_activities_coord_write on public.internship_activity_types;
create policy internship_activities_coord_write on public.internship_activity_types
  for all to authenticated
  using (exists (select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active and p.role = 'coordenacao'))
  with check (exists (select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active and p.role = 'coordenacao'));

create function public.internship_guard_activity_catalog() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Desative a modalidade para preservar seu histórico.' using errcode = '23514';
  end if;
  if exists (select 1 from public.internship_programs p
    where p.id = new.program_id and p.status = 'encerrado') then
    raise exception 'O catálogo de um programa encerrado é somente para consulta.' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and
    (new.program_id <> old.program_id or new.code <> old.code) then
    raise exception 'O programa e a identificação da modalidade não podem ser alterados.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.internship_guard_activity_catalog() from public, anon, authenticated;
create trigger internship_activity_definition_guard
  before insert or update or delete on public.internship_activity_types
  for each row execute function public.internship_guard_activity_catalog();

-- O guard existente continua impedindo a reescrita de modalidades usadas em escalas.
create trigger internship_activity_audit
  after insert or update or delete on public.internship_activity_types
  for each row execute function public.internship_audit_change();

create function public.internship_save_activity_type(
  p_id uuid, p_program_id uuid, p_code text, p_name text, p_description text,
  p_training_axis text, p_default_minutes integer,
  p_requires_operation_plan boolean, p_active boolean, p_expected jsonb default null
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_activity public.internship_activity_types;
  v_id uuid;
begin
  if auth.uid() is null or not exists (select 1 from public.profiles p
    where p.id = auth.uid() and p.active and p.role = 'coordenacao') then
    raise exception 'Somente a Coordenação pode cadastrar ou alterar modalidades.' using errcode = '42501';
  end if;
  -- Serializa nomes no mesmo programa, inclusive duas criações simultâneas.
  perform 1 from public.internship_programs
    where id = p_program_id and status in ('rascunho', 'publicado') for update;
  if not found then
    raise exception 'Programa indisponível ou encerrado.' using errcode = '23514';
  end if;
  if p_code is null or p_code !~ '^[a-z0-9_]{1,60}$'
    or p_name is null or length(btrim(p_name)) not between 2 and 120
    or p_description is null or length(btrim(p_description)) > 2000
    or p_training_axis is null or p_training_axis not in ('aph','salvamento','integrado','lideranca')
    or p_default_minutes is null or p_default_minutes not between 1 and 4320
    or p_requires_operation_plan is null or p_active is null then
    raise exception 'Confira nome, vertente e duração sugerida da modalidade.' using errcode = '23514';
  end if;
  if exists (select 1 from public.internship_activity_types a
    where a.program_id = p_program_id and (p_id is null or a.id <> p_id)
      and lower(btrim(a.name)) = lower(btrim(p_name))) then
    raise exception 'Já existe uma modalidade com esse nome neste programa.' using errcode = '23505';
  end if;
  if p_id is null then
    if p_expected is not null then
      raise exception 'Confira a definição da nova modalidade.' using errcode = '23514';
    end if;
    insert into public.internship_activity_types
      (program_id, code, name, description, training_axis, default_minutes, requires_operation_plan, active)
    values
      (p_program_id, p_code, btrim(p_name), btrim(p_description), p_training_axis,
       p_default_minutes, p_requires_operation_plan, p_active)
    returning id into v_id;
  else
    select * into v_activity from public.internship_activity_types
      where id = p_id and program_id = p_program_id for update;
    if not found then
      raise exception 'Modalidade indisponível neste programa.' using errcode = '23514';
    end if;
    if p_expected is null or p_expected is distinct from to_jsonb(v_activity) then
      raise exception 'A modalidade mudou. Atualize a página antes de salvar.' using errcode = '40001';
    end if;
    if p_code <> v_activity.code then
      raise exception 'A identificação da modalidade não pode ser alterada.' using errcode = '23514';
    end if;
    update public.internship_activity_types set
      name = btrim(p_name), description = btrim(p_description), training_axis = p_training_axis,
      default_minutes = p_default_minutes, requires_operation_plan = p_requires_operation_plan,
      active = p_active
    where id = p_id;
    v_id := p_id;
  end if;
  return v_id;
end;
$$;
revoke all on function public.internship_save_activity_type
  (uuid,uuid,text,text,text,text,integer,boolean,boolean,jsonb) from public, anon;
grant execute on function public.internship_save_activity_type
  (uuid,uuid,text,text,text,text,integer,boolean,boolean,jsonb) to authenticated;

-- Apenas o programa inicial recebe a modalidade autorizada; outros programas usam o cadastro.
insert into public.internship_activity_types
  (program_id,code,name,description,training_axis,default_minutes,requires_operation_plan)
select p.id, 'apoio_ao_cfsd', 'Apoio ao CFSD',
  'Acompanhamento dos alunos da turma T5, correspondente ao CFSD 2026.3. '
    || 'O crédito de estágio na vertente Liderança abrange exclusivamente o apoio ao CFSD. '
    || 'Dia ao 1º Ano e Apoio ao Dia ao 1º Ano não estão contemplados por esta autorização.',
  'lideranca', 720, true
from public.internship_programs p
join public.classes c on c.id = p.class_id
join public.courses course on course.id = c.course_id
where course.code = 'CFO-2026' and c.name = 'CFO 2026.1' and p.course_phase = 'CFO I'
  and p.status in ('rascunho','publicado')
on conflict (program_id, code) do nothing;

notify pgrst, 'reload schema';
