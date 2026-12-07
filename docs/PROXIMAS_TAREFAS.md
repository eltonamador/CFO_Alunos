# 12 — Backlog e Próximas Tarefas (PROXIMAS_TAREFAS.md)

## Homologações pendentes — primeiro lote concluído em 20/11/2026

- [x] Auditar 37 participações encerradas e registrar as determinações da Coordenação para 14–19/11.
- [x] Homologar 20 participações comprovadas: +255h, total 5.091h48, 67,89%, 428 participações oficiais sem duplicidade. Preservação de 26 fontes e conferência dos 30 saldos com o gerador. Não repetir o lote.
- [ ] Resolver as 17 participações separadas por ausência de ficha/ponto, localização ou incompatibilidade de serviço; não repetir a pergunta já respondida sobre a ordem geral de horários de 14–19/11.
- [x] Implementar e publicar a rotina permanente para casos regulares USB/AR: migração `20261120214704`, execução a cada cinco minutos, prévia, proteção de fontes e idempotência. 185 verificações SQL; 26 fontes anteriores preservadas. Mantém 15 exceções USB/AR e duas praias para conferência, sem novos créditos na ativação. [Regra e evidências](ESTAGIO_HOMOLOGACAO_AUTOMATICA_USB_AR_2026_11_20.md).
- [ ] Separar revisão acadêmica/documental de pendência de horas nos filtros; não criar selo extra de processamento automático, notas ou confirmações fictícias de WhatsApp.

[Plano completo, fila humana e evidências](ESTAGIO_HOMOLOGACOES_PENDENTES_2026_11_20.md).

## CFSD T4 — concluído em 20/11/2026

- [x] Conferir os totais atuais e a inclusão dos créditos T4 no gerador: os 30 saldos coincidiram com os relatórios e o livro oficial; seis participações únicas, 72h. Excel e PDF baixados e conferidos para todos os cadetes.
- [ ] Atualizar legendas de relatórios que ainda citam apenas T5, incluindo a seção ABM do PDF e textos individuais. Os créditos T4 já estão corretos; preservar todos os valores e horas homologadas.

- [x] Conciliar os seis cadetes do Batismo de Fogo T4 (CFSD 2026.2), confirmar atesto, supervisor e término operacional com a Coordenação.
- [x] Validar e aplicar enquadramento próprio T4, mantendo T5 e fontes ABM anteriores.
- [x] Cadastrar e homologar **72h**, sendo 48h de quatro oficineiros e 24h nos dois vínculos ABM de Sabrina/Caxias. Outros 24 cadetes intactos; 26 fontes anteriores preservadas e zero duplicidade. Não repetir cadastro ou lote. [Relatório](ESTAGIO_CFSD_T4_BATISMO_REGISTRO_E_HOMOLOGACAO.md).


## Equidade nas próximas gerações — auditoria de 15/11/2026

- [x] Conferir a autoria/dia dos últimos lotes de Ian e a inclusão de CFSD e parciais de 18/10 na carga do gerador: três domingos recentes; valores homologados, reservados e comprometidos iguais aos da Coordenação nos 30 cadetes. Amplitude homologada atual 47h30; nenhum novo serviço gerado ou publicado.
- [ ] Nas próximas propostas, conferir o encerramento parcial dos serviços de 15/11 e recarregar a prévia com os saldos atualizados; comparar a diferença projetada de todos os 30 cadetes antes da publicação. Preservar compromissos publicados, cobertura por modalidade e descanso mínimo.
- [x] Alinhar fila, reservas e balanceamento da prévia à projeção de 9h para praia integral futura, sem alterar jornada operacional, pontos ou decisões homologadas. Publicado em `dpl_UME1iVVfzW5b198Nuip1UcZZhm7p`. Exceções não recebem a hora integral por suposição.
- [x] Bloquear publicação de prévia desatualizada por assinatura comparada atomicamente no banco; preservar idempotência e guardas anteriores. Migração remota `20261115182838`; 45 verificações SQL descartáveis. A API de publicação em produção não foi usada para testes, após bloqueio da revisão automática.

- [x] Ativar determinação temporária para J. Borges: praia prioritária, sem novas designações de USB/AR/GBM, preservando escalas e créditos. Regra auditada; conferir o saldo e aguardar determinação de encerramento.
- [ ] Planejar oportunidades compatíveis expressamente autorizadas para o saldo de J. Borges ou revisão formal do prazo. Somente praia permite no máximo 36h futuras até 13/12, além do parcial de hoje a apurar. Não presumir crédito de Liderança fora do CFSD autorizado.

