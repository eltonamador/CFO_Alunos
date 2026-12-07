# Descanso e proposta para praia de 17/10/2026

> **PROPOSTA DESCARTADA pela Coordenação em 16/10/2026. Não executar as substituições descritas abaixo.** Orientação posterior: manter todas as escalas publicadas intactas e voltar à regra de 24h, sem preferência específica de 48h. Este documento é apenas histórico; ver [regra definitiva](ESTAGIO_RETORNO_24H_SEM_REMANEJAMENTO.md).

Orientação da Coordenação em 16/10/2026: “deixe 48h como preferência e 24h como mínimo. Busque um remanejamento para completar os cinco cadetes na praia de 17/10 e mostre o que precisaria mudar, sem alterar nem publicar escalas ainda.”

## Regra do gerador

- Mínimo obrigatório de **24 horas reais**, anteriores e posteriores, para todos os serviços. Sem sobreposição; disponibilidade, aniversário, QTS, impedimentos e limite de três descansos exatos de 24h em 28 dias continuam obrigatórios.
- Entre praia e USB/AR, nos dois sentidos, **48h são preferência de desempate**. Não impedem uma escolha de 24h ou mais e não superam a prioridade por avaliação nem a menor carga curricular homologada mais reservas.
- Na busca conjunta, preservar cobertura prioritária e escolhas manuais; reduzir primeiro a diferença de horas. Em igualdade dessa diferença, preferir menos transições praia/GBM entre 24h e 48h e, depois, menor dispersão de horas.
- As transições duplicadas entre histórico e reservas contam uma vez. A regra vale para sugestões, seleção manual, trocas da prévia e busca conjunta. O banco já exige 24h e mantém seus gatilhos; nenhuma migration foi necessária.
- A autorização pontual de 28h de Hamilton em 18/10 fica preservada no payload histórico. Novas prévias e publicações usam a regra geral, sem recriar aquela exceção ou dispensar bloqueios.

## Proposta recomendada — não executada

Praia de **17/10, 10h–18h**: **Carolina, T. Santos, Caxias, João e Samilo**. Distribuição sugerida, preservando os três nomes já obtidos na prévia atual: Caxias em Perpétuo Socorro; João em Curiaú; Samilo em Cidade Nova; Carolina em Araxá; T. Santos em Fazendinha. São sugestões, não seleções gravadas no aplicativo.

Para liberar Carolina e T. Santos, seria necessário substituir dois nomes em compromissos futuros já publicados:

| Serviço | Atual | Proposto | Descanso do substituto antes / depois |
| --- | --- | --- | --- |
| USB, 1º GBM, 18/10, 07h45–19h45 | T. Santos | **Geovan** | **25h45** / sem próximo compromisso cadastrado |
| Apoio ao Dia ao 1º Ano, 18/10 às 06h até 19/10 às 06h | Carolina | **Sabrina** | **24h** / sem próximo compromisso cadastrado |

Participações de origem: USB `537bedfb-3ad6-413c-bde6-ab8264220780`; Apoio `08f797ce-78ee-4149-9da3-b194dfb1d215`. Não são trocas de datas passadas ou serviços em andamento. Não há cancelamento de posto: Geovan e Sabrina cobrem integralmente os respectivos horários.

Sabrina não tem outra reserva de Apoio em outubro no contexto consultado. A proposta leva seu máximo de descansos exatos de 24h para **um**, dentro do limite de três. Seu Apoio de 24h permanece separado do crédito curricular.

| Praia de 17/10 | Descanso anterior | Posterior |
| --- | ---: | ---: |
| Carolina | 28h | Sem próximo compromisso cadastrado após a substituição |
| T. Santos | 28h | Sem próximo compromisso cadastrado após a substituição |
| Caxias | 28h | 25h45 |
| João | 52h | 25h45 |
| Samilo | 28h | 25h45 |

Carolina e T. Santos estão na fila sem avaliação válida de praia e sem outra oportunidade publicada nessa modalidade. A proposta atende ambos. A prioridade operacional de Fernandes em AR permanece disponível para as próximas escalas, sem alteração dos seus compromissos. Os cinco postos publicados de praia de 18/10, inclusive Hamilton, são preservados.

## Efeito nas horas — somente projeção

População: os 30 cadetes. Base: horas homologadas mais reservas publicadas de todas as datas; não é uma média ou projeção exclusiva de 19–25/10.

| Cadete afetado | Carga curricular atual | Após as duas substituições e a praia de 17/10 |
| --- | ---: | ---: |
| Carolina | 48h | 56h |
| T. Santos | 72h | 68h |
| Caxias | 66h | 74h |
| João | 78h | 86h |
| Samilo | 81h | 89h |
| Geovan | 69h | 81h |
| Sabrina | 69h | 69h, com 24h de Apoio separadas |

