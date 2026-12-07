# Intervalo praia/GBM e busca de combinações — 16/10/2026

> Regra revogada por orientação definitiva de 16/10/2026: voltar ao mínimo de 24h, sem preferência específica de 48h e sem alterar escalas publicadas. O restante deste documento é histórico. [Regra definitiva](ESTAGIO_RETORNO_24H_SEM_REMANEJAMENTO.md).

**Publicado em 16/10/2026 após autorização expressa da Coordenação.** A orientação mais recente substitui a preferência anterior por uma restrição no gerador. Nenhuma escala, rascunho, homologação ou reserva foi gravada, alterada ou publicada nesta entrega.

## Regra

- Entre praia e GBM (USB ou AR), nos dois sentidos: **48 horas decorridas entre o término do primeiro serviço e o início do segundo**. 47h59 não atende; 48h exatas atende. Não é uma contagem de datas civis.
- GBM/GBM, praia/praia e intervalos com Dia ao 1º Ano mantêm as regras anteriores: mínimo de 24h, sem sobreposição e no máximo três descansos exatos de 24h em qualquer janela afetada de 28 dias.
- Considerar compromissos anteriores e posteriores, inclusive fora da semana, serviços realizados com horas homologadas e reservas da própria prévia. Cancelamentos sem crédito não criam bloqueio.
- Indisponibilidade, aniversário, QTS, impedimentos e demais bloqueios continuam obrigatórios. Prioridade de avaliação ou menor carga não libera intervalo inferior ao mínimo.
- A conferência ocorre nas sugestões diárias, na geração semanal/geral, na busca de vagas, nas escolhas manuais da prévia e nas trocas entre dois postos. Uma escolha manual inválida permanece identificada com o motivo; não é substituída silenciosamente.

## Busca de combinações

A primeira proposta continua reservando oportunidades de AR/praia para cadetes sem avaliação válida e sem outra oportunidade reservada. Dentro da fila, a seleção inicial usa a menor carga curricular homologada mais reservas e os desempates anteriores.

Depois de preencher as vagas, uma busca determinística compara redistribuições e trocas de postos automáticos. Aceita somente resultados completos que:

1. Preservem todas as escolhas manuais e serviços cadastrados.
2. Não reduzam, separadamente, a quantidade de cadetes prioritários atendidos em praia e em AR.
3. Reduzam a diferença entre a maior e a menor carga curricular projetada; em igualdade dessa diferença, reduzam a dispersão de horas.
4. Passem novamente pelas regras obrigatórias de descanso e disponibilidade, inclusive a frequência dos intervalos exatos de 24h.

A busca pode trocar quais cadetes da fila elegível recebem praia nesta semana. Quem continuar sem oportunidade permanece prioritário para a próxima geração. Horas de Dia ao 1º Ano não viram crédito curricular. As confirmações de homologação já conciliadas no contexto são preservadas.

O orçamento máximo é de 120.000 tentativas, com sequência reproduzível e sem dependência de Python, solver externo ou rede. O resultado é a melhor combinação válida encontrada dentro desse orçamento, não uma prova de ótimo global. Caso não encontre melhoria, conserva a proposta válida inicial. Propostas incompletas continuam usando a busca de preenchimento e os avisos anteriores; o intervalo mínimo não é relaxado para completar vagas.

A prévia informa o intervalo de 48h e, quando a busca melhora a distribuição, mostra os postos redistribuídos e a diferença de horas antes/depois. Trocas entre locais equivalentes são reduzidas quando possível, preservando horários, modalidade e elegibilidade.

## Validação do recorte de 19 a 25/10

Fonte: cópia local do contexto de planejamento já obtido em 16/10/2026. Não houve nova consulta de produção nem gravação no banco para esta validação. Alterações posteriores nos compromissos exigirão nova geração.

| Indicador | Resultado |
| --- | ---: |
| Cadetes | 30 |
| Postos válidos | 58 de 58 |
| Postos de GBM / praia | 48 / 10 |
| Cadetes prioritários atendidos em praia | 10 de 13 |
| Prioridade de Fernandes em AR | Atendida |
| Menor / maior carga curricular projetada | 92h / 105h |
| Diferença de horas | **13h** |
| Menor intervalo praia/GBM encontrado | 52h |
| Transições praia/GBM inferiores a 48h | 0 |
| Total curricular projetado | 2.969h |

A prévia anterior, com a preferência flexível, tinha diferença de 22h. Aplicar apenas o novo bloqueio à seleção sequencial resultava em 49h. A busca conjunta reduziu essa diferença para 13h. A interface compara a sugestão inicial **já sujeita às 48h** com a melhor combinação, portanto mostra 49h → 13h neste recorte.

O gerador procura uma nova combinação, não reproduz obrigatoriamente a simulação anterior de 12 trocas e diferença de 16h. Na execução validada, ficaram sem praia nesta semana Cristine, T. Santos e Carolina, que permanecem na fila prioritária. Fernandes recebeu AR em 23/10. Todos esses resultados são sugestões locais.

## Código e verificação

- `domain/transitionRest.ts`: identificação dos pares praia/GBM e motivos dos bloqueios anterior/posterior.
- `domain/rotation.ts`: regra compartilhada das sugestões; `weeklyPlanning.ts`: regra na busca de preenchimento e integração do equilíbrio.
- `domain/weeklyBalance.ts`: busca pura, sem persistência, preservando escolhas fixas e cobertura prioritária.
- Testes: limites 47h59/48h, ambos os sentidos, compromissos futuros e realizados, cancelamentos, regras dos outros serviços, bloqueio de troca manual, recuperação de vagas, limite de três descansos, orçamento/repetibilidade e cenário de 30 cadetes/58 postos. O cenário de regressão não contém nomes reais, identificadores de registros ou motivos sensíveis.
- Verificação final: **127 testes aprovados**, TypeScript sem erros e ESLint dos arquivos alterados sem erros.
- O contexto é comparado antes e depois para assegurar ausência de mutação. As transições da proposta são auditadas também por uma comparação independente dos horários.

Escopo técnico: gerador e validação da prévia. Não foram modificados gatilhos ou RPCs de persistência, nem aplicada migração de banco. Os fluxos de publicação continuam deliberados e a prévia geral permanece sem botão de publicação.

## Publicação e conferência em produção

- Implantação `dpl_GuNz2TdSz6t657TTvdV1mvWLGKaP`, READY e PROMOTED, confirmada em `https://cfo-alunos.vercel.app`. Base anterior: `dpl_8pmAdRrmqhsFeeEEjywuTCv2CBbp`.
- Cópia isolada com 929 arquivos verificados por caminho e SHA1: sete arquivos alterados e cinco novos, exclusivamente desta atualização. As demais alterações locais não foram incluídas. Os 127 testes e o TypeScript passaram também na cópia enviada; compilação Vercel concluída com os avisos de lint preexistentes.
- Antes da promoção, a autenticação existente do CLI permitiu conferir a página de entrada do aplicativo na implantação protegida, sem desativar a proteção. Depois da promoção, a prévia autenticada de 19–25/10 confirmou 58/58 vagas sem bloqueio, dez prioridades de praia, Fernandes em AR e cargas projetadas de 92h a 105h. A busca mostrou 49h → 13h; a carga cadastrada antes da proposta tinha diferença de 45h. O aviso de 48h está visível e não houve erro de console.
- A validação usou somente a prévia geral, sem persistência. Antes/depois: 258 plantões, hash `71b15bf9865aedaf51247919d464d759`; 295 participações, hash `4b7362a07572e3ef965c53ea6102cf99`. Nenhuma alteração nesses registros.
