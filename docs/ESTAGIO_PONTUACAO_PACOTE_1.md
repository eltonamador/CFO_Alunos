# Atualização — ficha v3 e arredondamento (16/10/2026)

Os ajustes de I=0, fundamentação de R/I e arredondamento foram publicados em nova versão, preservando os cálculos e decisões anteriores. Estado atual e evidências: [Ficha v3 e arredondamento](ESTAGIO_FICHA_ANEXO_IV_V3.md). As seções seguintes registram a implantação anterior e suas simulações; suas contagens são históricas.

# Atualização — homologação interna automática (15/10/2026)

A Coordenação autorizou homologar internamente as conversões compatíveis atuais e futuras, com revisão por exceção. Confirmou que apresentará o registro ao cadete quando houver questionamento: não há publicação no portal do aluno.

- Simulação real antes da ativação: 144 conversões compatíveis, 0 pendências, 0 decisões manuais e 0 avaliações liberadas ainda não convertidas. Os 24 históricos mantêm exclusivamente o bloco comum, peso de 100%; a exceção não alcança novas fichas.
- A ativação única acrescenta eventos de auditoria com origem `automatica` e o autor da autorização. Não simula conferência humana individual e não altera conceitos ou resultados existentes.
- Novas avaliações são convertidas no banco após a liberação pedagógica existente. Conversões compatíveis são homologadas internamente; campos vazios, cobertura insuficiente ou incompatibilidades ficam pendentes. Convites e respostas ainda não liberadas não recebem nota válida.
- Uma conversão pendente criada antes da liberação é concluída em nova revisão quando a avaliação for liberada, somente se não houver qualquer decisão. Conversões já homologadas, revogadas ou sob análise não são sobrescritas pela automação.
- A tela destaca a automação ativa e esconde formulários de rotina. **Revisão por exceção** permite colocar em análise, revalidar ou revogar com motivo. Restaurar é explícito; origem alterada continua pendente, com recálculo em nova revisão e revalidação após análise. O histórico permanece disponível.
- Homologação interna do cálculo não comprova a vigência da pontuação. A data da ativação não é usada como vigência; resultados futuros ficam com aplicação não confirmada até documentação. Todos seguem sem efeito acadêmico automático. Aproveitamento oficial das 24 exceções exige formalização.
- Migração `20261015232614_internship_score_automatic_validation.sql`: política imutável de automação com RLS exclusiva, triggers privados sem EXECUTE aos clientes, RPCs protegidos por Coordenação ativa, simulação com hash e ativação idempotente. Sem mudanças em horas, escalas, disciplina ou ficha.
- Validação: 234 verificações PostgreSQL descartável, 18 testes de ações/autorização, TypeScript e lint focado aprovados. Advisor sem apontamentos nos objetos de pontuação.

**Publicado e ativado em 15/10/2026, às 20:31 (Belém).** Implantação `dpl_7Aaa1nLshcJHNgTB13mpKvva8dZp`, READY e promovida ao domínio principal. Os 908 arquivos da publicação isolada foram conferidos por caminho e hash (8 alterados, 2 novos). Build completo aprovado, somente dois avisos preexistentes de lint.

A ativação foi executada pela sessão autenticada da Coordenação (`3c374559-2460-4afc-bfb9-95191fd5c1d5`), com a simulação `6d73569ef356f9ebb6469ba973d5bf7c9bf43e570361f66f6d6774d187f7ea30`. Resultado: **144 homologadas internamente, 0 pendências, 144 referências históricas, incluindo as 24 exceções**. Foram acrescentados 144 eventos automáticos, sem conferir individualmente em nome de alguém e sem criar nova versão de cálculo. Permanecem 168 revisões de conversão (144 originais + 24 da exceção), 0 eventos manuais e 0 efeitos acadêmicos.

Conferência final: hashes idênticos de avaliações (`9a10e4106076efabd84ebb3af9e8674d`), cálculos/snapshots (`dd52669e0f599ab5d1b8006d3474209a`), participações (`4b7362a07572e3ef965c53ea6102cf99`), plantões (`71b15bf9865aedaf51247919d464d759`) e execução/horas (`e9c595887016038c18481172c679b5ab`) antes e depois. A repetição da ativação é idempotente. RLS e novos RPCs foram recusados para aluno, instrutor, secretaria e administrador delegado; HTTP anônimo retornou 401. Nenhum erro de execução encontrado na implantação durante a verificação.

