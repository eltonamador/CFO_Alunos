# Médias internas por cadete e modalidade

> **Atualização de 14/12/2026:** as 24 exceções históricas pelo bloco comum foram revogadas por decisão da Coordenação, que passou a seguir o Anexo IV em todos os plantões. Ver [Fechamento pelo Anexo IV](ESTAGIO_FECHAMENTO_ANEXO_IV_2026_12_14.md).

Orientação inicial da Coordenação de 15/10/2026: calcular médias por cadete em USB, AR e praia, usando as notas internas já homologadas, exclusivamente para consulta da Coordenação. Em 16/10/2026, foi autorizada também a média geral parcial por cadete, com peso igual para cada serviço. Permanecem fora do escopo nota final, ranking, médias mensais ou publicação no portal do aluno.

## Conferência atual com o Anexo IV — 16/10/2026

Auditoria somente de leitura: ficha e código atuais, funções de conversão em produção, tela autenticada e arquivo fornecido `ANEXOS (1).pdf`, páginas 15–18. A publicação do gerador de 48h não mudou fichas, conceitos, notas ou decisões. Esta seção substitui a limitação documental registrada antes do recebimento do anexo.

Estado conferido: 148 notas internas incluídas (24 exceções históricas e 124 sem essas exceções), 75/90 médias por modalidade, 69/90 sem as exceções e seis médias que dependem exclusivamente delas. As seis são USB de Gabriel, Gleiton, T. Santos e Artur; AR de Geovan e João. Homologação interna automática, revisão por exceção, composição das médias, preservação das origens e acesso exclusivo da Coordenação já estão implementados.

Os três ajustes técnicos identificados nesta auditoria foram concluídos e publicados em 16/10/2026, na implantação `dpl_2aWWV556dJU4banv6ndeuKHE7aF6`. Detalhes, simulação e evidências em [Ficha v3 e arredondamento](ESTAGIO_FICHA_ANEXO_IV_V3.md). A lista abaixo distingue o que foi resolvido da pendência operacional/documental:

1. **Conceito I — Insuficiente (zero), concluído:** nova ficha v3, impressão e validações de servidor/banco reconhecem I, com conversão em zero observado. A transcrição conserva opção para o modelo anterior; avaliações antigas não recebem I retroativamente.
2. **Fundamentação de R e I, concluída:** a nova ficha exige fato observado e orientação/providência em campos separados, na interface, no servidor e no banco. Os avisos de segurança também reconhecem I, sem reprovação automática.
3. **Arredondamento registrado, concluído:** a versão `anexo-iv-ficha3-v1` arredonda cada bloco e nota ponderada para duas casas; médias derivadas `media-interna-modalidade-v2` arredondam ao final usando as notas armazenadas. Cálculos e decisões anteriores preservados. A simulação manteve todos os valores exibidos com duas casas.
4. **Regularização operacional e formal:** Caxias/USB e Carolina/AR têm avaliações de serviço iniciado em 15/10 às 18h com zero critério técnico observado; ambas ficam pendentes pelo mínimo de 50% por bloco. Conferir eventual erro de preenchimento com o avaliador; se N retrata o ocorrido, preservar e aguardar avaliação válida. Não estender a exceção dos 24 históricos. A vigência da regra e eventual aproveitamento acadêmico das exceções ainda exigem ato/decisão documentados. Homologação interna não concede efeito acadêmico.

Os seis critérios comuns correspondem à ficha. Embora o Anexo IV enumere seis indicadores técnicos por modalidade, as fichas físicas do próprio arquivo também agrupam a avaliação técnica em dois campos (USB na página 8 e AR na página 10). Isso não autoriza criar seis respostas independentes a partir de dois conceitos antigos. Preservar os agrupamentos e documentar sua correspondência; qualquer ampliação futura deve ter versão própria.