## Praia: crédito automático e auditoria — 15/11/2026

- [x] Retificar as 30 homologações de praia de 8h para 9h por novas versões, sem repetir crédito ou modificar pontos, escalas, dispensas e fichas anteriores. +30h; total curricular de 4.692h após considerar lançamentos regulares concorrentes.
- [x] Ativar regra permanente de mobilização/desmobilização, justificativa e homologação automática de praia integral comprovada, sem nova interação da Coordenação. Agendador real conferido; exceções e prova conflitante não concedem 9h por suposição.
- [x] Publicar `dpl_441p3LRVMJKM7h6LVfXnrpdCizQB`, READY e promovido; 74 testes e 60 verificações SQL, build/TypeScript/lint aprovados.
- [x] Auditar todos os filtros de Plantões realizados, referências documentais, suspensão de 18/10 e pontos dos serviços de 15/11. [Achados e limites](ESTAGIO_PRAIA_AUTOMATICA_E_AUDITORIA_2026_11_15.md).
- [x] Preparar e revisar a prévia das onze jornadas parciais de 18/10: GBM a partir de 07h45 e praia de 09h30 (30min de mobilização confirmada), até a saída individual, sem desmobilização adicional. Total 48h48 em minutos completos; Rivaldo/Sales (13h11) considerados por confirmação expressa do usuário, com alertas históricos preservados. SQL independente e preservação conferidos; nenhuma homologação ou escala alterada.
- [x] Após autorização posterior expressa, homologar as onze participações de 18/10: 48h48 em novas versões parciais, incluindo 30min de mobilização nas cinco praias, sem desmobilização e considerando Rivaldo/Sales. Lote `e7f5eb41-5554-4224-91d5-7d189c892372`; 440 fichas anteriores preservadas, onze versões inseridas, zero duplicidade e saldos dos outros 19 cadetes intactos. Total da turma 4.740h48; três dispensas noturnas mantidas em zero. **Não repetir o lançamento.**
- [ ] Separar visualmente horas, avaliação e dispensa no painel; identificar CFSD sem exigência de ficha técnica e o recorte operacional que exclui 120h ABM. A auditoria não autorizou cancelar convites ou alterar avaliações.
- [ ] Corrigir as 30 referências a avaliações de outras participações, preservando horas; em oito casos confirmar a fonte própria antes da retificação. Impedir novas referências incompatíveis e revisar a reinicialização de campos entre fichas.
- [ ] Conferir após o encerramento os pontos e duração dos serviços de 15/11; prova no QTS 09h30–12h e apresentação às 08h informada no chat. Às 15h28 havia onze entradas pós-prova e nenhuma saída, sem confirmação de jornada integral. Não presumir cancelamento ou presença integral.

## Monitoramento e relatórios publicados — 15/11/2026

- [x] Mostrar percentual cumprido e restante ao lado dos cards, prazo restante e média semanal por cadete, sem antecipar crédito de pendentes ou reservas.
- [x] Identificar o aviso histórico de Cristine: 12h entre USB e apoio CFSD, com atesto da Coordenação e zero sobreposições; serviços e origem disponíveis no painel, sem alterar a regra de novas escalas.
- [x] Publicar em `dpl_Ez4Eqru2rzrhp7t2vGCxHTXtbbxb`, READY e promovida: 50 testes, TypeScript, lint e build aprovados; 24 tabelas/visões idênticas por hash. [Entrega e conferência](ESTAGIO_MONITORAMENTO_RELATORIOS_2026_11_15.md).

## Conferência dos relatórios de estágio — 14/11/2026, concluída em 15/11

- [x] Conciliar os totais dos 18 participantes e os 20 créditos T5 com a tela e o Excel efetivamente baixado de produção: 240h incluídas uma única vez; dez ABM distintos e dez apoios diretos. [Evidência](evidencias/cfsd-t5-totais-relatorios-2026-11-14.json).
- [x] Corrigir os cabeçalhos do resumo e da agenda no Excel e publicar após autorização: alinhados em A6:N6/A1:Q1; 7.436 células de dados e fórmulas preservadas na exportação efetivamente baixada.
- [x] Conferir o PDF baixado de produção: 80 páginas, totais dos 30 cadetes iguais ao banco, dez apoios diretos e dez vínculos ABM. Legenda da seção ABM corrigida para explicitar que o crédito já integra o total; 240h de Liderança sem duplicidade.

