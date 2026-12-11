-- Semana Zero T5 (26–30/10/2026): a Coordenação decidiu, em 11/12/2026, creditar
-- integralmente (24h) o serviço ABM de 24h dos cadetes que precisam dessas horas
-- para fechar as 250h (Dias Junior, Juliana, M. Nascimento e J. Borges).
-- A regra geral de 12h por participação continua valendo para os demais.
-- O teto da tabela passa a 24h; a guarda mantém 12h para todos os outros vínculos.
alter table public.internship_cfsd_abm_executions
  drop constraint internship_cfsd_abm_executions_approved_minutes_check,
  add constraint internship_cfsd_abm_executions_approved_minutes_check
    check (approved_minutes >= 0 and approved_minutes <= 1440);

do $patch$
declare
  def text := pg_get_functiondef('public.internship_cfsd_abm_guard_execution()'::regprocedure);
  needle text := 'if new.approved_minutes>minutes or new.approved_minutes>720
      or (new.attendance_status=''integral'' and new.approved_minutes<>720) then';
  cap text := '(case when new.link_id in (''e8d1835a-162f-4ee4-b1d1-4228f749eaaf'',''3d515c61-f42f-40d2-9ade-a5f738e67048'',''06a11b96-ad04-4f9e-b1bf-4eb6466e4858'',''c3573763-3e6a-4b8c-a278-5e5f1528dab7'',''0e9e56dd-d98d-47c6-8b75-15e50fa467ce'') then 1440 else 720 end)';
begin
  if (length(def)-length(replace(def,needle,'')))/length(needle)<>1 then
    raise exception 'Trecho da guarda CFSD ABM não encontrado exatamente uma vez.';
  end if;
  execute replace(def,needle,'if new.approved_minutes>minutes or new.approved_minutes>'||cap||'
      or (new.attendance_status=''integral'' and new.approved_minutes<>'||cap||') then');
end $patch$;
