# Geração por intervalo — 19/10/2026

A Coordenação solicitou permitir que Ian gere 20–25/10 de uma vez, excluindo 19/10 das novas propostas e preservando as escalas publicadas. O formulário compartilhado de GBM, praia e prévia geral agora oferece **Período → Intervalo de datas**, com **Data inicial** e **Data final**.

O intervalo deve estar dentro da mesma semana civil, de segunda-feira a domingo, e dentro do programa de estágio. As datas se referem ao início de cada plantão: serviços noturnos iniciados no dia final podem terminar no dia seguinte. Os modos Um dia e Semana inteira permanecem disponíveis; a prévia geral mantém somente semana ou intervalo.

O domínio `planningDateRange.ts` valida o recorte e filtra apenas as novas vagas e os avisos de praia do período. Todo o histórico de participações, serviços já cadastrados, compromissos anteriores/posteriores, QTS e demais impedimentos permanece no contexto para descanso, cobertura prioritária e equilíbrio de horas. A distribuição ocorre depois desse recorte, sem reservar postos de 19/10 na proposta de 20–25/10.

As Server Actions validam as datas e rejeitam qualquer linha de publicação fora do intervalo. Mantêm a autorização de Coordenação ou administrador ativo do estágio, inclusive aluno delegado como Ian, e o cliente autenticado sujeito a RLS. A publicação usa a mesma chamada atômica existente, com a segunda-feira como referência e somente as linhas selecionadas; não houve alteração de RPC, política ou migração. Os links de PDF apresentados após publicação usam o intervalo escolhido. Alterar início, fim ou período invalida a prévia anterior.

A prévia geral continua sem botão de publicação e sem gerar novos serviços do Dia ao 1º Ano. A publicação de novas escalas continua sendo ação deliberada de Ian ou da Coordenação nas opções específicas.

## Verificação e entrega

- 72 testes aprovados: intervalo (10), formulário (17), Server Actions (16), contexto com preservação de serviços cadastrados (7), planejamento (20) e prévia geral (2).
- TypeScript, lint dos arquivos alterados e compilação de produção aprovados.
- Testes incluem 20–25/10 sem dia 19, manutenção do descanso em relação a serviços de 19/10, recusa de datas inválidas ou de outra semana, invalidação da prévia, PDFs do recorte e autorização de aluno delegado. A publicação é simulada nos testes; nenhuma escala real foi gravada.
- Fonte isolada em `/private/tmp/cfo-intervalo-release-20261019`, copiada da fonte exata de `dpl_7bVxtc41cKA49BYRgjaCBDRKE78c`. Somente três arquivos de aplicação e três de testes diferem da base. As demais mudanças locais do repositório não foram incluídas.
- Implantação **`dpl_4zVR6gE27TqsgLHaGNSwc8E2MMwu`**, READY e promovida para **https://cfo-alunos.vercel.app**. URL da versão: https://cfo-alunos-etugyooeu-eltonamadors-projects.vercel.app.

Na sessão autenticada da Coordenação, a prévia GBM de 20–25/10, com os oito turnos usuais e os três GBMs, gerou **42 postos preenchidos**, todos entre 20 e 25/10, com o botão Publicar escala habilitado. A prévia geral gerou **52/52 vagas sem bloqueios**, sendo 42 GBM e 10 praia; diferença projetada de carga de 48h para 24h. Nenhum posto novo de 19/10, nenhum erro de console nas duas telas e nenhum botão de publicação na prévia geral. A sessão de Ian não foi personificada; a autorização de aluno delegado foi coberta por testes e sua delegação ativa já havia sido conferida no diagnóstico anterior.

Foram feitas somente consultas e prévias. Antes e depois da implantação e da conferência, as contagens e os hashes completos permaneceram idênticos:

| Tabela | Registros | MD5 antes e depois |
| --- | ---: | --- |
| internship_shifts | 268 | 4c5c033541009c223f3f4b21d71e0784 |
| internship_assignments | 309 | bdf4029caffdccb19a72ce40d9174d2e |
| internship_execution_records | 204 | 359f8f237c9cfb7d760eb881d17d0e1c |
| internship_evaluations | 250 | d00c38a1d178fde632728f8462af2657 |

Evidências privadas em `output/validacoes/`: `intervalo-20-25-antes.json`, `intervalo-20-25-depois.json`, `intervalo-20-25-previas.json`, `previa-intervalo-gbm-20-25.txt`, `previa-intervalo-geral-20-25.txt` e `gerador-intervalo-20-25.png`.
