# Retorno à regra de 24h — 16/10/2026

Orientação definitiva da Coordenação nesta conversa: “Não mexa nas escalas já publicadas. Não dá para fazer troca agora depois que já publicou. [...] Então vamos voltar para a regra das 24 horas”.

## Regra vigente

- Descanso mínimo de **24 horas reais** entre o término de um serviço e o início do seguinte, nos dois sentidos e incluindo praia, USB, AR e Dia ao 1º Ano/Apoio.
- Retiradas a restrição e a preferência específica de 48h entre praia e GBM, tanto do ranking de candidatos quanto da busca conjunta de combinações. Intervalos de 24h a 47h59 não recebem penalização pela modalidade.
- Mantidos cobertura de avaliações em praia/AR, menor carga curricular homologada mais reservas, descanso geral como desempate, disponibilidade, ausência de sobreposição, aniversário, QTS e máximo de três descansos exatos de 24h em 28 dias.
- A busca continua preservando escolhas manuais e compromissos já cadastrados. O banco já tem o mínimo de 24h e seus gatilhos; não é necessária migration.

## Escalas preservadas

**Nenhuma escala publicada pode ser alterada por esta entrega.** A proposta anterior de Geovan assumir o USB de T. Santos e Sabrina assumir o Apoio de Carolina foi descartada expressamente. Não executar as substituições e não publicar novos serviços nesta conferência.

O documento da proposta anterior fica somente como histórico, com aviso de descarte no início. A orientação foi registrada também no AGENTS.md e no backlog para impedir execução em continuidade futura.

## Conferência

109 testes direcionados passaram na cópia isolada da atualização, além de TypeScript e ESLint. Incluem o piso 23h59/24h, intervalos inferiores a 48h sem tratamento especial, não redistribuição por modalidade em igualdade de carga, escolhas manuais, trocas da prévia, frequência de descansos, permissões e preservação do contexto.

A cópia de publicação parte da implantação `dpl_AiF8qGvRAQofaskiUsApYdnxvXU2`, alterando somente nove arquivos de regra, textos e testes. Não inclui as demais alterações locais do repositório. Nenhuma migração ou comando de gravação de escalas é executado.

Com os compromissos preservados, a conferência autenticada de produção após a atualização confirmou três cadetes para 17/10, 10h–18h: Caxias em Perpétuo Socorro, João em Curiaú e Samilo em Cidade Nova. Araxá e Fazendinha permanecem pendentes, e publicar fica desabilitado. Retirar a preferência de 48h não libera quem tem sobreposição, indisponibilidade ou intervalo inferior a 24h. Não apresentar a combinação histórica de cinco como executável sem remanejamento.

## Entrega e preservação dos registros

Implantação `dpl_JBWjXSf3ugN9fuB4RvjD2iqUVcyu`, READY e PROMOTED em `https://cfo-alunos.vercel.app`. A página de entrada respondeu HTTP 200 antes da promoção, com a autenticação Vercel existente. A conferência autenticada confirmou o texto de 24h sem preferência de 48h. Nenhuma escala ou substituição foi gravada.

Os registros inteiros das quatro tabelas permaneceram idênticos antes e depois: 263 plantões (`09fbe0de5cecec16fd4e004d8287bcf2`), 302 participações de estágio (`e942ba17b814440cc005b9f7e3d8d716`), 181 participações de permanência (`3ce5255269b79283dec9b10b9cab0f76`) e 36 serviços de permanência (`94f14f04e2f4ab7d3302b7393a36af1f`). Evidências em `output/validacoes/restauracao-24h-{conferencia,integridade,release}.json` e `restauracao-24h-producao.jpg`.