A média simples dos plantões válidos por modalidade segue a estrutura do item 8.1, observadas as pendências acima e a separação dos históricos. A média geral parcial com peso igual por serviço continua sendo um indicador interno solicitado pela Coordenação. Não é a fórmula de nota final do item 8.2. As quinze combinações ainda sem média interna dependem de avaliações válidas; não devem receber zero ou nota por suposição. Nota final e divulgação aos alunos continuam fora desta entrega.

## Cálculo e rastreabilidade

- Médias por modalidade: média aritmética simples das notas internas elegíveis do mesmo cadete na mesma modalidade. Cada avaliação tem peso 1; não pondera por horas. Usa as notas armazenadas, sem arredondamento intermediário na soma; desde a versão v2, arredonda a média final para duas casas e conserva o valor anterior ao arredondamento para rastreabilidade.
- Usa somente a revisão atual, com cálculo válido, origem inalterada e última decisão `conferida` ou `restaurada`. Revogadas, em análise, sem homologação, substituídas, duplicadas, incompletas ou incompatíveis não entram. Nenhuma versão duplicada é escolhida por suposição.
- As 24 exceções históricas já homologadas usam `recordScore` (bloco comum com peso 100%). As demais usam `shiftScore` existente (40%/60%). Não recalcula os conceitos e não amplia a exceção.
- Zero numérico válido participa da média; ausência de nota resulta em média nula, mostrada como “Sem notas homologadas”. Não supõe N ou zero para lacunas.
- Cada célula mostra média, quantidade e composição por avaliação, com nota usada, data, revisão, sequência da decisão e link para a origem. O retorno privado também identifica avaliação, conversão e revisão da decisão. Referências históricas e exceções pelo bloco comum ficam identificadas.
- Sem materializar saldos: as médias são derivadas em cada consulta. Novas homologações, revogações e correções são consideradas ao atualizar a página ou após uma decisão. A tela inclui **Atualizar médias** e pesquisa por nome/número, sem ordenar por desempenho.
- Os cadetes com registros de conversão aparecem mesmo se não tiverem nota elegível em uma modalidade. Cadetes ainda sem qualquer registro não são apresentados com médias fictícias.

## Implementação e acesso

Migration `20261015234047_internship_score_modality_averages.sql`:

- `internship_scoring.modality_averages(jsonb)`: agregador puro privado, sem execução por clientes.
- `internship_scoring.workspace()`: exige Coordenação ativa e lê os registros pela proteção existente. Produz registros individuais e médias a partir do mesmo snapshot.
- `public.internship_score_workspace()`: wrapper invoker, somente authenticated e novamente limitado à Coordenação na função privada. Anon/public sem EXECUTE.
- Nenhuma tabela nova, escrita, mudança de RLS, nota acadêmica ou alteração em avaliações, decisões, escalas, horas ou disciplina.
- A página `/coordenacao/estagio/pontuacao` verifica Coordenação ativa antes de consultar. Secretaria, instrutor, aluno e aluno delegado continuam sem acesso. Nenhuma rota de exportação ou página de aluno consome as médias.

A homologação interna e as médias não formalizam aproveitamento acadêmico. A exigência de formalização oficial das exceções históricas permanece.

## Média geral parcial interna — 16/10/2026

Nova coluna preservando USB, AR e praia. Fórmula: soma de todas as notas internas elegíveis do cadete / quantidade de serviços com nota elegível. Cada serviço tem peso 1, independentemente da modalidade ou duração. Não usa a média simples das três médias. Exemplo: três AR 8, 9 e 10 e um USB 5 resultam em (8+9+10+5)/4 = 8, e não (9+5)/2 = 7. Modalidade sem nota não recebe zero. Nenhuma nota elegível resulta em média nula.

O helper privado `internship_scoring.with_overall_partial(jsonb)` agrega exatamente os membros já validados pelo cálculo por modalidade e acrescenta `overall` a cada cadete. Preserva a precisão numérica, os IDs de origem e decisão, as exceções históricas e suas identificações. A composição identifica modalidade, data e nota de cada serviço, com link para a avaliação. As mesmas exclusões e revisões se refletem automaticamente em ambas as consultas. O resumo 75/90 continua relativo somente às três modalidades.

