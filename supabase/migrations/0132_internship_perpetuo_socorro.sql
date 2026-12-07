-- Correção nominal autorizada pela Coordenação em 03/10/2026.
-- Preserva IDs, alocações, horários e PDFs arquivados. Bloco atômico.
do $$
declare
  definition text;
  original_site public.internship_sites;
  updated_site public.internship_sites;
begin
  select pg_get_functiondef('public.internship_initialize_cfo_2026()'::regprocedure)
    into definition;
  if position('(2,''Santa Inês'')' in definition) = 0 then
    raise exception 'Inicializador de praias mudou; revisar correção nominal.';
  end if;

  -- Mesmo procedimento de correção de catálogo publicado da migration 0072.
  -- O lock impede acesso concorrente enquanto a guarda nominal é suspensa.
  lock table public.internship_sites in access exclusive mode;
  alter table public.internship_sites disable trigger internship_site_catalog_guard;
  for original_site in
    select s.* from public.internship_sites s
    join public.internship_programs p on p.id = s.program_id
    join public.classes c on c.id = p.class_id
    join public.courses course on course.id = c.course_id
    where course.code = 'CFO-2026' and c.name = 'CFO 2026.1'
      and p.course_phase = 'CFO I' and s.site_type = 'praia'
      and s.code = 'praia_2' and s.name = 'Santa Inês'
  loop
    update public.internship_sites set name = 'Perpétuo Socorro'
      where id = original_site.id returning * into updated_site;
    insert into public.audit_logs
      (actor_id,actor_role,entity,entity_id,action,before_data,after_data,reason)
    values (auth.uid(),public.current_role(),'internship_sites',original_site.id,
      'update',to_jsonb(original_site),to_jsonb(updated_site),
      'Correção nominal por migração administrativa, autorizada pela Coordenação em 03/10/2026: Santa Inês passa a Perpétuo Socorro. IDs, cadetes, horários, descanso e PDFs emitidos preservados.');
  end loop;
  alter table public.internship_sites enable trigger internship_site_catalog_guard;

  -- Novos cadastros usam a mesma grafia, sem recriar o catálogo existente.
  execute replace(definition,'(2,''Santa Inês'')','(2,''Perpétuo Socorro'')');
end $$;
notify pgrst, 'reload schema';