Consulta: `/coordenacao/estagio/pontuacao`. A tela autenticada confirmou a automação ativa, os totais, a memória dos dois N históricos preservados, o formulário simplificado e a auditoria identificada como automação. Nenhuma revogação ou correção real foi feita apenas para testar.

O histórico das entregas anteriores está preservado abaixo.

---

# Pontuação do estágio — Pacote 1

Implementação de 15/10/2026. **Atualização concluída às 20h07: 144 notas internas, incluindo as 24 exceções históricas pelo bloco comum; zero pendências de cálculo, sem efeito acadêmico automático.** Escopo exclusivo: conversões internas por avaliação, consultáveis somente pela Coordenação, sem nota final, médias mensais, ranking, alteração da ficha, horas, escalas ou disciplina.

## Fontes e aplicação

A Norma de Estágio fornecida tem 12 páginas. Os itens 32.1–32.2 preservam efeitos prospectivos; 34.1 vincula a vigência à aprovação. O PDF relaciona o Anexo IV, mas não o contém. A assinatura de aprovação de 12/10/2026 não foi usada como prova de vigência destes parâmetros de pontuação.

Os valores, pesos e cobertura vieram do pedido expresso da Coordenação nesta implantação. Em esclarecimento, a Coordenação confirmou que a regra não figurava nas avaliações anteriores e autorizou aplicar a pontuação a elas. O lote inicial é, portanto, **referência histórica interna**, sujeito à conferência e sem inclusão automática em nota oficial. Não foi criada uma data fictícia de vigência. Uma futura classificação como regra vigente exige fundamento e data que alcance a realização do plantão; mesmo nesse caso, este pacote continua sem produzir nota acadêmica oficial.

## Correspondência com a ficha existente

- Comuns (6): pontualidade e apresentação; segurança e limites; materiais e prontificação (`tecnica`); comunicação e equipe; disciplina e postura; iniciativa e aprendizagem.
- Técnicos (2 por modalidade): USB (`usb_abordagem`, `usb_cuidado`), AR (`ar_preparo`, `ar_apoio`), praia (`praia_prevencao`, `praia_apoio`). Critérios agrupados continuam sendo um único item.
- `acima` = A/10; `esperado` = E/8; `reforco` = R/5; `nao_observado` = N/sem pontos, excluído da média observada.
- I/0 é parâmetro informado, mas **não existe nas fichas v1/v2**. Não foi introduzido no formulário nem inferido para dados antigos. Conceitos desconhecidos ficam pendentes.
- Vazio, chave ausente ou JSON null não equivalem a N/zero: ficha incompleta fica pendente.
- Mínimo de observação: 3 de 6 comuns e 1 de 2 técnicos. A média de cada bloco usa somente observados; o denominador da cobertura usa todos os critérios da versão. Sem arredondamento intermediário; exibição com duas casas.
- Nota do plantão = comum × 0,40 + técnica × 0,60, somente com ambos os blocos válidos e origem compatível/liberada.
- Ficha v1, com `details = {}`, pode conservar nota comum, mas permanece pendente de nota do plantão por ausência do bloco técnico. Versões/modalidades desconhecidas, fichas devolvidas/revogadas/respondidas sem liberação e participações com várias avaliações respondidas ficam pendentes; nenhuma versão é escolhida por suposição.

## Estrutura e segurança

Migration `20261015220048_internship_internal_scores_package_one.sql`, aplicada no projeto `waspsdnnxbpdwnyeqtxb`.

- `internship_score_batches`: simulação/fingerprint, fundamento, aplicação, autor e data.
- `internship_score_conversions`: avaliação, cadete, participação, modalidade no snapshot, respostas/critério/pontos, cobertura, notas, versão `pacote1-v1`, fingerprint da origem, revisão e vínculo com revisão anterior.
- `internship_score_reviews`: sequência de decisões, motivo, fundamento, aplicação, eventual vigência, autoria e data. Histórico próprio para não expor números através de auditorias genéricas.
- `academic_effect` é obrigatoriamente falso, inclusive após conferência.
- Três tabelas com RLS: somente `profiles.role = coordenacao` e `active = true`. Sem escrita direta por `authenticated`, nem leitura/execução anônima. Aluno delegado ao estágio, aluno comum, instrutor e secretaria não têm acesso.
- RPCs públicos invoker; funções de escrita restritas ao schema privado `internship_scoring`, com verificação explícita de `auth.uid()` e perfil ativo. Sem service role nas telas ou ações.
- Server Components e todas as Server Actions repetem a autorização exclusiva. Exportações existentes e RPC pedagógico do aluno não consultam as novas tabelas. O service worker já usa rede para páginas/API/RSC autenticados.