## Conciliação curricular ABM / CFSD T5 — publicada, 14/11/2026

- [x] Implementar vínculo dos dez compromissos ABM, com autorização T5 explícita, reserva de 12h e atesto/versionamento, preservando a escala original.
- [x] Integrar os dois ramos para o alvo de 20 participações e 240h: contadores, subtotal de Liderança, planejamento e relatórios sem duplicação operacional.
- [x] Validar em banco descartável a conciliação, privacidade, concorrência, limites de crédito, revisões e preservação das fontes.
- [x] Aplicar a migração e publicar o código isolado após autorização expressa: migração remota `20261115001831`, implantação `dpl_3xccMu4ChXKQ5Cn7wXMFPqCfRqt6`, READY e promovida. Prévia e cadastro conferidos na sessão da Coordenação sem enviar formulários. 763 testes e 139 verificações SQL; 20 tabelas/visões e saldos existentes intactos.
- [x] Após nova solicitação expressa, cadastrar a atividade e homologar as 20 participações: dez vínculos ABM e dez apoios diretos, 12h cada, total de 240h para 18 cadetes. Supervisor Cap Trajano; confirmação da Coordenação neste chat usada como atesto. Cristine registrada como histórico, com justificativa auditada e USB preservado. Migração remota `20261115011828`; 172 verificações SQL e 3.637 linhas anteriores de 20 tabelas/visões intactas. [Cadastro e homologação concluídos](ESTAGIO_CFSD_T5_REGISTRO_E_HOMOLOGACAO.md). Não repetir o lote.

[Detalhes da implementação](ESTAGIO_CONCILIACAO_ABM_CFSD_T5.md).

## Prévia das 20 participações CFSD T5 — 14/11/2026

- [x] Aplicar à prévia a decisão posterior: todas as funções da escala de 26–30/10 integram o apoio; 12h de Liderança por participação, total de 240h para 18 cadetes.
- [x] Preparar prévia nominal local, consulta pela sessão da Coordenação/RLS, sem comandos de gravação, com identidade exata, versões vigentes e conciliação dos compromissos existentes.
- [x] Conferir dez compromissos ABM correspondentes, duas divergências de função em 28/10 e intervalo de 12h de Cristine com USB. Preservar as 20 participações e todas as escalas/horas; 19 de 20 tabelas/visões idênticas; duas novas avaliações regulares de 14/11 conciliadas, com os 489 registros anteriores preservados por hash.
- [x] Publicar a prévia junto da conciliação, após autorização posterior, mantendo a consulta sem comandos de gravação. O cadastro real foi posteriormente autorizado e concluído: a prévia já identifica as 20 participações e 240h homologadas.

[Prévia nominal e evidências](ESTAGIO_PREVIA_CFSD_T5_2026_11_14.md).

## Modalidades de estágio e Liderança — 14/11/2026

- [x] Implementar localmente cadastro de modalidades exclusivo da Coordenação e vertente Liderança, com proteção do histórico e auditoria.
- [x] Registrar o alcance inicial: T5 = CFSD 2026.3; a exclusão inicial de Dia ao 1º Ano/apoio foi posteriormente substituída, para as 20 participações desta escala, pela orientação de 12h descrita acima.
- [x] Validar 44 testes de aplicação, 40 verificações em banco descartável, TypeScript e ESLint.
- [x] Implementar localmente atividades/turnos de CFSD, comprovação e horas, com conciliação manual de compromissos existentes e confirmação deliberada dos rascunhos. Validação: 688 testes do módulo e 73 verificações de banco, além da regressão de 40 verificações do catálogo.

Publicação posteriormente autorizada e concluída: `dpl_EPz74NPMMwdF3LiaNA5833tedgse`, READY e promovida; migrações remotas `20261114215239` e `20261114215253`. Os hashes de 17 tabelas/visões e dos cinco guardas existentes ficaram idênticos. Nenhuma escala ou hora real foi lançada. [Registro da publicação](ESTAGIO_PUBLICACAO_CFSD_T5_2026_11_14.md).

