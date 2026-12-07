# Trocas entre postos e motivos dos bloqueios — 10/10/2026

## Objetivo e uso

Permitir ajustar a distribuição dos nomes durante a confecção da escala, mesmo quando todos os cadetes elegíveis já ocupam outros postos da proposta. A sugestão automática continua priorizando a menor carga curricular comprometida: homologações mais reservas ativas, incluindo as escolhas da geração.

1. Gere a prévia normalmente.
2. No seletor de cadetes de um posto preenchido, escolha uma opção **Trocar com**. Ela identifica o cadete, o local, a data e o turno de origem.
3. O sistema verifica os dois destinos e o efeito sobre os demais serviços. Se a troca for permitida, os dois nomes são trocados juntos e os outros postos são mantidos.
4. Confira no próprio posto a carga de cada envolvido antes e depois, a diferença entre os dois e o alerta quando a escolha manual aumentar essa diferença.
5. Em **Ver horas e motivos dos bloqueios**, consulte todos os cadetes: horas homologadas, reservadas, comprometidas e motivos completos. O descanso antes e depois é informado quando existem serviços próximos.
6. Revise a proposta antes de publicar. A troca local não grava uma escala.

As opções de troca são tentativas sujeitas à verificação, inclusive no sentido inverso. Se um destino estiver impedido, ambos os nomes são mantidos e o aviso identifica o cadete, o posto, a data e os motivos encontrados. Um conflito com outro posto da própria prévia pode desaparecer na troca simultânea; conflitos com outros serviços continuam obrigatórios.

No formulário individual de guarda-vidas, escolher um cadete de outra praia também troca as duas posições simultaneamente. Os cinco postos desse formulário compartilham o intervalo consultado e as mesmas condições de elegibilidade.

## Regras preservadas

- Descanso mínimo de 24h antes e depois; limite de três intervalos de exatamente 24h em 28 dias; sobreposição; permanência ABM; aniversário; instruções e indisponibilidades fornecidas pela consulta.
- ABM orienta descanso e desempates, sem substituir a carga curricular na prioridade.
- Trocas manuais entre turnos de durações diferentes podem aumentar a diferença de horas. O sistema informa esse efeito; a Coordenação deve favorecer o menor saldo. A ordenação automática por menor carga permanece ativa.
- A troca mantém os demais postos, inclusive vagas vazias. Ao gerar novamente os mesmos postos, essa composição fica preservada como escolha manual e é reavaliada com os dados atualizados.
- Vagas pendentes não afetadas não impedem ajustar outros postos. Nenhum bloqueio novo nos demais serviços é aceito; propostas incompletas ou bloqueadas continuam sem poder ser publicadas.
- Fichas homologadas, créditos e escalas já publicadas não são alterados. A confirmação de T. Santos e Fredson permanece conforme a diretriz de 09/10, sem crédito duplicado.
- Permutas de escalas já publicadas continuam no fluxo existente de solicitação e homologação pela Coordenação. Esta melhoria trata da confecção da nova proposta.
- A publicação usa a ação de servidor existente, com autorização e revalidação das regras no banco.

## Implementação e verificação

- `domain/draftPostSwap.ts`: troca simultânea, preservação das outras escolhas, verificação de todos os postos e cálculo do efeito na carga dos envolvidos.
- `presentation/WeeklyPlanningForm.tsx`: troca no seletor existente, sem liberação prévia de posto ou confirmação adicional; aviso no posto editado.
- `presentation/CandidateAvailability.tsx` e `RotationSummary.tsx`: horas separadas e motivos legíveis.
- `presentation/PlanningForm.tsx`: troca direta entre praias no formulário individual.

Verificação local: 65 testes aprovados em cinco arquivos de domínio e formulários, cobrindo postos totalmente ocupados, destino inverso impedido, descanso antes e depois, permanência ABM, quarto intervalo mínimo, durações diferentes, preservação dos demais postos e geração posterior. TypeScript, ESLint dos arquivos alterados e `git diff --check` passaram. Conferência no navegador em prévia isolada com dados fictícios e publicação desativada; evidência em `/private/tmp/cfo-trocas-previa-20261010.png`.

## Publicação e conferência em produção

**Estado:** publicado em 10/10/2026, implantação `dpl_EhfBDMtmuDuoNZzj2qUpDEDSPK2a`, READY, promovida e confirmada no endereço principal [CFO Alunos](https://cfo-alunos.vercel.app/coordenacao/estagio).

- A cópia de publicação foi reconstruída por hash a partir dos 849 arquivos da versão anterior `dpl_3FokNParxMZzu8hp6sNUot1Qwxvb`. Dez arquivos de implementação, testes e orientação foram atualizados ou adicionados; os 853 arquivos enviados corresponderam integralmente à cópia validada.
- Os mesmos 65 testes e TypeScript passaram nessa cópia. A compilação de produção terminou com sucesso, a página de login respondeu HTTP 200 e o endereço principal confirmou a nova implantação após a promoção.
- A prévia autenticada de guarda-vidas de 11/10 preencheu os cinco postos com Freire, João, Ian Lima, Fernandes e Dias Junior. Uma única seleção trocou Freire e João entre Perpétuo Socorro e Curiaú, preservando os outros três postos. Como os dois turnos têm 8h, as cargas projetadas permaneceram 32h e 53h; a diferença permaneceu 21h.
- A lista de bloqueios mostrou Rivaldo impedido por serviço no aniversário e Carolina por descanso posterior inferior a 24h, com descanso posterior de 1h45. As horas homologadas e reservadas foram exibidas separadamente.
- A consulta inicial dos logs de erro da implantação não retornou ocorrências; o navegador também não registrou erros durante a conferência. Essa janela curta não substitui acompanhamento do uso real.
- Evidência: `/private/tmp/cfo-trocas-publicadas-20261010.png`. Manifestos e resultados de publicação: `/private/tmp/cfo-post-swap-release/evidence/`.

Nenhuma escala de cadetes foi gravada, nenhuma ficha homologada foi alterada e nenhum registro operacional foi modificado durante a publicação ou sua verificação. A prévia de teste foi encerrada.
