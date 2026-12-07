-- The reviewed one-time correction is complete. Do not leave a bulk correction
-- endpoint callable through the Data API; the scheduled beach worker stays active.
revoke all on function public.internship_correct_beach_mobilization(uuid,uuid,jsonb)
  from public,anon,authenticated,service_role;
comment on function public.internship_correct_beach_mobilization(uuid,uuid,jsonb)
  is 'Correção histórica por operador do banco, com autoridade da Coordenação verificada e execução idempotente. Não exposta à API autenticada.';
