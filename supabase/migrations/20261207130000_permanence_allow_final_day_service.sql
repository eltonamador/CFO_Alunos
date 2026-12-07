-- Permite serviço de até 24h iniciado no último dia do programa, ainda que termine no dia seguinte.
-- Todos os demais limites do período e validações de permanência permanecem preservados.
do $$
declare
  v_definition text;
  v_old text := 'if first_day<p.starts_on or last_day>p.ends_on then raise exception ''Serviço fora do período do programa.'';end if;';
  v_new text := 'if first_day<p.starts_on or first_day>p.ends_on or (last_day>p.ends_on and not (first_day=p.ends_on and last_day=p.ends_on+1 and p_ends_at-p_starts_at<=interval ''24 hours'')) then raise exception ''Serviço fora do período do programa.'';end if;';
begin
  select pg_get_functiondef('public.permanence_publish(uuid,timestamptz,timestamptz,text,text,uuid[],uuid,text)'::regprocedure)
    into v_definition;
  if position(v_old in v_definition)=0 then
    raise exception 'Validação temporal de permanence_publish mudou; revisar definição antes de aplicar.';
  end if;
  v_definition := replace(v_definition, v_old, v_new);
  if position(v_new in v_definition)=0 then
    raise exception 'A nova validação temporal não foi instalada; cancelar migração.';
  end if;
  execute v_definition;
end $$;