Etapa de [atividades, turnos e horas de apoio ao CFSD](ESTAGIO_ATIVIDADES_CFSD_LIDERANCA.md) também publicada. Na cópia isolada: 683 testes, 113 verificações SQL, TypeScript, ESLint e compilação remota aprovados. Formulários conferidos na sessão da Coordenação sem envio. PDF não importado; quadros de atividades e turnos CFSD vazios.

## Clareza e alertas nas trocas — 20/10/2026

- [x] Explicar substituição/permuta, quem sai/entra, os dois destinos quando houver e o efeito do impedimento.
- [x] Mostrar a mesma análise operacional a Ian e Coordenação, com comparação de horas, elegibilidade, descanso e oportunidades por modalidade.
- [x] Revalidar antes de gravar, exigir justificativa dos alertas e bloquear consultas incompletas ou desatualizadas.
- [x] Publicar isoladamente a entrega e aplicar o conteúdo de `20261020191845_internship_change_impact_context.sql` antes do aplicativo: versão remota `20261020201704`, implantação `dpl_xk1htgGzFgVy5FDruBUEkH8y1uYB`, READY e PROMOTED. Pedidos e escalas preservados por hash de 11 tabelas; duas trocas continuam pendentes.

Detalhes: [análise de impacto das trocas](ESTAGIO_ALERTAS_TROCAS_2026_10_20.md).

## Dispensa de participação sem avaliação — 18/10/2026

- [x] Acrescentar ação exclusiva da Coordenação para encerrar uma participação por dispensa, sem ficha de avaliação e sem crédito de horas.
- [x] Preservar auditoria, revogar convite ainda sem resposta e bloquear dispensa quando já há execução, ponto, relato, avaliação concluída, passagem de serviço ou solicitação pendente.
- [ ] Aplicar a migration `20261018172100_internship_coordination_dispense_assignment.sql` e publicar a aplicação antes do uso em produção.

Regras e validações: [Dispensa sem avaliação](ESTAGIO_DISPENSA_SEM_AVALIACAO.md).

## Descanso e proposta de praia — 16/10/2026

**Orientação definitiva:** mínimo de 24h, sem preferência específica de 48h. Todas as escalas publicadas ficam intactas; proposta de remanejamento descartada. Os itens anteriores abaixo registram somente o histórico.

- [x] Ajustar o gerador para preferência de 48h entre praia/GBM e mínimo obrigatório de 24h, preservando cobertura, carga curricular, disponibilidade e frequência de descansos.
- [x] Simular cinco cadetes para praia de 17/10: Carolina, T. Santos, Caxias, João e Samilo; auditar sete serviços sem gravação.
- [x] Proposta descartada pela Coordenação: não substituir T. Santos ou Carolina nem alterar as escalas publicadas. Retirar a preferência por 48h e voltar ao mínimo de 24h. Ver `ESTAGIO_RETORNO_24H_SEM_REMANEJAMENTO.md`.

Proposta, folgas, alternativa e comparação das horas dos 30 cadetes: [Descanso e praia de 17/10](ESTAGIO_DESCANSO_24H_E_PROPOSTA_PRAIA_17_10.md).

## Ficha e pontuação do estágio — 16/10/2026

- [x] Publicar ficha v3 com I=0, fundamentação de R/I e arredondamento versionado, preservando origens, decisões, exceções históricas e acesso exclusivo da Coordenação.
- [x] Simular o acervo antes da migração e conferir aplicação publicada: 148 notas, duas pendentes, 75 médias internas e 69 sem exceções, sem mudança nas notas exibidas.
- [ ] Coordenação conferir com os avaliadores Caxias/USB e Carolina/AR, com dois N técnicos; preservar N quando corresponder à observação real.
- [ ] Formalizar vigência e eventual aproveitamento acadêmico dos históricos; acompanhar avaliações válidas nas modalidades sem cobertura. Sem nota final ou divulgação numérica nesta etapa.

Entrega e evidências: [Ficha v3 e arredondamento](ESTAGIO_FICHA_ANEXO_IV_V3.md).

Este documento descreve o progresso do backlog técnico do **CFO Alunos** em **24 de Maio de 2026** e as tarefas remanescentes organizadas em ordem prioritária para a continuidade do projeto.

---

## Especificação de 10/10/2026 — cancelamento com homologação

