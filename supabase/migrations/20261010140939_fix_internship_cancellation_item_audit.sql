-- Itens de cancelamento usam chave composta e não possuem coluna `id`.
-- Registra cada item pelo assignment_id sem depender do gatilho genérico.
drop trigger if exists internship_cancellation_items_audit
  on public.internship_cancellation_request_items;

create function public.internship_audit_cancellation_item() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs(
    actor_id, actor_role, entity, entity_id, action,
    before_data, after_data, reason
  ) values (
    auth.uid(), public.current_role(), tg_table_name, new.assignment_id, 'insert',
    null, to_jsonb(new), null
  );
  return new;
end;
$$;
revoke all on function public.internship_audit_cancellation_item()
  from public, anon, authenticated;

create trigger internship_cancellation_items_audit
after insert on public.internship_cancellation_request_items
for each row execute function public.internship_audit_cancellation_item();
