-- O cartão autorizado continua fornecendo os contatos operacionais. A tabela completa
-- contém e-mail pessoal e observações que não devem ficar acessíveis ao instrutor.
do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='student_contacts'
    and policyname='contacts: instructor read' and cmd='SELECT'
    and qual='("current_role"() = ''instrutor''::text)') then
    raise exception 'Política de contatos mudou; revisão necessária antes da proteção.';
  end if;
end $$;
drop policy "contacts: instructor read" on public.student_contacts;
notify pgrst,'reload schema';