## Operação

Caminho: **Coordenação → Estágio → Pontuação interna**, `/coordenacao/estagio/pontuacao`.

1. Simular: mostra apenas avaliações ainda não convertidas e distingue convites sem resposta. Não grava.
2. Processar a simulação: o banco verifica o fingerprint de todas as origens e rejeita prévia desatualizada. Grava notas calculáveis e pendências em registros separados.
3. Conferir cada avaliação: consultar memória, origem e histórico; registrar decisão e fundamento. Dados calculáveis começam aguardando conferência.
4. Desfazer somente a conversão: registra decisão reversível, não toca a ficha de origem. É possível restaurar explicitamente.
5. Corrigir: decisões de enquadramento geram eventos. Se a origem mudou, recálculo explícito gera nova revisão pendente, preservando resultados e decisões anteriores. Não há edição de conceitos nem nota manual nesta tela.

O lote pode ser repetido sem duplicação. Conversões existentes, inclusive desfeitas, são ignoradas pela seleção automática; decisões humanas não são sobrescritas. Conferência concorrente usa número de sequência. Processamento e recálculo verificam a origem dentro de transação.

## Simulação e validação

Acervo simulado em 15/10/2026: 144 avaliações liberadas, todas digitais v2, sem participações duplicadas; 66 convites sem resposta excluídos.

| Modalidade | Avaliações | Nota de plantão calculável | Pendências |
| --- | ---: | ---: | ---: |
| USB | 64 | 48 | 16 |
| AR | 55 | 47 | 8 |
| Praia | 25 | 25 | 0 |
| Total | 144 | 120 | 24 |

As 24 pendências têm ambos os critérios técnicos N (0/2 observados); preservam nota comum e memória, com nota técnica/plantão nula. Todas as 144 origens estão abrangidas pela referência histórica interna autorizada. Nenhum campo vazio ou conceito desconhecido foi encontrado no acervo respondido.

- 98 verificações PostgreSQL descartável: fórmula, N, vazios, JSON null, chaves ausentes/extras, versões, cobertura exata e insuficiente, duplicidade, idempotência, conferência concorrente, reversão/restauração, correção com nova revisão, RLS e RPCs por perfil.
- Conferência independente com frações exatas em Python: 144 resultados coincidentes.
- 22 testes Vitest: autorização no servidor, parâmetros, regressão de ações da ficha e impressão.
- TypeScript e ESLint focado aprovados, inclusive na cópia isolada de publicação.
- Teste real em transação somente de leitura: aluno, aluno delegado, instrutor e secretaria barrados na tabela e nos cinco RPCs (24 verificações); anon sem SELECT/EXECUTE. Advisor de segurança sem aviso relativo aos novos objetos.

Executar testes: `node scripts/test-internship-scoring-db.mjs` (runtime PGlite descartável descrito no cabeçalho). As fixtures só existem na memória; não são enviadas à produção.

## Reversão técnica

A reversão operacional é a decisão “Desfazer somente a conversão”, seguida de restauração explícita se necessária. Não apagar origens ou histórico. Para retirar a funcionalidade do ar, reimplantar a versão anterior da aplicação; as novas tabelas permanecem privadas e inertes. Não há trigger de cálculo automático em avaliações futuras.

## Entrega confirmada em produção

Implantação `dpl_66MgxdgUZKeQACmpeuAAi3DTKxXC`, READY e promovida em `https://cfo-alunos.vercel.app`. Partiu da implantação `dpl_A7aT3CETLERF72dbrM4JCb5WJbCx`; os 895 arquivos da origem e os 904 arquivos da entrega foram conferidos por caminho e SHA-1. Apenas arquivos deste pacote foram acrescentados/alterados na cópia de publicação. A compilação completa passou; os dois avisos de lint encontrados pertencem a arquivos preexistentes fora deste pacote.

Processamento realizado pela sessão autenticada da Coordenação em **15/10/2026, 19h08 (Belém)**. Lote `b5d37299-34bd-46d7-8af1-dcc40110677f`: **144 registros internos, 120 notas de plantão calculadas e 24 pendências; 144 referências históricas**. Há um lote, revisão 1 de cada avaliação, zero conferências presumidas, zero efeitos acadêmicos e zero divergências entre resultado armazenado e recálculo. Nova simulação retornou zero avaliações por processar. A chamada repetida com o mesmo fingerprint devolveu o lote existente sem gravar.