O workspace exige Coordenação ativa antes da leitura e do cálculo. O helper não tem EXECUTE para public, anon ou authenticated; nenhuma API pública adicional, tabela, mudança de RLS ou permissão de exportação. Não modifica origens, notas, decisões, horas, escalas ou disciplina, nem produz classificação, aprovação ou nota final.

### Relação com a norma fornecida

O PDF inicial “NORMA DE ESTAGIO CFO (1).pdf”, 12 páginas, prevê acompanhamento das avaliações pela Coordenação (item 12, VII; 14.1, III; 23.2, V), mas apenas relaciona o Anexo IV. O arquivo posterior `ANEXOS (1).pdf` já foi conferido; ver a auditoria atual no início deste documento. O item 8.1 prevê média simples por modalidade, enquanto o item 8.2 usa as três médias na apuração final, que não foi implementada. A média geral parcial com peso igual por serviço permanece uma orientação expressa da Coordenação para acompanhamento interno. A aplicação prospectiva e a formalização do aproveitamento oficial das exceções históricas permanecem necessárias.

### Entrega e conferência da média geral parcial

Publicada em 16/10/2026: implantação `dpl_9DVa8S6MJBWVeph6phGPai9nNCvF`, READY e promovida ao domínio principal. Migration `20261016130357_internship_score_overall_partial.sql`. Publicação isolada com 915 arquivos verificados por caminho/hash; quatro arquivos alterados e uma migration nova, sem diferenças fora deste escopo.

361 verificações no PostgreSQL descartável e 25 testes da aplicação aprovados, além de TypeScript, lint focado e build completo. Cobertura: quantidades desiguais por modalidade, zero, ausência de nota, precisão, exceções históricas, duplicidades, origem alterada, exclusões, revogação/revalidação, preservação integral das médias por modalidade e acesso. Build com os dois avisos preexistentes, sem erros novos.

Conferência real: 30 médias gerais parciais a partir das mesmas 144 notas; as 75 médias por modalidade e o resumo 75/90 permaneceram iguais. Conferência independente por soma/quantidade de todos os membros: diferença máxima de ponto flutuante 1,8×10⁻¹⁵. Rivaldo: 3 serviços, 8,422222…; Ian Lima: 5 serviços, 8,853333…, com uma exceção histórica. A tela autenticada confirmou 8,42 e 8,85, a composição por modalidade/data/nota e o funcionamento de Atualizar médias. Nenhum erro no console ou nos logs de execução na janela da conferência.

12 chamadas reais negadas para aluno, instrutor, secretaria e aluno delegado (workspace público/privado e novo helper). Sem sessão do aplicativo, o conteúdo recebido encaminha ao login sem expor médias ou nomes. Advisor sem apontamentos nos objetos de pontuação. Hashes antes/depois iguais para 168 conversões, 144 decisões, 216 avaliações, 295 participações e 258 plantões; nenhuma origem ou decisão alterada pela entrega.

## Resumo de cobertura e ausência de média

A tela agora apresenta **médias calculadas / combinações possíveis**, considerando os cadetes do quadro de médias e as três modalidades. Não fixa 75, 90 ou nomes no código. Mostra por modalidade a contagem e os cadetes sem média, agrupando somente diagnósticos iguais. Cada grupo informa a situação e o que falta; quando há plantão válido, mostra seu período e um link para a avaliação.

O diagnóstico vem do mesmo snapshot privado que produz as médias. Examina a última versão da avaliação de cada participação, os estados da participação e da escala e os horários do plantão. Distingue registros excluídos da média, avaliação liberada ainda sem conversão, recebida aguardando liberação, devolvida, convite expirado, aguardando resposta, plantão encerrado sem avaliação, em andamento, futuro e ausência de participação válida. Cancelamentos, substituições e rascunhos não são tratados como serviços realizados ou avaliações atrasadas. Decisões da Coordenação e exclusões têm precedência; não sugere recriar uma avaliação para contornar revogação.

