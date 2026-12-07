# Substituição excepcional — 02/12/2026

A Coordenação confirmou o afastamento de T. Santos por atestado até 02/12,
justificou sua ausência no plantão e autorizou Carolina a substituí-lo com
descanso excepcional de 12 horas antes do próximo plantão.

- Serviço: AR, 5º GBM, 02/12 às 18h até 03/12 às 06h, horário de Belém.
- Participação anterior de T. Santos: `38afb0e0-1370-4166-a6fc-8f4dc3f81d16`;
  status substituída, justificativa registrada e nenhuma execução ou crédito.
  Não foi criada uma ficha de execução ou dispensa artificial de zero horas.
- Nova participação de Carolina: `3059f74f-3687-4b5e-b7cc-f707ba19bf02`,
  prevista no turno publicado e vinculada à participação substituída.
- Serviço seguinte de Carolina: 03/12 às 18h a 04/12 às 06h, participação
  `994ae29c-9d17-47dd-88e5-18a70ad91bf2`, preservada.
- Exceção: `fea79254-7174-4741-bc51-2cfc9ee049fe`. O registro efetivo
  pode ser conferido pelo ID da participação substituída. A autorização,
  os dois horários e o vínculo de substituição são auditados.

Antes da operação, não havia ponto, ficha de avaliação, execução, relato,
diário ou pedido de alteração/cancelamento para a participação substituída;
não foram encontrados bloqueios de QTS, ABM, impedimento ou indisponibilidade
de Carolina no intervalo consultado. A RPC normal executou a troca com as
demais guardas ativas. O serviço novo atende aos critérios consultados pela
rotina `internship_my_shifts`; os pontos e a ficha ainda devem ser
efetivamente registrados, e a interface na sessão de Carolina não foi testada.

A migração `internship_rest_exception_scoped` criou guarda específica para
uma exceção registrada e imutável, sem liberar outros pares ou pessoas. As
versões local e remota são `20261202175858` e `20261202180032`, respectivamente. As
verificações em banco descartável cobriram bloqueio original, par autorizado,
ambos os sentidos, outras identidades/turnos, mudança de horários e
imutabilidade. A operação real está em
`scripts/register-carolina-substitution-2026-12-02.sql`; é protegida
contra repetição pelos hashes e status verificados antes da troca.
