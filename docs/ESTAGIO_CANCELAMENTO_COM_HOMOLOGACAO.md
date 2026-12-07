# Cancelamento de escala com justificativa e homologação

## Objetivo

Adicionar ao módulo de estágio um fluxo de **solicitação de cancelamento de escala**. A administração delegada do estágio, inclusive Ian, informa a justificativa e envia o pedido. A escala somente é cancelada depois da homologação por um usuário ativo com perfil **Coordenação**.

O fluxo deve atender cancelamentos de GBM e de guarda-vida, inclusive uma ocorrência de força maior comunicada no mesmo dia do serviço, sem apagar histórico, criar horas fictícias ou permitir que uma solicitação desatualizada altere a escala.

## Caso inicial: guarda-vida de 10/10/2026

O primeiro caso a ser atendido é o cancelamento, por força maior, dos cinco plantões de guarda-vida previstos para **10/10/2026, das 10h às 18h**, conforme a agenda apresentada:

| Posto | Cadete | Situação exibida | Carga prevista |
| --- | --- | --- | --- |
| Araxá | 24 · ARTUR | Publicada · A conferir | 8h |
| Cidade Nova | 16 · DIAS JUNIOR | Publicada · A conferir | 8h |
| Curiaú | 17 · SALES | Publicada · A conferir | 8h |
| Fazendinha | 13 · GIOVANNA | Publicada · A conferir | 8h |
| Perpétuo Socorro | 29 · CAROLINA | Publicada · A conferir | 8h |

Os cinco postos compõem **um único pedido de cancelamento em lote**. A categoria da justificativa será `Força maior`; o campo de detalhes continuará obrigatório para registrar o fato concreto que impediu o serviço. A especificação não presume uma causa além da informação fornecida.

## Estado atual e ajuste necessário

O painel atual **Cancelar escalas de GBM ou praia** efetiva o cancelamento diretamente para quem possui administração do estágio e aceita apenas serviços cujo início ainda não ocorreu. Esse comportamento não atende integralmente ao novo requisito porque:

- Ian consegue efetivar o cancelamento sem uma decisão posterior da Coordenação;
- um serviço do próprio dia deixa de aparecer depois do horário previsto de início, ainda que não tenha sido executado;
- não existe um estado visível de cancelamento aguardando homologação.

O novo fluxo substituirá, para a administração delegada, a execução direta por uma solicitação. A função que efetiva o lote não poderá continuar exposta como atalho para o delegado contornar a homologação.

## Perfis e responsabilidades

| Ação | Ian / administração delegada | Coordenação | Demais perfis |
| --- | --- | --- | --- |
| Conferir plantões elegíveis | Sim | Sim | Não |
| Solicitar cancelamento | Sim | Sim | Não |
| Consultar pedido próprio pendente | Sim | Sim | Não |
| Homologar ou recusar | Não | Sim | Não |
| Efetivar cancelamento direto pelo novo painel | Não | Não | Não |

A correção histórica individual já reservada à Coordenação permanece separada e não deve ser usada para contornar o fluxo de lote. O perfil global de Ian continua sendo **Aluno**; sua permissão vem exclusivamente da delegação ativa de administração do estágio.

## Fluxo funcional

### 1. Solicitação

Na **Agenda do Estágio**, o painel passa a se chamar **Solicitar cancelamento de GBM ou praia** e deve permitir:

1. escolher o serviço: `GBM (AR e APH)` ou `Praia (guarda-vida)`;
2. escolher um período de até 31 dias;
3. conferir todos os plantões e participantes que serão incluídos;
4. escolher a categoria do motivo, incluindo `Força maior`;
5. informar uma justificativa de 5 a 1.000 caracteres;
6. enviar pelo botão **Enviar cancelamento para homologação**.

O envio cria o pedido e seus itens, mas não altera o estado dos turnos ou das participações. As linhas afetadas continuam publicadas e recebem o aviso **Cancelamento aguardando homologação**. A agenda deve explicar que o cancelamento ainda não foi efetivado.

### 2. Homologação

A Agenda apresenta uma seção própria chamada **Cancelamentos para homologação**, separada das trocas e permutas. Cada pedido deve mostrar:

- solicitante, data e hora da solicitação;
- categoria e justificativa completa;
- serviço, data, horário e carga prevista;
- todos os postos e cadetes atingidos;
- indicação de que nenhuma hora será creditada pelo serviço cancelado;
- alerta quando o horário previsto já tiver começado.

Somente a Coordenação pode escolher:

- **Homologar cancelamento**: revalidar e cancelar todo o lote em uma transação;
- **Recusar cancelamento**: preservar a escala e exigir motivo da recusa com 5 a 500 caracteres.

### 3. Resultado

