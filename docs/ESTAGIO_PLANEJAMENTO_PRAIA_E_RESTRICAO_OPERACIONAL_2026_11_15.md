# Planejamento: praia, atualização da prévia e restrição operacional — 15/11/2026

## Determinações e alcance

A Coordenação autorizou a projeção de 9h para praias integrais futuras e o bloqueio de publicação de prévias desatualizadas. Confirmou também manter J. Borges prioritária em praia e temporariamente sem novas designações de USB, AR ou outro serviço de GBM. A configuração é específica do programa CFO 2026.1; o algoritmo não contém nomes ou IDs fixos de cadetes.

A determinação operacional não cria crédito, nota, escala, remanejamento ou dispensa. Pontos e escalas já publicadas, inclusive o serviço de hoje, são preservados. O motivo clínico não integra o contexto enviado ao escalante. A Coordenação pode encerrar a regra com justificativa auditada; não foi presumida uma data de liberação.

## Projeção e descanso

Para serviço futuro de guarda-vidas com oito horas operacionais, a autorização vigente acrescenta 30min de mobilização e 30min de desmobilização na projeção curricular. Os horários operacionais permanecem intactos. Uma janela reduzida, serviço em andamento/passado, relato de exceção ou instrução conflitante não permite presumir a hora integral adicional. Uma decisão homologada, inclusive zero ou parcial, sempre prevalece sobre a projeção.

Fila, reservas, balanceamento e tabela geral usam o mesmo crédito projetado. A prioridade operacional antecede cobertura de avaliações e horas, após todos os bloqueios obrigatórios. Uma vaga automática prioritária não é removida pelo balanceamento; escolhas manuais válidas continuam deliberadas e visíveis. Descanso mínimo de 24h e limite de três descansos exatos em 28 dias permanecem.

Com o prazo atual de 13/12 e apenas praias nos fins de semana, há no máximo quatro novas oportunidades semanais para J. Borges, totalizando 36h. Sábado às 18h até domingo às 10h oferece somente 16h de descanso; não se prometem dois serviços no mesmo fim de semana. Seu saldo de 132h chegaria a 168h, mais o crédito parcial de hoje após apuração. Isso exige acompanhamento e atividades compatíveis expressamente autorizadas ou revisão formal do prazo; não autoriza crédito fictício ou enquadramento genérico em Liderança.

## Prévia atualizada e publicação atômica

O carregamento confere a assinatura dos dados antes e depois das consultas. A publicação exige a mesma assinatura no banco, cobrindo carga homologada, reservas, CFSD conciliado, escalas, compromissos ABM, indisponibilidades, QTS, catálogo, janelas de praia, restrições e cobertura de modalidades. Mudança exige gerar a prévia novamente. A assinatura é opaca; não transmite motivos clínicos ou notas ao escalante.

A conferência e a publicação usam bloqueio transacional. Alterações dos dados relevantes usam bloqueio compartilhado e, durante a curta publicação exclusiva, retornam tentativa novamente, evitando ordem inversa de bloqueios. Pontos não recebem esse bloqueio. A API antiga de publicação semanal deixa de ser acessível diretamente; o novo invólucro preserva a função e as guardas originais. Uma repetição de publicação já concluída retorna seu resultado sem duplicar compromissos, mesmo se o estado tiver mudado depois.

## Hoje, 15/11

No primeiro retrato de 14h51, os onze cadetes diurnos tinham entrada pós-prova e nenhum tinha saída. J. Borges registrou entrada às 13h27min39s. A prova do QTS ocupava 09h30–12h; a apresentação às 08h foi informada pela Coordenação. O cumprimento parcial deve ser apurado pelas saídas e eventual ordem/relato. Esta entrega não homologa horas de hoje e não aplica nove horas por presunção.

## Validação

- 755 testes do módulo em 109 arquivos aprovados na cópia isolada baseada exatamente na produção anterior.
- 45 verificações em PostgreSQL descartável: restrição, praia permitida, bloqueio de GBM, encerramento auditado, RLS, assinatura antiga, idempotência, reversão integral de lote inválido e preservação das fichas.
- TypeScript e ESLint conferidos. A versão de produção usa o contrato de tipos gerado já publicado, com apenas as novas funções acrescentadas; alterações locais alheias não integram a entrega.
- Evidência final, migração, implantação e preservação: `docs/evidencias/planejamento-praia-restricao-2026-11-15.json` (preenchida após a conferência em produção).

## Ativação e conferência concluídas

Migração remota `20261115182838`, fonte local `20261115175633_internship_planning_projection_freshness.sql`. Aplicativo `dpl_UME1iVVfzW5b198Nuip1UcZZhm7p`, READY e promovido no domínio principal, Node 24. Os 1.046 arquivos de origem publicados coincidem por hash com a cópia isolada. Registro operacional `606ae969-d177-40cd-b6f5-bbe91be481d9`, requisição `1df255ec-6879-407e-959b-69a13f04ca89`: ativo desde 15/11, sem término presumido, origem na Coordenação autenticada e um evento de auditoria. Não repetir o cadastro.

Na sessão da Coordenação, a prévia geral de 16–22/11 preencheu 58/58 vagas e sugeriu J. Borges no Perpétuo Socorro em 21/11, com 8h operacionais e 9h curriculares projetadas. As opções diretas de GBM para ela ficaram bloqueadas. A amplitude de carga passou de 47h30 a 49h nesta proposta: a restrição limita a aproximação de seu saldo e não foi relaxada para reduzir a diferença. Nenhuma escala foi publicada. A prévia manteve a reserva nominal de 8h do serviço em andamento de hoje; ela não é homologação nem confirmação de duração integral.

Antes da ativação e após a geração da prévia, as 26 tabelas/visões acompanhadas permaneceram iguais por hash, assim como os saldos dos 30 cadetes e as definições de seis funções anteriores de guarda/publicação/homologação. O livro oficial conserva 400 participações, zero duplicidade e 4.740h48. Zero fichas ou escalas novas. Na consulta das 15h28, os onze serviços diurnos ainda tinham entrada sem saída. A varredura de erros da implantação, com janela dos últimos 15 minutos, não retornou registros de erro.

A revisão automática bloqueou a tentativa de testar a assinatura antiga pela API de publicação em produção, por risco de efeitos persistentes. Essa chamada não foi executada nem contornada. A rejeição por assinatura antiga, a idempotência e a reversão atômica foram validadas no banco descartável. A conferência em produção usou consultas e a prévia geral de leitura.

O analisador manteve as seis categorias de avisos anteriores. A categoria genérica de funções com privilégio de definição acessíveis a autenticados passou de 155 a 156: as duas APIs novas e protegidas substituem o acesso direto à antiga publicação semanal. Sem novas permissões anônimas, caminhos de pesquisa mutáveis ou tabelas sem política de RLS nesta entrega. A mudança esperada está discriminada na evidência.

## Reversão

A regra temporária pode ser encerrada pela função `internship_end_modality_limit`, exclusiva da Coordenação, sem alterar escalas ou horas. Para reversão de aplicativo, preferir correção compatível: a versão anterior não envia assinatura e a API semanal antiga está deliberadamente fechada. Não reabrir essa API nem remover a restrição sem determinação da Coordenação. Não repetir lotes de horas de praia, CFSD ou 18/10.