- [x] Substituir, para a administração delegada, o cancelamento direto por solicitação com justificativa e homologação exclusiva da Coordenação.
- [x] Permitir força maior no próprio dia, inclusive após o horário previsto de início, somente quando não houver qualquer evidência de execução.
- [x] Tratar os cinco postos de guarda-vida de 10/10/2026, das 10h às 18h, como um único lote atômico.
- [x] Aplicar as migrations `20261010134330_internship_cancellation_approval.sql` e `20261010134958_internship_cancellation_indexes.sql` e publicar o fluxo no endereço principal.
- [ ] Ian registrar a descrição concreta da força maior e a Coordenação homologar o pedido real; até essa decisão, preservar os cinco plantões publicados e sem crédito.

Especificação funcional e técnica: [Cancelamento de escala com justificativa e homologação](ESTAGIO_CANCELAMENTO_COM_HOMOLOGACAO.md).

Entrega em produção em 10/10/2026: implantação `dpl_3FokNParxMZzu8hp6sNUot1Qwxvb`, READY, promovida e confirmada em `https://cfo-alunos.vercel.app`. A prévia autenticada da Coordenação exibiu os cinco postos de 10/10 como um único lote, com `Força maior` selecionada, justificativa obrigatória e envio para homologação desabilitado enquanto o motivo estiver vazio. Nenhum pedido foi criado nessa conferência e os cinco plantões continuam publicados até Ian informar o fato concreto e a Coordenação decidir.

## Ajuste de 10/10/2026 — cancelamento de GBM e praia por Ian

- [x] Disponibilizar na Agenda o painel **Cancelar escalas de GBM ou praia**, usando a delegação ativa de administrador do estágio de Ian Lima e preservando seu perfil global de aluno.
- [x] Conferir serviço, período de até 31 dias, cadetes, locais e horários antes da confirmação com motivo obrigatório. Cancelar o lote de forma atômica e recusar horários ou participações que mudaram após a prévia.
- [x] Limitar o novo fluxo a serviços futuros e publicados, sem pontos, relatos, execução, avaliação respondida, passagem ou alteração pendente. Registrar autor/motivo, revogar convites abertos e liberar reservas sem alterar créditos homologados ou apagar histórico.
- [x] Aplicar a migration e publicar o recurso no site.

Ian acessa **Administração do estágio → Agenda → Cancelar escalas de GBM ou praia**, seleciona o serviço e o período, confere a lista, informa o motivo e confirma. A confirmação efetiva o cancelamento diretamente pela delegação existente; substituições e permutas continuam com suas regras de homologação. A correção individual histórica da Coordenação e o reinício administrativo mantêm seus limites próprios.

Validação: 71 testes direcionados passaram na cópia isolada de publicação, além de TypeScript e lint focado; 142 verificações pgTAP passaram em PostgreSQL PGlite descartável (79 de cancelamento, 53 de permuta e 10 de homologação de alterações). Os cenários incluem permissões, prévia desatualizada, reversão integral, convites, cancelamento e republicação dos cinco postos de praia e reinício exclusivo da Coordenação. A suíte antiga de reinício possui sete falhas por assinatura/data legadas, reproduzidas igualmente sem esta migration; o cenário equivalente com datas dinâmicas passou. Migration `20261010125732_internship_schedule_cancellation.sql` aplicada em produção, com hashes das seis funções e permissões conferidos; funções internas e chamadas anônimas permanecem sem execução. O novo RPC autenticado verifica a delegação ativa antes de qualquer cancelamento.

Entrega em produção em 10/10/2026: implantação `dpl_Eq6gn1i2fM9Lih9P5LYhPtQWM4Ha`, READY, promovida e confirmada em `https://cfo-alunos.vercel.app`. A publicação partiu de uma cópia isolada da versão anterior em produção, acrescida somente das 12 alterações desta entrega; os 847 arquivos publicados foram conferidos por caminho e hash. Na sessão autenticada da Coordenação, a prévia retornou seis plantões de GBM de 10/10 e os cinco postos de praia de 11/10, com locais, cadetes e horários corretos. A alteração do período/serviço limpou a prévia anterior e a confirmação permaneceu desabilitada sem motivo. Serviços de praia já iniciados em 10/10 foram excluídos. A aba de teste foi encerrada sem confirmar cancelamento: nenhuma escala ou participação real foi cancelada durante a verificação.