Quando homologado:

- todas as participações ativas do pedido passam para `cancelada`;
- todos os turnos do pedido passam para `cancelado`;
- convites de avaliação ainda abertos são revogados;
- reservas associadas deixam de comprometer a carga futura;
- nenhum crédito curricular é criado ou removido;
- registros históricos e de auditoria permanecem disponíveis;
- o pedido passa para `homologada`, com autor e horário da decisão.

Quando recusado, nenhuma escala é modificada e o pedido passa para `recusada`, com a decisão registrada.

## Regra para força maior no próprio dia

Uma solicitação de força maior pode incluir um serviço cujo horário previsto já começou quando todas as condições abaixo forem atendidas:

- o início pertence à data local atual do programa, em `America/Belem`;
- o turno e a participação continuam publicados e ativos;
- não existe ponto de entrada ou saída;
- não existe ficha de execução, relato, avaliação respondida ou passagem de serviço;
- não existe outro pedido de alteração pendente para nenhuma participação do lote;
- o solicitante selecionou `Força maior` e informou os detalhes.

A solicitação no próprio dia pode ser registrada até **23h59min59s no horário do programa**. Depois dessa janela, o caso sai do fluxo ordinário e exige correção histórica pela Coordenação. Se houver qualquer evidência de execução, o sistema deve bloquear o cancelamento do lote e orientar a conferência individual da jornada e das horas.

Para o caso de 10/10/2026, os cinco postos somente serão elegíveis se continuarem sem evidência de execução no momento da solicitação e novamente no momento da homologação.

## Consistência e concorrência

A prévia deve guardar, para cada item, os identificadores do turno e da participação, horários, cadete e estado esperado. A criação e a homologação devem bloquear e revalidar o conjunto completo.

O sistema deve recusar o pedido ou a decisão quando, após a prévia:

- cadete, horário, local, atividade ou situação tiver mudado;
- uma participação tiver sido substituída ou cancelada;
- surgir ponto, execução, relato, avaliação respondida ou passagem;
- surgir outra alteração pendente;
- algum item deixar de pertencer ao programa selecionado.

O lote é atômico: ou todos os cinco postos do caso inicial são cancelados, ou nenhum deles é alterado.

## Persistência proposta

Criar um agregado próprio evita representar um lote de cinco plantões como cinco decisões independentes na tabela de trocas.

### `internship_cancellation_requests`

- `id uuid`;
- `program_id uuid`;
- `service_kind text` com `gbm` ou `praia`;
- `reason_kind text`, inicialmente com `forca_maior` e `outro`;
- `reason text` obrigatório, entre 5 e 1.000 caracteres;
- `status text` com `pendente`, `homologada` ou `recusada`;
- `requested_by`, `requested_at`;
- `decided_by`, `decided_at`, `decision_note`;
- regra de integridade que exija dados de decisão apenas fora do estado pendente.

### `internship_cancellation_request_items`

- `request_id uuid`;
- `shift_id uuid`;
- `assignment_id uuid`;
- `expected_student_id uuid`;
- `expected_starts_at timestamptz`;
- `expected_ends_at timestamptz`;
- chave única para `request_id + assignment_id`.

Um gatilho de guarda deve usar bloqueio transacional por participação e consultar tanto os itens de cancelamento quanto `internship_change_requests`. Assim, a mesma participação não poderá ter cancelamento, troca ou permuta pendente ao mesmo tempo. Índices por `assignment_id` devem sustentar essa consulta. As tabelas devem usar RLS: Coordenação lê todos os pedidos; o solicitante lê os próprios; nenhum perfil escreve diretamente.

## Funções de banco

Criar duas RPCs públicas autenticadas e manter as funções auxiliares sem `EXECUTE` para clientes:

1. `internship_request_cancellation_batch(...) returns uuid`
   - exige `internship_can_manage()`;
   - valida justificativa, elegibilidade, lote e snapshot;
   - aplica a exceção controlada de força maior no mesmo dia;
   - cria o pedido e os itens sem alterar a escala.

2. `internship_decide_cancellation(p_request_id, p_approve, p_note) returns integer`
   - exige `internship_is_coordinator()`;
   - bloqueia pedido, turnos, participações e tabelas de evidência;
   - revalida todos os itens;
   - quando aprovada, cancela o lote e devolve a quantidade de turnos;
   - quando recusada, registra somente a decisão.

A RPC atual `internship_cancel_batch` deve deixar de ser executável pela administração delegada. A lógica de efetivação pode ser transformada em função interna chamada apenas pela decisão homologada.

## Aplicação

