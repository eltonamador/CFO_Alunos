# Ficha de avaliação v3 e arredondamento — 16/10/2026

> **Atualização de 14/12/2026:** as 24 exceções históricas pelo bloco comum foram revogadas por decisão da Coordenação, que passou a seguir o Anexo IV em todos os plantões. Ver [Fechamento pelo Anexo IV](ESTAGIO_FECHAMENTO_ANEXO_IV_2026_12_14.md).

Implementação autorizada após a conferência do Anexo IV. Preserva os seis critérios comuns e os dois técnicos agrupados de cada modalidade, sem desdobrar respostas antigas. A data desta entrega identifica a versão técnica; não substitui ato de vigência acadêmica.

## Ficha e fundamentação

- A nova ficha oferece I — Insuficiente, além dos conceitos anteriores. A conversão atribui A=10, E=8, R=5, I=0; N continua sem pontuação e fora do denominador. Vazio não equivale a N ou zero.
- Para R ou I em qualquer bloco, registra separadamente **fato observado** e **orientação ou providência adotada**, com preenchimento obrigatório no formulário, Server Action e banco. O texto deve identificar o critério e o fato, sem dados de pacientes ou vítimas. A validação de conteúdo pedagógico continua sendo humana; o sistema verifica presença, formato e limites.
- O aviso de comunicação à Coordenação em segurança, conduta ou limite de atuação também reconhece I. Não gera reprovação, desconto de horas ou registro disciplinar automático.
- A impressão em branco usa os cinco conceitos e o campo de fato. Reimpressões de avaliações antigas mantêm a escala correspondente à origem; não recebem I retroativamente. A versão v3 exibe o fato também na devolutiva pedagógica, com as mesmas permissões já existentes para conceitos e orientações.
- Na transcrição física, escolher o modelo recebido: atual ou anterior sem I. A versão anterior continua aceitando seus campos originais, sem exigir fato separado que não constava nela. Não preencher lacunas por suposição. Novos envios digitais usam v3, inclusive em convites já emitidos; páginas antigas precisam ser atualizadas antes do envio.

## Conversão e médias

- Cálculo `anexo-iv-ficha3-v1`: arredondamento matemático decimal para duas casas ao final da média comum, ao final da média técnica e ao final da nota ponderada 40%/60%. O PostgreSQL usa `numeric` e `round`, sem ponto flutuante.
- Permanecem obrigatórios ao menos três comuns e um técnico observados, todos os campos preenchidos com conceitos válidos, origem liberada e sem duplicidade. I conta como observado, inclusive quando a nota resultante é zero. Dois N técnicos continuam impedindo nota regular.
- As fichas v1/v2 continuam vinculadas ao cálculo legado, inclusive em nova consulta ou recálculo de sua própria versão. Não se atualiza ou substitui uma conversão existente só por instalar a nova regra.
- As médias derivadas passam a `media-interna-modalidade-v2`, com arredondamento ao final da média. São usados os valores armazenados nas notas, sem recalculá-las. A resposta privada conserva também `unroundedAverage`, soma, quantidade e membros/decisões para rastreabilidade. A comparação sem exceções aplica o mesmo arredondamento.
- Homologação interna automática e revisão por exceção permanecem. Recálculo após correção continua gerando outra revisão pendente, sem sobrescrever decisões ou reativar nota revogada.
- As 24 exceções históricas permanecem identificadas e restritas ao conjunto original. Não se estendem a Caxias/USB, Carolina/AR nem a outras fichas com N técnico. Aproveitamento oficial e vigência comprovada continuam dependendo de formalização.
- Notas e médias permanecem exclusivas da Coordenação; não há nota final, ranking ou divulgação numérica aos alunos.

## Simulação antes da implantação

Snapshot somente de leitura, com nomes e textos pedagógicos omitidos da cópia de teste. Execução em PostgreSQL PGlite descartável, usando a migration real.

- 150 conversões atuais: 148 incluídas e duas pendentes.
- 75 médias por modalidade, 69 sem exceções, seis dependentes exclusivamente das 24 exceções históricas.
- 40 médias tiveram apenas a precisão interna ajustada; maior diferença de aproximadamente 0,00445. Nenhuma média mudou na exibição com duas casas.
- Nenhuma nota anterior, membro da média, decisão ou conceito foi alterado.
- Simulação hipotética do arredondamento dos blocos nas notas regulares antigas: nenhuma diferença na nota exibida com duas casas; essa hipótese não foi aplicada ao acervo.

## Verificação e publicação

Migration: `20261016164723_internship_evaluation_annex_iv_v3.sql`.

Validação antes da publicação: 671 verificações de banco, 53 testes de aplicação, TypeScript e lint focado aprovados. Inclui I=0, N, vazios, 50%, arredondamento por etapa, v1/v2 preservadas, envio digital real em fixture, transcrição física, atomicidade do envio inválido, repetição, homologação, revogação, nova revisão e restrição por perfil. As dez funções substituídas foram comparadas com produção e correspondiam às migrations locais antes da mudança.

Publicado em 16/10/2026: implantação `dpl_2aWWV556dJU4banv6ndeuKHE7aF6`, READY e PROMOTED, confirmada no domínio principal. Publicação isolada sobre o gerador de 48h, com 933 arquivos conferidos por caminho e hash; somente 12 arquivos alterados e quatro novos nesta etapa. O SQL foi preparado sob o timestamp `20261016163505` e o nome local foi sincronizado com a versão efetivamente aplicada `20261016164723`, sem mudança de conteúdo.

Conferência autenticada em produção: ficha de demonstração com I disponível, fato e orientação obrigatórios ao selecionar I e aviso de comunicação à Coordenação em segurança. Tela de pontuação com a nova versão, 148 notas incluídas, duas pendentes, 75/90 médias internas e 69/90 sem as exceções. Nenhum erro de console nas duas telas; nenhuma avaliação real enviada durante a conferência.

Os hashes das 216 avaliações, 174 revisões de conversão e 148 decisões permaneceram idênticos antes e depois. Também permaneceram iguais os hashes dos 258 plantões e 295 participações. O advisor não acrescentou apontamentos de segurança; a retirada de acesso às antigas funções de envio eliminou três apontamentos anteriores. Consultas reais de aluno, instrutor e secretaria à pontuação retornaram bloqueio `42501` — acesso exclusivo da Coordenação. I=0 foi conferido com entrada sintética na função privada, sem persistência.

Pendências restantes são operacionais/documentais: conferir com os avaliadores Caxias/USB e Carolina/AR (dois N técnicos), obter avaliações válidas nas modalidades sem cobertura e formalizar vigência/aproveitamento acadêmico dos históricos. A entrega técnica não inventa observações nem resolve esses pontos por decisão automática.
