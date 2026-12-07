-- O instrutor recebe dados operacionais pela visão protegida, não os dados civis da tabela.
do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='students'
    and policyname='students: instructor read (via view preferida)' and cmd='SELECT'
    and qual='("current_role"() = ''instrutor''::text)') then
    raise exception 'Política de instrutor mudou; revisar antes de restringir acesso.';
  end if;
end $$;
drop policy "students: instructor read (via view preferida)" on public.students;
notify pgrst,'reload schema';