A função privada `internship_scoring.missing_averages(jsonb)` é invoker, exige Coordenação ativa e não possui EXECUTE para public, anon ou authenticated. É chamada somente pelo workspace já protegido. Nenhuma nova API pública, exportação, consulta de aluno ou permissão de tabela. Não grava diagnósticos ou modifica avaliações, conceitos, notas, decisões, escalas ou horas. Atualizar médias atualiza também a lista de pendências.

Validação desta extensão: 319 verificações de banco descartável e 25 testes de aplicação; inclui todos os diagnósticos, versões de convite, primeira nota removendo a ausência, fechamento das contagens e perfis não autorizados. TypeScript, lint focado e build completo aprovados (apenas os dois avisos preexistentes do projeto).

Publicada em 15/10/2026 na implantação `dpl_HVhnFdWnTyu4eCq4K5fza1AMjqyw`, READY e promovida ao domínio principal. Migration `20261016002925_internship_score_missing_averages.sql`. Publicação isolada: 914 arquivos conferidos por caminho/hash contra a implantação anterior, quatro alterados e dois novos, sem alterações fora deste escopo.

Conferência autenticada no domínio principal: **75 de 90**, USB 29/30, AR 29/30 e praia 17/30; todos os 15 cadetes e os motivos correspondem à consulta anterior. Caxias identificado em plantão em andamento (15/10 18h–16/10 6h), com link para a avaliação correta. Botão Atualizar médias conferido; sem erros de console ou execução na janela do teste. Bloqueados 12 acessos reais de aluno, instrutor, secretaria e aluno delegado (workspace público/privado e helper). Requisição sem sessão do aplicativo entrega redirecionamento ao login, sem nomes ou resumo.

Hashes antes/depois idênticos: 168 conversões `711486348fc7a288b69c8f2ca13df4eb`, 144 decisões `419049f8f479265bbea282247d942e36`, 212 avaliações `0e3d0f114e3727d574d7b0cf2938da93`, 295 participações `4b7362a07572e3ef965c53ea6102cf99`, 258 plantões `71b15bf9865aedaf51247919d464d759`. Nenhum apontamento de segurança do advisor nos objetos de pontuação.

## Verificação

278 verificações PostgreSQL descartável e 25 testes de aplicação aprovados; TypeScript e lint focado aprovados. Testes abrangem precisão, denominador, isolamento por cadete/modalidade, zero, ausência de nota, composição histórica, duplicidade, origem alterada, revogação/revalidação e bloqueio dos perfis não autorizados. Advisor sem apontamentos nos objetos de pontuação.

Consulta real inicial: **30 cadetes, 144 notas homologadas, 75 pares cadete/modalidade com média, 0 registros excluídos**. Notas de origem: 64 USB, 55 AR e 25 praia. As 24 exceções históricas participam somente como notas internas. Conferência independente das 75 médias pela soma dos membros/quantidade, diferença máxima de ponto flutuante de 1,8×10⁻¹⁵.

## Entrega em produção

Publicado em 15/10/2026, conferido às 20:45–20:46 (Belém), em `/coordenacao/estagio/pontuacao`. Implantação `dpl_HfQ3omcjCAtmnvdsWQQ6Mxjg7ATe`, READY e promovida ao domínio principal. Publicação isolada com 912 arquivos, todos conferidos por caminho/hash: cinco alterados e quatro novos, exclusivamente deste escopo. Build completo aprovado, com os dois avisos preexistentes de lint. Nenhum erro de execução encontrado na janela da conferência.

A sessão autenticada da Coordenação exibiu 30 cadetes, 144 notas, 75 médias e zero exclusões atuais. Foram conferidos pesquisa, ausência de nota representada por travessão, composição e atualização. Exemplo de conferência: AR de Ian Lima = (8,00 histórica pelo bloco comum + 10,00 regular) / 2 = 9,00, com os dois registros identificados. Os 144 IDs de conversão, cadetes, modalidades e notas da composição também foram confrontados com uma consulta independente às revisões atuais e suas últimas decisões; nenhuma duplicidade.

