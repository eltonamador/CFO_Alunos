# Clareza e análise de impacto das trocas — 20/10/2026

## Estado da entrega

**Publicada em produção em 20/10/2026**, após autorização expressa da Coordenação para aplicar a atualização do banco e publicar o aplicativo. Implantação `dpl_xk1htgGzFgVy5FDruBUEkH8y1uYB`, READY e PROMOTED, confirmada em [CFO Alunos](https://cfo-alunos.vercel.app/coordenacao/estagio/agenda#trocas-pendentes). Nenhum pedido real foi criado, efetivado, recusado ou homologado nesta entrega. Nenhuma escala publicada, participação ou homologação real foi alterada.

A Coordenação autorizou implementar o planejamento completo, incluindo alertas para Ian e para a Coordenação, preservando expressamente os pedidos pendentes e as escalas publicadas.

## Operação e datas

- **Substituição de um plantão:** identifica quem sai, quem entra, modalidade, local, início, término e carga. A saída não atribui outro serviço ao cadete. Os demais plantões permanecem como estão.
- **Permuta de dois plantões:** mostra o serviço atual e o destino de cada cadete, com as duas datas completas, inclusive quando o término ocorre no dia seguinte. Mantém a regra vigente de mesma modalidade e duração entre dias, e as combinações já admitidas no mesmo dia.
- **Impedimento:** mostra nominalmente o cadete alcançado e o intervalo inclusivo de dias inteiros. Começa apenas quando a substituição é confirmada; não é prazo para enviar ou aprovar o pedido. Se atingir outros serviços já publicados, estes aparecem como alerta e não são cancelados automaticamente. Substituições sem impedimento e permutas não criam esse bloqueio.
- O formulário de substituição abre uma janela própria, com rolagem, para a análise não ficar comprimida dentro da coluna de ações da agenda.

Nos exemplos consultados na agenda, J. Borges → Geovan em 25/10, na Fazendinha, e Caxias → Rivaldo em 23/10 eram substituições de um plantão. A nova apresentação explica a ausência de serviço de retorno; não transforma esses pedidos em permutas e não os executa.

## Mesma análise para os dois perfis

A análise é calculada na seleção e reapresentada na revisão dos pedidos pendentes. Ian usa a administração delegada; somente a Coordenação conserva a autoridade para homologar. Nenhuma análise numérica de notas é disponibilizada ao perfil delegado.

O painel apresenta:

- Horas homologadas, reservas ativas, acréscimo ou retirada e carga comprometida antes/depois dos envolvidos, além da comparação de todos os cadetes.
- Diferença entre a maior e a menor carga da turma. Há alerta específico quando o cadete com menor carga perde horas para alguém com maior carga, **mesmo sem alteração dos extremos da turma** — caso hipotético Rivaldo → Ariadne.
- Descansos anteriores/posteriores ao destino, menor descanso conhecido, máximo de intervalos exatos de 24h em 28 dias, ocupação e sequências de fins de semana e plantões com pernoite.
- Até cinco alternativas com menor carga e sem bloqueio identificado, sem escolher, alterar ou solicitar automaticamente nenhuma delas.

Comprometidas = homologadas + reservas ativas. Pedidos pendentes não acrescentam horas. Dia ao 1º Ano entra no descanso e na ocupação, sem crédito curricular. Homologações com zero encerram reservas. As duas confirmações da Coordenação de 09/10 são conciliadas por participação, sem duplicação quando existe homologação digital.

## Bloqueios, alertas e observações

| Categoria | Efeito |
| --- | --- |
| Bloqueio obrigatório | Impede envio/confirmação: sobreposição, descanso inferior a 24h, excesso de intervalos exatos em 28 dias, impedimento, indisponibilidade, aniversário, instrução QTS, proteção de serviço ABM sem horário, participação alterada/iniciada/encerrada/com execução ou outra solicitação pendente sobre o posto. |
| Alerta | Exige justificativa operacional de pelo menos 20 caracteres: piora de equidade, aumento da diferença de horas, perda da última oportunidade reservada em praia/AR quando ainda necessária, ou impedimento proposto alcançando outro serviço. |
| Observação | Explica compromissos próximos, aumento de fins de semana, pernoites ou descansos no piso permitido. Não substitui a validação obrigatória. |

A exceção já existente para a Coordenação decidir pedido de saúde durante um plantão permanece restrita à ação específica e à validação do banco. Não libera execução já registrada, serviço encerrado nem os demais bloqueios.

## Revalidação e persistência futura

As prévias são somente leitura. Todas as ações de substituição/permuta abrangidas recalculam o resultado antes de escrever, exigindo a identificação da análise exibida. Mudanças relevantes exigem nova conferência. Respostas atrasadas, reabertura do formulário e alteração dos envolvidos/período não reaproveitam autorização anterior. Falha em qualquer fonte necessária deixa a análise incompleta e bloqueia a confirmação.

A justificativa dos alertas acompanha o motivo operacional no histórico do pedido/alteração. Na homologação, a Coordenação registra sua própria justificativa. Justificativa não substitui o motivo obrigatório nem libera bloqueios. Os limites de tamanho são validados no servidor, sem truncamento silencioso.

Os cálculos usam o cliente autenticado e as consultas operacionais autorizadas. A nova função `internship_planning_pending_changes` retorna apenas IDs de pedidos e participações pendentes, inclusive o segundo posto da permuta e cancelamentos. O mesmo conjunto de conflitos fica disponível aos administradores autorizados, sem expor autoria, motivos privados, diagnósticos ou notas acadêmicas.

## Validação

- Suíte do módulo de estágio e página de permuta: **624 testes aprovados em 89 arquivos**. Após o ajuste visual, 43 testes focados foram repetidos; a suíte do formulário passou com **4 testes**, incluindo uma regressão adicional de fechamento/reabertura.
- TypeScript, lint dos arquivos desta entrega e compilação final de produção (`pnpm build`) aprovados. A compilação tem dois avisos preexistentes, fora do escopo, em `operacional/escala/page.tsx` e `HomologationForm.test.tsx`.
- `node scripts/test-internship-change-impact-db.mjs`: **15 verificações em PostgreSQL PGlite descartável**, incluindo permissões, escopo por programa, preservação dos dados pela migration, ausência de escrita na consulta e conservação da justificativa auditável.
- Conferência no navegador com dados fictícios, em largura de desktop e 390 pixels: nomes, datas, horas, alertas, justificativa obrigatória e distinção dos perfis. Nenhum formulário real foi enviado.

![Prévia local da análise com horas e nomes usados apenas como exemplo](evidencias/alertas-trocas-exemplo-2026-10-20.png)

O teste de banco usa `@electric-sql/pglite@0.3.10` instalado apenas em `/private/tmp/cfo-change-impact-runtime`, sem alterar as dependências do aplicativo. As funções operacionais de apoio são simuladas nesse teste; as consultas da nova migration e sua substituição de função são executadas no PostgreSQL descartável.

## Publicação e preservação dos registros

O conteúdo de `20261020191845_internship_change_impact_context.sql` foi aplicado primeiro no projeto `waspsdnnxbpdwnyeqtxb`, com nome `internship_change_impact_context` e versão remota **`20261020201704`**, atribuída pelo serviço de migrações. Essa é a execução já aplicada, não uma segunda migração a executar. Foram conferidos os privilégios: acesso anônimo negado, função pública invocadora e função interna com verificação de usuário e administração autorizada. O diagnóstico de segurança não apresentou novos apontamentos em relação à leitura anterior à entrega.

A publicação partiu de uma cópia exata dos 958 arquivos da versão então em produção (`dpl_A9rpbWZmkLxbiMZnJdHnJR3VEYkX`), acrescida somente dos 26 arquivos novos ou modificados desta entrega. Os **974 arquivos** enviados foram conferidos por caminho e SHA-1. A arquitetura de tipos gerados da produção foi preservada, acrescentando apenas o contrato do novo RPC no adaptador de tipos. As demais alterações locais do repositório não foram incluídas.

Na cópia isolada: **620 testes em 88 arquivos**, TypeScript e as **15 verificações PostgreSQL descartável** aprovados. A compilação remota concluiu sem erros de código/lint; conservou o aviso preexistente da plataforma sobre a faixa aberta da versão Node. A versão foi preparada sem promover o domínio, conferida com resposta HTTP 200 e depois promovida ao endereço principal.

A sessão autenticada da Coordenação confirmou os dois pedidos pendentes com suas datas e efeitos completos. J. Borges → Geovan continua sendo somente uma proposta para 25/10, das 10h às 18h. Caxias → Rivaldo continua sendo somente uma proposta para 23/10, às 18h, até 24/10, às 06h, com aviso de aumento da diferença de carga de 26h para 32h no estado consultado. Nenhuma decisão foi acionada.

Foi conferida também **somente na prévia** a hipótese Rivaldo → Ariadne em 21/10: Rivaldo passaria de 84h para 72h comprometidas, e Ariadne de 93h para 105h; o alerta identificou a transferência de horas de quem tem menos para quem tem mais e a diferença da turma passaria de 26h para 35h. O formulário foi fechado sem informar motivo, enviar pedido ou confirmar. O navegador não registrou erros ou avisos. O acesso delegado de Ian foi validado pelos testes de aplicação e banco; a conferência autenticada real usou somente a sessão da Coordenação.

As contagens e os hashes do conteúdo integral das **11 tabelas** de pedidos, escalas, participações, execuções, avaliações e impedimentos permaneceram idênticos antes da migração, depois dela e após a publicação/conferência visual. Entre eles: 317 plantões, 358 participações, 8 pedidos de troca (2 pendentes, 4 anteriormente homologados e 2 anteriormente recusados) e 3 impedimentos. [Evidência de preservação](evidencias/alertas-trocas-preservacao-2026-10-20.json).

![Pedidos pendentes com identificação de saída, entrada, datas e impedimento em produção](evidencias/alertas-trocas-producao-2026-10-20.png)

![Alerta de equidade no exemplo hipotético Rivaldo para Ariadne, somente prévia](evidencias/alertas-rivaldo-ariadne-previa-producao-2026-10-20.png)

Publicar o aplicativo não autoriza executar pedidos pendentes. Permanecem pendentes as decisões humanas e as escalas publicadas continuam vigentes.