Verificações posteriores: 32 testes de acesso no banco real, com os registros já presentes (quatro perfis, três tabelas e cinco RPCs); cinco chamadas HTTP anônimas recusadas com 401. A rota sem sessão redirecionou ao login sem retornar resultados. O navegador autenticado confirmou gravação, totais, filtro de pendências, memória por critério e N sem nota técnica/plantão; nenhuma decisão de conferência foi tomada pelo agente.

Hashes MD5 de todo o conteúdo das tabelas, ordenado por ID, permaneceram idênticos antes e depois:

| Tabela | Hash |
| --- | --- |
| `internship_evaluations` | `79c0ac10f834af33ae9a1df2ac10d83d` |
| `internship_assignments` | `4b7362a07572e3ef965c53ea6102cf99` |
| `internship_shifts` | `71b15bf9865aedaf51247919d464d759` |
| `internship_execution_records` | `e9c595887016038c18481172c679b5ab` |

A ficha, seus conceitos/observações/autoria/datas, as escalas, as participações e as horas ficaram intactos. A memória de pontuação permanece exclusivamente nas novas estruturas.

O RPC pedagógico do aluno delegado continuou retornando suas cinco avaliações liberadas, sem `shiftScore` ou `commonScore`. A consulta de conceitos e devolutivas permanece independente da pontuação interna.

## Exceção histórica autorizada em 15/10/2026

Após a entrega inicial, a Coordenação orientou expressamente o aproveitamento **somente do bloco comum** nos 24 históricos pendentes (16 USB e 8 AR), com peso de 100%. A orientação esclareceu que a redistribuição não está prevista no Anexo IV. Seu fundamento é esta autorização específica para conversão interna; o aproveitamento oficial precisa ser formalizado em etapa futura.

A migration `20261015224254_internship_historical_common_exception.sql` congela os 24 IDs de conversão e os respectivos fingerprints em `internship_score_historical_scope`. Não inclui outras avaliações posteriormente. A regra regular `pacote1-v1` permanece intacta: mínimo de observação nos dois blocos e pesos 40%/60%.

A versão `pacote1-historico-comum-v1` cria uma **nova revisão**, sem editar a anterior. Guarda `recordScore = commonScore`, a descrição **“Nota histórica calculada exclusivamente pelo bloco comum”**, peso excepcional 100%/0%, fundamento, limitações e os motivos de invalidez pela regra regular. `technicalScore` e `shiftScore` continuam nulos; os dois conceitos técnicos continuam N. O resultado interno excepcional não é confundido com nota válida de plantão pela regra regular. Exemplo verificado: comum 8,5 → registro interno 8,5, nunca 3,4.

Há simulação e aplicação próprias na mesma tela da Coordenação. O hash da simulação, bloqueio transacional e vínculo único com a revisão anterior impedem duplicação. Qualquer decisão humana, nova revisão ou alteração da origem desde a autorização bloqueia o processamento; não é sobrescrita. A nova revisão começa aguardando conferência. A revisão anterior fica disponível em “Todas as revisões”.

A conferência desta exceção aceita apenas referência histórica interna; o banco recusa reclassificá-la como regra vigente ou registrar vigência nela. `academic_effect` continua obrigatoriamente falso. Desfazer/restaurar afeta somente a conversão. Se a origem for corrigida futuramente, um recálculo explícito usa a regra regular e começa pendente de nova análise; não reaplica automaticamente a exceção do snapshot antigo.

A nova tabela tem RLS exclusiva para Coordenação ativa, sem escrita direta. Os dois RPCs e Server Actions também verificam o perfil. Novas tabelas/valores não são adicionados às consultas pedagógicas, exportações existentes ou páginas dos alunos.

No modo cadete de “Enviar ao oficial”, antes de gerar o convite, o aviso tem duas frases:

> Lembre o oficial de conferir todos os campos e critérios.  
> A ficha compõe sua avaliação e deve refletir o que foi observado.

O aviso não apresenta pontos ou médias e não orienta substituir N por uma avaliação não observada. A ficha do oficial permanece inalterada.

Validação desta extensão: 160 verificações PostgreSQL descartáveis aprovadas; 24 resultados reais simulados coincidentes com cálculo independente por frações exatas; 18 testes Vitest de autorização e regressão da avaliação; TypeScript e ESLint sem erros. No banco real, antes do processamento, os 24 estavam elegíveis, sem bloqueios, e 12 verificações confirmaram a restrição dos novos objetos para aluno, aluno delegado, instrutor e secretaria.

### Interrupção temporária — estado às 19h51 de 15/10/2026

