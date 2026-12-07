-- Um cadete somente aciona a expiração dos próprios registros. A Coordenação ativa
-- e o serviço agendado mantêm a varredura geral. Não muda prazo nem critérios.
do $$
declare source text; marker constant text:='and deadline_at <= now()';
begin
  source:=pg_get_functiondef('public.expire_follow_up_deadlines()'::regprocedure);
  if (length(source)-length(replace(source,marker,'')))/length(marker)<>1 then
    raise exception 'Rotina de prazos mudou; revisão necessária antes da proteção.';
  end if;
  source:=replace(source,marker,marker||$filter$
       and (auth.role()='service_role' or exists (
         select 1 from public.profiles p where p.id=auth.uid() and p.active
           and (p.role='coordenacao' or
             (p.role='aluno' and p.student_id=follow_up_records.student_id))
       ))$filter$);
  execute source;
end $$;
revoke execute on function public.expire_follow_up_deadlines() from public,anon;
grant execute on function public.expire_follow_up_deadlines() to authenticated,service_role;
notify pgrst,'reload schema';
