-- Permite somente AR 24h e USB noturna iniciados no último dia do programa.
-- Ambos podem terminar no dia seguinte; o limite de 24h e as demais guardas permanecem.
do $$
declare
  v_definition text;
  v_old text := $old$if (new.starts_at at time zone v_program.timezone)::date < v_program.starts_on
    or ((new.ends_at - interval '1 second') at time zone v_program.timezone)::date > v_program.ends_on then$old$;
  v_new text := $new$if (new.starts_at at time zone v_program.timezone)::date < v_program.starts_on
    or (
      ((new.ends_at - interval '1 second') at time zone v_program.timezone)::date > v_program.ends_on
      and not (
        (new.starts_at at time zone v_program.timezone)::date = v_program.ends_on
        and ((new.ends_at - interval '1 microsecond') at time zone v_program.timezone)::date = v_program.ends_on + 1
        and new.ends_at - new.starts_at <= interval '24 hours'
        and v_template.code in ('DOM-AR-24', 'DOM-USB-N12')
      )
    ) then$new$;
begin
  select pg_get_functiondef('public.internship_guard_shift()'::regprocedure)
    into v_definition;
  if position(v_old in v_definition) = 0 then
    raise exception 'Validação temporal de internship_guard_shift mudou; revisar antes de aplicar.';
  end if;
  v_definition := replace(v_definition, v_old, v_new);
  if position(v_new in v_definition) = 0 then
    raise exception 'Não foi possível instalar a exceção do último dia; cancelar migração.';
  end if;
  execute v_definition;
end $$;