Compilação completa aprovada na cópia isolada `/private/tmp/cfo-historical-release`; os dois avisos de lint são preexistentes e externos ao escopo. A cópia parte dos 904 arquivos verificados da implantação `dpl_66MgxdgUZKeQACmpeuAAi3DTKxXC`, com 9 arquivos alterados e 2 novos, todos desta extensão. Advisor do Supabase sem achados relacionados aos novos objetos.

Naquele momento, a migration estava aplicada, mas **o lote excepcional ainda não havia sido processado**. A simulação no servidor contém 24 elegíveis e zero bloqueios, hash `2b8d079d38d2263ae0ce41c2f96c11d81715d330a029bca8a5be7669dd4ffcfc`. Este hash deve ser novamente conferido após a publicação; a própria ação rejeita qualquer mudança.

Às 19h51 de 15/10/2026, a API/site Vercel não responderam pela conexão local, inclusive com 60 segundos de prazo. Comparação de rede: Google Fonts responde via IPv6; pela mesma rede, IPv4 também expira. Nenhuma configuração de rede ou proteção foi alterada. Código e preparação da entrega estão preservados para concluir a publicação quando a conexão permitir.

O diagnóstico daquele momento confirmou 144 conversões existentes, zero revisões excepcionais e 24 IDs congelados. Hashes ainda idênticos aos anteriores: conversões `a3ee74a4d583e96510af562f6428c6c7`; avaliações `79c0ac10f834af33ae9a1df2ac10d83d`. A tela publicada ainda mostra 120 notas de plantão e 24 pendências. Não considerar a exceção entregue até publicar a nova tela, simular/aplicar pela sessão da Coordenação e confirmar 24 novas revisões com os originais preservados.


### Exceção publicada e processada — 15/10/2026, 20h07 (Belém)

Após o restabelecimento da conexão, foi publicada e promovida a implantação `dpl_6x55taFKor5VRK3mrfS5mYFEcdAp`, READY, conferida em `https://cfo-alunos.vercel.app/coordenacao/estagio/pontuacao`. Os 906 arquivos publicados coincidem por caminho/SHA-1 com a cópia testada. A rota sem sessão redirecionou ao login sem retornar registros. O aviso do cadete está incluído no fluxo existente de envio ao oficial.

A simulação final confirmou os mesmos 24 IDs, zero bloqueios e fingerprint inalterado. A sessão autenticada da Coordenação processou o lote `b4f74dd6-dadf-4a2d-960b-c31771e60467`, em `2026-10-15T23:07:28.796289Z` (20h07 em Belém), autoria `3c374559-2460-4afc-bfb9-95191fd5c1d5`.

Resultado atual: **144 notas internas por avaliação, 24 exceções históricas, zero pendências de cálculo e 144 referências históricas**. São 168 revisões armazenadas: as 144 originais intactas e 24 novas revisões. As 120 notas calculadas pela regra regular não foram alteradas. Nenhuma conferência humana foi presumida, nenhum efeito acadêmico foi aplicado. O aproveitamento oficial permanece condicionado à formalização.

A consulta ao banco confirmou zero divergências entre os snapshots das 24 revisões e suas origens anteriores; em todos os casos, `recordScore = commonScore`, os dois N continuam sem pontos e as notas técnica/plantão regular seguem nulas. O navegador confirmou 8,50 no caso de média comum 8,50, a descrição exata solicitada e ambas as revisões no histórico. Nova simulação retornou 24 já processados e zero elegíveis; a repetição do hash original em transação somente de leitura retornou o lote existente, sem duplicação.

A comparação imediatamente antes/depois do processamento confirmou os seguintes hashes inalterados:

| Conteúdo | MD5 |
| --- | --- |
| 144 conversões originais | `a3ee74a4d583e96510af562f6428c6c7` |
| Avaliações | `9a10e4106076efabd84ebb3af9e8674d` |
| Participações | `4b7362a07572e3ef965c53ea6102cf99` |
| Plantões | `71b15bf9865aedaf51247919d464d759` |
| Execução/horas | `e9c595887016038c18481172c679b5ab` |

O hash global de avaliações já havia mudado durante a interrupção da rede, antes desta aplicação; nenhuma das 144 origens convertidas mudou no snapshot pedagógico. A verificação usa a base atual imediatamente anterior ao processamento, sem atribuir atividade independente do sistema a esta conversão.

A nova tabela e os dois RPCs recusaram as três chamadas HTTP anônimas com 401. Os testes de RLS/perfis, idempotência, preservação e reversão descritos acima permanecem aprovados. A consulta de erros de execução da implantação após o processamento não retornou ocorrências.