- Adaptar o domínio de `scheduleCancellation` para distinguir `preview`, `request` e `decision`.
- Trocar a ação `cancelInternshipPeriod` por uma ação que apenas solicite homologação.
- Criar uma ação de decisão exclusiva da Coordenação.
- Substituir o texto e o botão do `CancelInternshipPanel`.
- Mostrar pedidos pendentes e decisões recentes na Agenda.
- Marcar as linhas afetadas e bloquear nova troca, permuta ou solicitação enquanto houver cancelamento pendente.
- Revalidar Agenda, carga, pendências, relatórios e visões de Aluno, Instrutor e Secretaria após a decisão.
- Regenerar os tipos do Supabase após a migração.

## Auditoria

Registrar eventos para:

- criação do pedido e inclusão dos itens;
- homologação ou recusa, com autor, data e observação;
- alteração de cada participação e turno quando o cancelamento for homologado;
- revogação de convites de avaliação.

A justificativa de força maior deve aparecer no pedido e no histórico das escalas canceladas. Nenhum registro anterior deve ser apagado.

## Critérios de aceitação

1. Ian consegue selecionar os cinco postos de 10/10/2026, informar `Força maior` e enviar um único pedido.
2. O envio não cancela a escala e mostra `Cancelamento aguardando homologação` nos cinco postos.
3. Ian não consegue homologar, recusar nem chamar diretamente a função que efetiva o cancelamento.
4. A Coordenação visualiza os cinco postos, a justificativa e o horário já iniciado antes de decidir.
5. A homologação cancela os cinco turnos e as cinco participações em uma única transação.
6. A recusa mantém os cinco turnos publicados e registra o motivo.
7. Ponto, execução, relato, avaliação respondida ou passagem em qualquer item bloqueia o lote inteiro.
8. Uma mudança de horário ou cadete após a prévia exige nova conferência.
9. A regra de força maior aceita o próprio dia até 23h59 no horário de Belém e recusa datas anteriores no fluxo ordinário.
10. Pedidos duplicados e alterações concorrentes são bloqueados.
11. Nenhuma hora homologada é criada, removida ou duplicada.
12. Usuários anônimos, alunos comuns, Secretaria e Instrutor não criam nem decidem pedidos.
13. O histórico identifica solicitante, decisor, justificativa, decisão e todos os itens do lote.

## Testes mínimos

- testes de domínio para período, motivo, força maior e snapshot;
- testes de componente para envio, estado pendente e botões exclusivos da Coordenação;
- testes de Server Actions para permissões e revalidação de rotas;
- testes pgTAP para RLS, permissões das RPCs, lote atômico, concorrência, evidências, duplicidade, aprovação e recusa;
- cenário integrado com os cinco postos de praia de 10/10/2026 em banco descartável;
- verificação autenticada em produção somente de prévia e criação/decisão com dados reais autorizados, sem criar pedidos fictícios.

## Implantação e operação do caso inicial

1. aplicar a migração;
2. publicar a aplicação;
3. conferir as permissões e o painel com sessão da administração delegada e da Coordenação;
4. Ian criar o pedido real com a descrição concreta da força maior;
5. a Coordenação conferir e homologar;
6. confirmar os cinco postos como cancelados, a ausência de crédito e a trilha de auditoria.

## Situação da entrega em 10/10/2026

A implementação foi publicada no endereço principal em 10/10/2026. As migrations `20261010134330_internship_cancellation_approval.sql` e `20261010134958_internship_cancellation_indexes.sql` estão aplicadas no projeto Supabase e a implantação Vercel `dpl_3FokNParxMZzu8hp6sNUot1Qwxvb` está READY.

Na conferência autenticada, o painel retornou os cinco postos de guarda-vida de 10/10/2026 como um único lote, manteve `Força maior` como categoria, exigiu justificativa e apresentou o envio para homologação. Nenhum pedido real foi criado durante a verificação porque a descrição concreta do fato não foi fornecida; a aplicação não presume nem inventa essa justificativa. Os plantões permanecem publicados até Ian registrar o pedido e a Coordenação homologá-lo.

Às 11h02 de 10/10/2026, quatro tentativas reais de envio foram revertidas porque o gatilho genérico de auditoria esperava uma coluna `id` na tabela de itens, cuja chave é composta. A migration `20261010140939_fix_internship_cancellation_item_audit.sql` substituiu esse gatilho por auditoria específica baseada em `assignment_id`. Três verificações pgTAP passaram em banco descartável; em produção, o novo gatilho e a migration foram confirmados. As tentativas anteriores não deixaram pedido parcial: os cinco plantões continuaram publicados e não cancelados.

A implantação do código, por si só, não deve cancelar automaticamente os plantões reais. O cancelamento de 10/10/2026 deve ocorrer pelo novo fluxo oficial para que justificativa e homologação sejam preservadas.