## Ajuste de 10/10/2026 — permuta entre GBM e guarda-vida

- [x] Incluir guarda-vida nas opções de permuta da agenda, nos dois sentidos, com outro cadete e outro turno futuro, publicado e não executado do mesmo dia e programa.
- [x] Mostrar os horários de destino, inclusive término no dia seguinte, e a diferença exata de horas/minutos previstos. Cada cadete assume integralmente a vaga de destino; os turnos mantêm local, atividade e duração. A diferença altera reservas, sem criar crédito homologado.
- [x] Revalidar as condições na homologação da Coordenação e preservar os bloqueios de disponibilidade, conflito, descanso mínimo e limite de intervalos de 24h. Qualquer falha reverte as duas participações.
- [x] Oferecer os PDFs afetados por serviço (GBM e praia), preservando período, numeração e assinatura das emissões existentes.
- [x] Aplicar a migration `20261010123749_internship_gbm_lifeguard_pair_swap.sql` e publicar a aplicação para disponibilizar o ajuste no site.

Validação local: TypeScript e lint aprovados (dois avisos preexistentes); 315 testes do módulo e dois da página de permuta aprovados; 53 verificações pgTAP aprovadas nas suítes `internship_pair_swap.test.sql` e `internship_cross_service_swap.test.sql`. O SQL de teste foi executado apenas em PostgreSQL PGlite descartável, com Auth/Storage simulados e importações históricas omitidas, preservando as funções e os gatilhos reais. Cobertura inclui GBM↔GV nos dois sentidos, 12h↔8h, 24h↔4h, reversão da segunda inserção, ausência de crédito fictício, não repetição da homologação, permissões, descanso e conflitos.

Entrega em produção em 10/10/2026: migration aplicada no projeto `waspsdnnxbpdwnyeqtxb`, com conteúdo das duas funções e permissões conferidos. Implantação `dpl_hSTjGDtVMs1xHfJ9MKpm1Qetmduo`, READY, promovida e confirmada em `https://cfo-alunos.vercel.app`. A publicação partiu de uma cópia isolada da versão anterior em produção, acrescida somente das 11 alterações desta entrega; os 837 arquivos publicados foram conferidos por caminho e hash. TypeScript e os 25 testes focados também passaram nessa cópia. Na sessão da Coordenação, a prévia GBM 24h ↔ guarda-vida 8h exibiu corretamente os destinos, o término no dia seguinte e os ajustes de −16h/+16h. A seleção de teste foi limpa sem enviar pedido: nenhuma permuta, participação ou carga real foi alterada durante a verificação.

## Entrega em produção de 05/10/2026 — conferência e homologação

- [x] Abrir a avaliação pendente diretamente pela lista de cadetes; preencher oficial/telefone e concluir liberação e horas em uma confirmação, preservando análise de exceções e histórico.
- [x] Aplicar a migration `20261005213757_internship_review_and_homologate.sql` e publicar o código atualizado em `cfo-alunos.vercel.app`.
- [x] Destacar local, carga, tipo de serviço, viatura, horários e oficial nos formulários; disponibilizar aos cadetes a escolha por nome e telefone dos contatos confirmados, com atualização automática após conferência.

Fluxo, permissões e verificações: [Conferência e homologação](ESTAGIO_CONFERENCIA_HOMOLOGACAO.md).

## Registro de 03/10/2026 — remanejamento eleitoral conjunto

- [x] Aplicar quatro alterações aprovadas para 03–04/10, em transação única, sem impedimentos novos e preservando o descanso mínimo; resolver os três pedidos pendentes e retificar os quatro PDFs afetados.
- [ ] Criar proposta de remanejamento conjunto com validação do estado final, prévia das folgas e efeito na carga de cada cadete.
- [ ] Separar explicitamente substituição logística de troca com impedimento; oferecer encerramento rastreável de pedido substituído por solução conjunta.
- [ ] Registrar tentativas recusadas e apresentar o bloqueio específico; não confundir pedido salvo com mudança efetivada.
- [ ] Incluir referência logística confirmada, sem presumir local de votação pelo endereço, e facilitar a retificação dos PDFs afetados.

Decisão, evidências e saldo de carga de Juliana/Carolina: [Remanejamento eleitoral de 03/10](ESTAGIO_REMANEJAMENTO_ELEITORAL_2026_10_03.md).