- Menor/maior carga: **48h–101h → 56h–101h**. Diferença: **53h → 45h**.
- Total curricular comprometido: **2.281h → 2.321h**. O acréscimo de 40h vem dos cinco postos de praia; a substituição do USB não altera o total e o Apoio não concede crédito curricular.
- Nenhuma hora homologada é alterada. Os números são o efeito da proposta, não reservas gravadas ou horas cumpridas.

A busca enumerou 30 substituições individuais capazes de liberar um cadete e encontrou 126 combinações válidas de duas substituições que completam a praia. A recomendação prioriza mais cadetes sem avaliação de praia, menor diferença curricular e menor repetição de Apoio/descansos exatos. É uma busca local de substituições individuais, não prova de ótimo de todos os remanejamentos possíveis.

Alternativa mantendo o Apoio intacto: Geovan substituiria Sales no USB do 2º GBM de 18/10, e Gleiton substituiria T. Santos no USB do 1º GBM no mesmo horário. Praia de 17/10: T. Santos, Caxias, Sales, João e Samilo. Atende uma prioridade de praia e mantém diferença de 53h; a proposta principal atende duas e reduz para 45h.

## Verificação e limites

- Fontes de produção consultadas em 16/10/2026, aproximadamente 21h de Belém: participações publicadas, serviços ABM com horários, indisponibilidades, impedimentos, QTS, horas homologadas/reservas e o classificador canônico de cobertura. Não há QTS ativo ou impedimento cadastrado cruzando 17–19/10 no recorte consultado. Novos registros exigem reconferência.
- O simulador é local e não possui cliente Supabase ou chamada de publicação. A consulta SQL independente usa CTEs, sem INSERT, UPDATE ou DELETE: sete serviços auditados; cinco postos novos; zero sobreposições ou intervalos inferiores a 24h; mínimo geral 24h; mínimo praia/GBM 25h45; máximo de um descanso exato de 24h nos cadetes afetados; cinco praias de 18/10 preservadas.
- 109 testes direcionados passaram na cópia isolada de publicação; TypeScript e ESLint dos arquivos alterados passaram. Incluem 23h59/24h e 47h59/48h nos dois sentidos, preferência sem superar carga/cobertura, preenchimento, trocas, frequência, escolhas fixas, não mutação, permissões e erro do servidor.
- A revisão dos formulários seguiu o checklist de boas práticas React: alterações textuais, sem novos efeitos, requisições, bibliotecas ou mudanças de acessibilidade.
- Evidências em `output/validacoes/praia-17-remanejamento-{contexto,simulacao,auditoria}.json`, consulta `.sql`, cobertura operacional e manifesto dos 14 arquivos da atualização. A comparação contém todos os 30 cadetes.

**Nenhuma substituição, escala, reserva, homologação ou nota foi gravada nesta análise.** A publicação do código do gerador é separada da publicação de escalas. Antes de executar a proposta, a Coordenação precisa confirmar as duas substituições e os cinco nomes, e o sistema deve revalidar o contexto atual e emitir as retificações pertinentes.

## Atualização disponibilizada no aplicativo

Implantação `dpl_AiF8qGvRAQofaskiUsApYdnxvXU2`, READY e PROMOTED no domínio principal, baseada em `dpl_9K4giepjGRrv96JuJMSfpFJHdPJB`. Somente os 14 arquivos relacionados à regra e seus testes foram alterados na cópia isolada. A revisão dos 109 testes e TypeScript passou também nessa cópia; build remoto concluído em 1m57, com dois avisos de lint preexistentes. A página de entrada da implantação respondeu HTTP 200 antes da promoção, usando autenticação Vercel sem alterar a proteção.

A prévia autenticada de produção para 17/10 mostrou o texto de 24h mínimas e 48h preferenciais, três cadetes válidos (Caxias, João e Samilo), duas vagas pendentes e publicação desabilitada. Carolina e T. Santos continuam bloqueados até eventual execução das substituições propostas. Nenhum erro de console foi observado nessa conferência. Captura: `output/validacoes/praia-17-gerador-24h.jpg`; resultado: `praia-17-conferencia-producao.json`.

As quatro tabelas permaneceram iguais antes/depois da publicação do código e da conferência: 263 plantões (`09fbe0de5cecec16fd4e004d8287bcf2`), 302 participações de estágio (`e942ba17b814440cc005b9f7e3d8d716`), 181 participações de permanência (`3ce5255269b79283dec9b10b9cab0f76`) e 36 serviços de permanência (`94f14f04e2f4ab7d3302b7393a36af1f`). A conferência dos hashes cobre os registros inteiros, não apenas seus totais.
