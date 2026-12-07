-- As visões devem manter as projeções existentes, com acesso definido por perfil ativo.
-- security_barrier impede que filtros externos sejam executados antes da verificação.
do $$
declare definition text;
begin
  definition:=rtrim(pg_get_viewdef('public.v_student_card_instructor'::regclass,true),';');
  execute format($view$
    create or replace view public.v_student_card_instructor with (security_barrier=true) as
    select original.* from (%s) original
    where exists (select 1 from public.profiles p where p.id=auth.uid() and p.active
      and p.role in ('coordenacao','secretaria','instrutor'))
  $view$,definition);
  definition:=rtrim(pg_get_viewdef('public.v_health_indicator_secretaria'::regclass,true),';');
  execute format($view$
    create or replace view public.v_health_indicator_secretaria with (security_barrier=true) as
    select original.* from (%s) original
    where exists (select 1 from public.profiles p where p.id=auth.uid() and p.active
      and p.role in ('coordenacao','secretaria'))
  $view$,definition);
  definition:=rtrim(pg_get_viewdef('public.v_student_class_basic'::regclass,true),';');
  execute format($view$
    create or replace view public.v_student_class_basic with (security_barrier=true) as
    select original.* from (%s) original
    where exists (select 1 from public.profiles p left join public.students own_student on own_student.id=p.student_id
      where p.id=auth.uid() and p.active and (
        p.role in ('coordenacao','secretaria','instrutor') or
        (p.role='aluno' and own_student.class_id=original.class_id)))
  $view$,definition);
end $$;
revoke all on public.v_student_card_instructor, public.v_health_indicator_secretaria,
  public.v_student_class_basic from public, anon, authenticated;
grant select on public.v_student_card_instructor, public.v_health_indicator_secretaria,
  public.v_student_class_basic to authenticated;
notify pgrst,'reload schema';