## Entrega de 01/10/2026 — diário, mural e insígnias

- [x] Disponibilizar Mural da turma e Quadro da turma para todas as contas ativas de Coordenação, com as mesmas visualizações usadas pelos cadetes.
- [x] Preservar filtros de registros salvos, moderação e restrições de acesso; mural/quadro contam somente relatos compartilhados e visíveis.
- [x] Acrescentar dez insígnias: trem de socorro, incêndio em residência, salvamento veicular, altura, espaço confinado, inundação, busca e salvamento, resgate de animal, incêndio em vegetação e em veículo.
- [x] Disponibilizar seis categorias específicas novas no formulário; insígnias são calculadas a partir de relatos salvos, sem rascunhos, pontos ou efeito na carga de estágio. Tipos antigos genéricos não presumem residência ou resgate veicular.

A migration `0131_internship_diary_rescue_badges.sql` amplia apenas a lista permitida de categorias, mantendo o máximo de seis por relato. Deve ser aplicada antes da publicação do formulário atualizado. As insígnias também entram no PDF pessoal existente.

## Entrega de 01/10/2026 — experiência mobile

- [x] Retirar recarga automática ao reconectar; restaurar rota/aba/rolagem com isolamento por conta.
- [x] Reduzir precache, usar fallback offline estático e restringir cache a assets públicos.
- [x] Paralelizar consultas de sessão, transmitir contadores por Suspense e consultar fichas por aba.
- [x] Acrescentar testes de ciclo de vida e Playwright em build de produção.
- [ ] Homologar retomada/descarte em Android/iPhone reais após publicação; medir LCP/INP/TTFB.

Diagnóstico, comparação PWA/APK, código e roteiro: [Otimização mobile](OTIMIZACAO_MOBILE_PWA.md).

## Entrega de 25/09/2026 — rodízio, etapa 1

- [x] Elevar o descanso na prioridade, com teto comparativo de 72h.
- [x] Revisar e publicar a prioridade em 09/10/2026: menor carga curricular homologada mais reservas antes dos desempates de descanso e fins de semana. Implantação READY e prévia autenticada conferida. Ver `ESTAGIO_DIRETRIZ_EQUIDADE_2026_10_09.md`.
- [x] Equilibrar fins de semana comprometidos, consecutivos e horas nesses dias.
- [x] Limitar a três ocorrências de descanso de 24h em qualquer janela móvel de 28 dias, também no banco.
- [x] Mostrar os critérios nas sugestões de estágio e permanência.
- [x] Etapa 2: procurar combinações alternativas antes de deixar vagas vazias na montagem diária/semanal, preservando escolhas manuais.
- [x] Etapa 3: substituição durante o plantão com períodos individualizados, validação e auditoria.
- [x] Etapa 4: versões e identificação de retificações dos PDFs — [detalhes](ESTAGIO_RETIFICACOES_PDF.md).
- [x] Etapa 5: cadastro simples de instruções e revalidação após mudanças — [detalhes](ESTAGIO_INSTRUCOES.md).
- [x] Etapa 6: permanência em sobreaviso de instrução e ajuste de horários de GV, preservando uniforme e descanso — [detalhes](ESTAGIO_SOBREAVISO_E_HORARIOS_GV.md).

Regras, escopo e sequência das melhorias: [Rodízio e descanso](ESTAGIO_RODIZIO_DESCANSO.md).

## Entrega de 23/09/2026 — cinco etapas do estágio

Implementados fluxo validado, fila de pendências, relatórios individuais e termo de carga, permanência de 2 a 4 cadetes e rodízio conjunto. Consulte [funcionalidades, permissões e verificações](ESTAGIO_CINCO_ETAPAS.md).

Decisões de 24/09/2026: Permanência inicia com horário padrão de 06h–18h, ajustável para exceções; Ian Lima, como administrador ativo do estágio, também pode publicar, alterar e cancelar Permanência. QTS, saúde e calendário ficam para depois.

## Prioridades registradas em 23/09/2026 — estágio e permanência

