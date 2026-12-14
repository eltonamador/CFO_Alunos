-- Prorrogação do Estágio Supervisionado CFO 2026.1 até 31/12/2026, por determinação
-- da Coordenação em 14/12/2026. O término em 13/12 impedia o escalante delegado (Ian)
-- de publicar Dia ao 1º Ano, GBM e praia a partir de 14/12. A delegação já estava ativa.
-- A guarda só permite encerrar programa publicado; ela fica desligada apenas nesta
-- transação e somente para esta data. A auditoria continua ativa.
alter table public.internship_programs disable trigger internship_program_guard;

do $$
declare v_count integer;
begin
  update public.internship_programs
     set ends_on = date '2026-12-31'
   where id = '345ddc36-01c1-4c86-8410-9bcd2d38ba6f'
     and status = 'publicado' and ends_on = date '2026-12-13';
  get diagnostics v_count = row_count;
  if v_count = 1 then
    insert into public.audit_logs(actor_id, actor_role, entity, entity_id, action, before_data, after_data, reason)
    values (null, null, 'internship_programs', '345ddc36-01c1-4c86-8410-9bcd2d38ba6f', 'update',
      jsonb_build_object('ends_on', '2026-12-13'), jsonb_build_object('ends_on', '2026-12-31'),
      'Prorrogação do estágio até 31/12/2026 determinada pela Coordenação em 14/12/2026 para permitir as escalas do escalante delegado.');
  end if;
end $$;

alter table public.internship_programs enable trigger internship_program_guard;
