# Plano futuro — notas e conceitos das avaliações de estágio

**Atualização de 15/10/2026:** o [Pacote 1](ESTAGIO_PONTUACAO_PACOTE_1.md) foi implantado com parâmetros fornecidos pela Coordenação: 120 notas de plantão e 24 pendências em 144 referências históricas internas. A consulta numérica é exclusiva da Coordenação, inclusive após conferência. A proposta abaixo é anterior à entrega; divulgação ao aluno, médias e nota final continuam fora do escopo e dependem dos próximos pacotes.

**Planejamento de 05/10/2026.** A Coordenação ainda definirá a tabela de pontos, pesos, faixas de conceito e regras de aplicação. Este documento não autoriza calcular, publicar ou alterar notas agora.

## Situação encontrada

A ficha digital guarda seis respostas gerais em `internship_evaluations.ratings`: pontualidade, segurança, materiais/técnica, equipe, postura e aprendizagem. A versão atual guarda também dois critérios técnicos conforme o serviço (USB, AR ou guarda-vidas) em `details.technicalRatings`. Cada critério aceita `reforco`, `esperado`, `acima` ou `nao_observado`. A resposta original, o tipo de serviço, a origem (digital ou papel), o estado e a versão da ficha já são registrados. Atualmente não há pontuação automática; liberar a avaliação ao cadete e homologar horas são atos distintos.

Consulta agregada à base vinculada em 05/10/2026: **51 fichas liberadas** e **20 respondidas aguardando revisão** têm os seis critérios gerais e os critérios técnicos da versão 2. Há **4 convites aguardando resposta** e **49 revogados**, sem seis respostas completas. A contagem de fichas físicas fora do sistema não pode ser inferida do banco; elas dependerão de transcrição e conferência antes de qualquer cálculo.

## Decisões que a Coordenação precisa formalizar

1. Escala de nota final, valor de cada uma das três respostas observadas em **cada** critério e eventual diferença entre serviços. Definir se critérios gerais e técnicos têm pesos distintos e como normalizar fichas com quantidades diferentes de itens.
2. Regra para `nao_observado`: exclusão do denominador, exigência de mínimo de itens observados e resultado quando não houver informação suficiente. Essa resposta não deve receber zero por inferência.
3. Faixas de cada conceito, inclusão dos limites, precisão e momento do arredondamento. Definir eventual regra especial para segurança, postura, ocorrência grave ou `reforco`; não presumir reprovação automática.
4. Quais fichas entram: somente liberadas, tratamento das devolvidas/revogadas, fichas substitutas, papel transcrito e registros incompletos. Definir qual versão prevalece quando há mais de uma ficha para o mesmo plantão.
5. Aplicação retroativa: se uma única política valerá para todo o CFO 2026.1 ou se haverá políticas por período/turma/modalidade; escolher a data de referência (plantão, resposta ou liberação). Definir também se haverá média ou conceito consolidado por cadete, com qual peso por ficha e como tratar serviços sem avaliação.
6. Quem pode revisar e publicar o resultado calculado; se o cadete verá nota e conceito junto da avaliação ou somente após uma liberação adicional. Definir efeito sobre relatórios/boletim acadêmico. A nota de estágio não deve alterar automaticamente horas homologadas ou notas de disciplinas.

## Solução prevista

**Política versionada.** Cadastrar uma versão imutável da regra aprovada, com fonte/ato, vigência, respostas e pontos por critério, pesos, regra de não observado, fórmula, arredondamento e faixas de conceitos. Mudanças futuras criam outra versão; não reescrevem resultados já publicados silenciosamente.

**Cálculo rastreável por ficha.** Um motor de domínio puro valida as respostas e produz o detalhe `critério → resposta → pontos/peso`, denominador aplicado, nota e conceito. Guardar resultado associado ao ID e à versão da avaliação, à versão da política e a uma impressão digital das respostas usadas. Resultado sem dados suficientes fica `pendente de conferência`, com motivo explícito; não gera nota fictícia. A Coordenação recebe prévia antes de publicar. Salvar o cálculo, publicação e eventual retificação com autoria, data, motivo e auditoria atômica; não modificar a resposta original do oficial.

**Passado, presente e futuro.** Fazer inventário das fichas digitais e das físicas transcritas; rodar simulação retroativa apenas das fichas elegíveis; confrontar amostras manualmente por serviço e por versão; publicar em lote controlado e repetível após aprovação da Coordenação. Para novas fichas, calcular quando a resposta estiver revisada/liberada, usando a política aplicável à data definida. Uma nova versão de política não recalcula o histórico sem uma decisão expressa e uma revisão registrada. PDFs e fichas antigas emitidas permanecem como evidência; eventual demonstrativo de nota será um documento adicional versionado.

**Consulta e proteção.** Mostrar na Coordenação nota, conceito, memória do cálculo, pendências e versão da regra; mostrar ao cadete somente resultados publicados de suas próprias fichas. Proteger por RLS/RPC com escopo de identidade e manter dados administrativos fora da resposta do aluno. Se houver média final por cadete, calculá-la separadamente das notas individuais, com a mesma rastreabilidade.

## Sequência quando os parâmetros chegarem

1. Registrar e homologar a matriz de pontuação com exemplos de borda: todas as opções, não observado, uma ficha antiga sem detalhes técnicos, diferentes modalidades e limites exatos dos conceitos.
2. Auditar integridade e elegibilidade do acervo; levantar fichas físicas pendentes de transcrição.
3. Implementar política versionada e motor de cálculo com testes de fórmula, precisão, retroatividade, versões e acesso por perfil.
4. Executar prévia em leitura, conferir amostras com a Coordenação e comparar quantidade de fichas antes/depois.
5. Publicar resultados autorizados com auditoria, liberar as telas/relatórios e verificar que avaliações originais e horas homologadas não mudaram.

**Critério de conclusão:** cada ficha elegível tem uma nota e um conceito reproduzíveis a partir das respostas e da política aprovada; toda ficha inelegível mostra o motivo; nenhum resultado é exposto ao cadete antes da publicação autorizada.