**Registro original: requisitos atendidos pela entrega das cinco etapas acima.** Detalhamento e critérios de aceite na [próxima etapa do plano de estágio](PLANO_MODULO_CONTROLE_ESTAGIO.md#próxima-etapa-registrada-em-23092026--escala-operacional-e-permanência).

1. [x] **PDF operacional da escala:** número e nome do cadete, data/hora de início e término, local, tipo de serviço, uniforme e carga de estágio já cumprida/homologada. Disponível em `/coordenacao/estagio/agenda` e `/api/estagio/escala`.
2. [x] **Escalas na tela inicial:** serviços publicados dos próximos sete dias, lidos diretamente dos registros de estágio nos painéis de cadete, Coordenação, Instrutor e Secretaria, sem importar PDF.
3. [x] **Planejamento da permanência:** Aluno de Dia e Apoios 1, 2 e 3, com composição configurável de 2 a 4 cadetes no total por serviço, conforme interpretação registrada no plano.
4. [x] **Balanceamento conjunto:** cruzar estágio e permanência nos dois sentidos; considerar horários, dias de serviço, carga comprometida e descanso nas sugestões e na publicação. Manter a carga curricular de estágio separada das horas de permanência.

Planejamento da permanência implementado com uniforme e horários preenchidos inicialmente como 06h–18h. Novos pesos ou regras de descanso adicionais dependem de decisão posterior. QTS, saúde e calendário permanecem para uma etapa posterior.

---

## Estado do Backlog

- `[x]` **Tarefa 1: Validar/Concluir Pré-Cadastro Oficial dos 30 Alunos** (CONCLUÍDO)
- `[x]` **Tarefa 2: Ajustar Nomenclatura de Pelotão para Fase do CFO** (CONCLUÍDO)
- `[x]` **Tarefa 3: Integrar Canga à Ficha do Aluno, Sem Tela Exclusiva** (CONCLUÍDO)
- `[x]` **Tarefa 4: Implementar Abas Pendentes: Logística e Veículo/CNH** (CONCLUÍDO)
- `[x]` **Tarefa 5: Implementar Checklist de Materiais (Enxoval)** (CONCLUÍDO)
- `[x]` **Tarefa 6: Implementar Relatórios Excel** (CONCLUÍDO)
- `[x]` **Tarefa 7: Implementar Histórico Visual/Auditoria** (CONCLUÍDO)
- `[x]` **Tarefa 8: Eliminar Dados Mocks/Locais e Integrar Dashboards Reais** (CONCLUÍDO)
- `[x]` **Tarefa 9: Implementar Hub Consolidado de Validações da Coordenação** (CONCLUÍDO)
- `[x]` **Tarefa 10: Padronizar Identificação Unificada (Nome — Número)** (CONCLUÍDO)
- `[x]` **Tarefa 11: Implementar Experiência Profissional e Fluxo de Naturalidade** (CONCLUÍDO)

---

### Novos Próximos Passos (Refinamento e Testes)

### 1. Validar e Executar Testes E2E (Playwright)
* **Objetivo**: Garantir que as interações do usuário estejam perfeitas através de testes de navegador automatizados.
* **Tarefas Técnicas**:
  * Executar a suite de testes atual usando `pnpm exec playwright test`.
  * Corrigir quaisquer seletores desalinhados após as atualizações de layout do Hub de Validações e Identificação Unificada.

### 2. Refinar a Barra de Progresso do Aluno
* **Objetivo**: Integrar a barra de progresso no Portal do Aluno com a lógica real de preenchimento de tabelas.
* **Tarefas Técnicas**:
  * Calcular a taxa de preenchimento lendo o estado das tabelas `student_contacts`, `student_addresses`, `student_logistics`, `vehicles` e `health_restrictions`.
  * Refletir dinamicamente a porcentagem no cabeçalho do painel do aluno.

### 3. Auditar Políticas de RLS em Larga Escala (CONCLUÍDO)
* **Objetivo**: Garantir conformidade rigorosa com a LGPD nos perfis de Aluno, Instrutor e Secretaria.
* **Status**: As validações confirmaram que a tabela `health_restrictions` e o bucket `student-documents` estão totalmente inacessíveis a perfis de Instrutores. A implementação atende 100% dos requisitos de Zero Trust.

### 4. Otimizar Service Worker (PWA)
* **Objetivo**: Assegurar suporte offline robusto para visualizações rápidas em dispositivos móveis.
* **Tarefas Técnicas**:
  * Testar o comportamento do `@serwist/next` com o modo offline do navegador.
  * Garantir cache local de listagens operacionais essenciais para os instrutores.