Bloqueios reais: 12 chamadas negadas para aluno, instrutor, secretaria e administrador delegado (RPC público, função privada e cálculo interno). HTTP anônimo no novo RPC retornou 401. Sem sessão, a página encaminha ao login sem entregar médias.

Preservação: hashes iguais antes/depois para conversões (`711486348fc7a288b69c8f2ca13df4eb`), decisões (`419049f8f479265bbea282247d942e36`), plantões (`71b15bf9865aedaf51247919d464d759`), participações (`4b7362a07572e3ef965c53ea6102cf99`) e execução (`e9c595887016038c18481172c679b5ab`). As avaliações previamente existentes também mantiveram o hash `9a10e4106076efabd84ebb3af9e8674d`. Durante a conferência surgiu no sistema um novo convite aguardando resposta, às 20:45:35; ele explica a mudança do hash global e não participa das médias. Esta entrega não inseriu nem alterou avaliações ou decisões.


## Separação das exceções históricas — 16/10/2026

A Coordenação solicitou separar a cobertura das médias internas da cobertura sem as exceções de bloco comum. O resumo e os destaques são derivados dos membros já elegíveis retornados pelo RPC protegido, sem gravar ou alterar avaliações, conversões e decisões. Referências históricas regulares, calculadas pelos dois blocos, permanecem incluídas.

- Dois totais dinâmicos: médias internas e médias sem exceções históricas, ambos sobre os pares cadete/modalidade.
- Lista por modalidade dos casos que só têm a exceção histórica, com destaque também na célula da tabela.
- Cada célula de modalidade mostra a média interna e a média sem a exceção, com a quantidade de avaliações; ausência é travessão, nunca zero.
- A média geral parcial existente continua usando todas as notas internas; nenhuma nota final é calculada. A comparação não declara aproveitamento oficial.
- Mantidos o diagnóstico dos pares sem média, filtro por cadete, composição das notas, atualização e controles de acesso exclusivos da Coordenação. Não há nova API, exportação ou alteração de banco.

Conferência inicial: 75/90 médias internas e 69/90 sem as exceções. As seis dependentes são USB de Gabriel, Gleiton, T. Santos e Artur; AR de Geovan e João. Esses nomes e números não são fixos no código.

Validação: testes de filtragem exclusiva das exceções, retenção de referências históricas regulares e de zero observado, ausência sem nota fictícia, contagem por cadete/modalidade, atualização com nova nota regular, preservação da entrada e restrição por perfil.

Entrega publicada em 16/10/2026: `dpl_amL2jc7Vda6MK4gYe61Mek7DRbqB`, READY e promovida ao domínio principal. Foram conferidos 916 arquivos por caminho e hash, com quatro arquivos alterados e um teste novo em relação à produção anterior. Build completo aprovado, com os mesmos dois avisos de lint preexistentes; TypeScript e lint focado aprovados; 12 testes direcionados passaram.

A consulta real confirmou 75/90 médias internas, 69/90 sem exceções e os seis destaques esperados, usando 148 notas internas (124 sem exceções). A tela autenticada mostrou os totais, nomes por modalidade e valores comparativos; Gabriel/USB manteve 10,00 internamente e travessão sem exceções, e Gabriel/AR mostrou 8,80 internamente e 10,00 sem as duas exceções. O filtro foi limpo ao concluir. A rota sem sessão redirecionou ao login sem retornar nomes ou médias. Não houve erro de console nem registro de erro de execução na janela de conferência.

Preservação: 174 revisões de conversão e 148 decisões permaneceram com hashes iguais antes/depois (`5a09c6c2a71c84ac2c4faca0c8ed5808` e `f5cdcc8e29e7dbd4c32ce6a45607d64a`, respectivamente). Nenhuma migration ou escrita no banco foi executada nesta entrega.
