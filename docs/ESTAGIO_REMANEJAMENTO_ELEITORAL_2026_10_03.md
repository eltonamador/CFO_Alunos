# Remanejamento eleitoral autorizado — 03/10/2026

## Decisão e execução

A Coordenação aprovou expressamente nesta conversa a proposta abaixo, para facilitar os deslocamentos de 04/10 sem dispensar o descanso mínimo de 24h. Aplicada em produção em 03/10/2026, por manutenção administrativa via Codex, com a identidade institucional **Coordenação CFO**. Ian não foi registrado como autor da execução e suas permissões não foram ampliadas.

Horários de Belém:

| Plantão | Sai | Entra | Descanso anterior conhecido |
| --- | --- | --- | --- |
| 1º GBM · USB · 03/10 19h45–04/10 7h45 | Pablo | Fernandes | 61h45 |
| 2º GBM · USB · 04/10 7h45–19h45 | Fernandes | Pablo | 121h45 |
| 2º GBM · AR · 04/10 7h45–05/10 7h45 | Carolina | Juliana | 73h45 |
| 5º GBM · USB · 04/10 7h45–19h45 | Juliana | Carolina | Sem serviço próximo com horário cadastrado |

Carolina permanece em Santana; Juliana e Pablo ficam em Macapá. Fernandes termina o serviço às 7h45 de domingo e fica livre do plantão durante o dia. Residência foi usada somente como referência logística: não confirma município ou seção eleitoral. A saída para votação dos cadetes de serviço depende de organização operacional; não foi criada uma dispensa automática.

Juliana passa de 12h para 24h e Carolina de 24h para 12h neste conjunto, como já previsto na permuta pendente. Considerar esse saldo de +12h/−12h nos próximos planejamentos, sem lançamento de carga fictícia. A carga total e os quatro postos foram preservados.

Não havia plantões posteriores cadastrados para os quatro cadetes na conferência. Próximos serviços: Fernandes somente a partir de 05/10 7h45; Pablo e Carolina a partir de 05/10 19h45; Juliana a partir de 06/10 7h45, além das demais regras de disponibilidade.

## Pedidos e trilha de auditoria

- Permuta `bafa7b20-112c-448f-981a-e5cf1a905f71`: **homologada**, Carolina ↔ Juliana.
- Pedido `1b62cfcd-2cba-40a7-bf81-e9a8b58951fa`: **recusado com justificativa de substituição pela solução conjunta**. A proposta anterior colocava Juliana no posto de Pablo e geraria impedimento para Pablo.
- Pedido `51a763b5-34de-4f1b-bbb1-84d9a94521a7`: **recusado como troca com impedimento**, com justificativa de substituição pelo remanejamento aprovado. Pablo assumiu efetivamente o posto de Fernandes, sem tornar Fernandes impedido.
- Ao final, não restou pedido pendente. Os pedidos originais e as participações substituídas foram preservados.

Novas participações: Fernandes `80029dad-704d-4dd4-9a37-4d7d4c5a7f1f`; Pablo `e97ff7a4-9c44-4c88-8805-a517c4294fd3`; Juliana `0c92c78d-2b29-4b93-b507-01a4442d7abf`; Carolina `662e38f2-ca10-4e10-af05-733d65c5eb80`.

## Verificação

- Simulação somente de leitura e validação independente com `rotationRestAvailability`: nenhum conflito; descanso, limite de três intervalos de 24h em 28 dias, permanências, impedimentos, aniversário e indisponibilidades conferidos.
- Últimos horários de execução homologados de Fernandes, Pablo e Juliana confirmaram os intervalos calculados.
- Ensaio completo com `ROLLBACK`, seguido de execução única com `COMMIT` e nova leitura independente.
- Escritas de participações sob papel `authenticated`, com RLS de Coordenação e todos os gatilhos ativos; decisões dos pedidos pelas funções oficiais. Bloqueio administrativo dos pedidos para concorrência, sem concessão de permissões adicionais.
- 11 eventos de auditoria da operação: quatro participações antigas substituídas, quatro novas participações e três decisões de pedidos.
- Quantidade de participações publicadas, carga total e quantidade de impedimentos preservadas. Nenhum impedimento criado.

## PDFs

Gerados pelo mesmo carregador e renderizador da aplicação, com os dados e cargas homologadas atuais. Todas as 11 páginas renderizadas e inspecionadas. Versões anteriores preservadas; numeração e signatários mantidos.

| Escala | Nova retificação | ID arquivado |
| --- | --- | --- |
| 01-26092026 · 1º GBM | 01 | `9e07ca8f-7e5f-410f-abd7-ed1a926ea5d4` |
| 02-26092026 · 2º GBM | 01 | `146d3082-ec2c-4365-a445-17b8978eb1f4` |
| 03-26092026 · 5º GBM | 01 | `2db03000-313d-4ddd-a393-8d1dcd98d3f8` |
| 06-29092026 · 1º GBM | 02 | `65069c12-3b3a-42f5-ba84-3c1fd371ae87` |

Cópias locais em `output/pdf/remanejamento-eleitoral-2026-10-03/`. Não houve envio de mensagens nem de PDFs a terceiros.

## Aprendizado para o sistema

1. **Remanejamento conjunto:** permitir proposta de várias substituições interdependentes, validando o estado final e efetivando tudo numa única transação. Uma troca isolada pode parecer violar descanso porque a participação que será retirada ainda existe.
2. **Logística não é impedimento:** oferecer caminho explícito de mudança de posto sem gerar indisponibilidade para o cadete retirado. Reservar o impedimento para indisponibilidade real.
3. **Prévia clara:** mostrar antes/depois, cobertura, folga anterior e posterior, delta de carga e razão de bloqueio por participante antes de enviar para homologação.
4. **Pedidos substituídos:** representar claramente o encerramento de um pedido por outra proposta aprovada, com ligação ao resultado; hoje o enum só permite pendente/homologada/recusada.
5. **Tentativas frustradas:** registrar erros e identificação mínima da tentativa em trilha própria, inclusive rejeições antes da gravação; a auditoria transacional atual só prova alterações persistidas. Não foi possível reconstruir as outras três tentativas relatadas por Ian.
6. **Local de votação:** não inferir automaticamente a partir da residência; usar informação confirmada para exceções logísticas, sem armazenar preferências políticas.
7. **PDFs afetados:** identificar e oferecer retificação dos recortes já emitidos após homologação conjunta, preservando históricos e sem disparar mensagens automaticamente.

Essas melhorias foram registradas como backlog. A operação de hoje não alterou o código ou as regras permanentes do aplicativo.
