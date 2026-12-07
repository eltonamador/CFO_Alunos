-- A rotina pode gerar registros de acompanhamento; usuários anônimos não podem acioná-la.
-- Preservam-se as chamadas autenticadas existentes e o serviço do agendador.
revoke execute on function public.expire_follow_up_deadlines() from public,anon;
grant execute on function public.expire_follow_up_deadlines() to authenticated,service_role;
notify pgrst,'reload schema';
