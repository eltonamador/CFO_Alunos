# Plano — nota do estágio visível ao aluno

Situação: **somente preparação**. Nada será publicado no aplicativo nem exposto ao aluno até a reunião da Coordenação autorizar. Base: decisão de 14/12/2026 de apurar tudo pelo Anexo IV (ver [Fechamento pelo Anexo IV](ESTAGIO_FECHAMENTO_ANEXO_IV_2026_12_14.md)).

## 1. O que o aluno verá

Nova seção **"Nota do estágio"** em `/aluno/estagio`, abaixo das fichas que ele já consulta.

**Resumo**
- Nota Final do Estágio (NFE), com duas casas decimais.
- Faixa pedagógica do Anexo IV, item 9 (ex.: "Desempenho esperado — 7,00 a 8,99").
- Nota por modalidade: USB/APH, AR/Salvamento e Prevenção Aquática, com a quantidade de plantões computados em cada uma.

**Plantões computados** (um por linha, agrupados por modalidade)
- Data e modalidade.
- Nota do bloco comum (NC), nota do bloco técnico (NT) e nota do plantão.
- Link "ver ficha" para a ficha que ele já acessa hoje; os conceitos estão lá.

**Plantões não computados**
- Data e modalidade, com um único texto fixo: *"Registrado para acompanhamento pedagógico. Não compõe a média por não atingir a observação mínima de 50% em cada bloco (Anexo IV, itens 5.1 e 5.2)."*
- Sem nota, sem contagem de N e sem comentário adicional. O aluno confere pela própria ficha, onde os N já aparecem.

**Como a nota foi calculada** (texto curto e fixo, igual para todos)
- Fonte: Norma de Estágio Supervisionado do CFO 2026 — Anexo IV, aprovada em 12/10/2026.
- Conceitos: A = 10, E = 8, R = 5, I = 0. N não pontua e sai do cálculo.
- Plantão: NC × 40% + NT × 60%, desde que haja ao menos 50% de critérios observados em cada bloco.
- Modalidade: média simples dos plantões válidos. NFE: média das três modalidades.
- Duas casas decimais, com arredondamento ao final de cada cálculo (item 6.4).
- Revisão: nos termos da Norma de Estágio (Anexo IV, item 11), por meio da Coordenação.

## 2. O que não aparece (para evitar ruído e contestações sem objeto)

- Histórico interno: exceções de 15/10, revogações, motivos de revisão, versões de cálculo, "homologação interna" e status de automação.
- Comparações: média da turma, posição, ranking ou nota de outros cadetes.
- Valores sem arredondamento, "média geral parcial" (indicador interno com peso por serviço, diferente da NFE) e cenários simulados.
- Horas de Liderança/CFSD na nota: continuam apenas no quadro de horas, porque não geram nota.
- Nome do avaliador além do que a ficha já mostra.

## 3. Pontos a decidir na reunião

1. **Exibir NC e NT por plantão ou só a nota do plantão?** Recomendo exibir os três: permite ao cadete refazer a conta e reduz pedidos de explicação.
2. **Congelar ou não a nota na publicação.** Recomendo congelar: gerar um retrato da nota no momento da publicação, com versão e data. Correções posteriores entram como nova versão, registrada pela Coordenação, sem mudar a nota silenciosamente.
3. **J. Borges** (186h de 250h): publicar como nota parcial, com o aviso "estágio em andamento", ou aguardar a conclusão. Recomendo aguardar e publicar só para quem concluiu.
4. **Faixa pedagógica:** mostrar ou não. Recomendo mostrar, porque está no Anexo IV. Atenção: Gabriel fica em 8,96, perto do limite de 9,00.
5. **Prazo e canal de pedido de revisão:** a Norma menciona revisão, mas não fixa prazo. Definir na ata (sugestão: 5 dias úteis, pela Coordenação).
6. **Notificação push** no dia da publicação: opcional.

## 4. Implementação (preparar sem publicar)

1. **Banco**
   - Criar a RPC `internship_my_internship_score()`, com `security definer` e verificação de aluno ativo. Ela devolve só os dados do próprio cadete, e só se a nota estiver publicada.
   - Reutilizar o cálculo já existente (`internship_scoring`), sem duplicar regras.
   - Criar um controle de publicação por programa (`scores_published_at`, quem publicou e versão), alterável apenas pela Coordenação global, com auditoria. Fica fechado por padrão.
   - Se a reunião decidir congelar (ponto 3.2), criar uma tabela de retrato com RLS: o aluno lê só a própria linha publicada.
2. **Aplicação**
   - Componente `InternshipScoreSummary` na página do aluno. Não renderiza nada enquanto a nota não estiver publicada.
   - Na Coordenação: botão **"Prévia como aluno"**, que mostra exatamente a tela do cadete sem publicar, e botão **"Publicar notas"** com confirmação.
3. **Testes**
   - pgTAP: aluno sem publicação recebe vazio; aluno não lê nota de outro; instrutor, secretaria e aluno delegado são bloqueados; apenas a Coordenação abre e fecha a publicação.
   - Unidade: a NFE exibida bate com a soma das linhas; arredondamento; plantões não computados aparecem sem nota.
   - Conferência: comparar a NFE dos 30 cadetes com a tabela da Coordenação antes de abrir a publicação.
4. **Entrega**
   - Código e migração podem ir para produção com a publicação **fechada**, o que não muda nada para o aluno. Ainda assim, isso só acontece com autorização expressa.
   - A abertura acontece depois da ata da reunião, por ação da Coordenação na própria tela.

## 5. Riscos

- **Contestação dos plantões anteriores a 12/10** (item 12.1 do Anexo IV, efeitos prospectivos). Resposta: conceitos preservados e nenhuma regra numérica vigente antes do Anexo. Registrar na ata.
- **Diferença de 0,01 por arredondamento** quando o aluno refaz a conta com valores exibidos. Mitigação: o texto da regra explica o arredondamento ao final, e a nota do plantão é armazenada com duas casas.
- **Desempenho:** a consulta da Coordenação estourou o tempo limite hoje (57014). A RPC do aluno deve ler só os dados dele (ou o retrato congelado), nunca o workspace inteiro.
- **Mudança de nota após publicação** (correção de ficha): sem o retrato congelado, a nota mudaria sozinha. Daí a recomendação do ponto 3.2.

## 6. Preparação implementada (14/12/2026), sem aplicar e sem publicar

Branch `feat/nota-estagio-aluno`. **Migração não aplicada no banco remoto, sem deploy e sem publicação.** As decisões em aberto seguiram as recomendações do item 3: exibir NC e NT, congelar a nota publicada, mostrar a faixa pedagógica e nenhum cadete pré-selecionado para publicação.

- Migração `20261214200000_internship_score_student_release.sql`:
  - tabela `internship_score_releases`, com retratos versionados, leitura exclusiva da Coordenação e sem escrita direta;
  - `list()` passa a delegar para `list_for(p_student)`, com o mesmo resultado, conferido em teste;
  - prévia (`internship_score_release_preview`), publicação atômica com bloqueios (`internship_score_release_publish`) e retirada com motivo (`internship_score_release_withdraw`);
  - leitura do aluno (`internship_my_score`): só o próprio retrato vigente; antes da publicação, nada.
- **Bloqueios de publicação:** modalidade sem nota válida; registro fora da média por motivo diferente da observação mínima; avaliação liberada ainda sem conversão.
- **Publicação:** cada nova publicação gera uma nova versão e substitui a anterior sem apagá-la. Republicar sem mudança não cria versão.
- **Telas:**
  - `/coordenacao/estagio/pontuacao/publicacao`: status por cadete, "Prévia como aluno", publicar e retirar. Publicar exige fundamento e confirmação expressa, e é feito em lotes de 5 cadetes.
  - `/aluno/estagio`: seção "Nota do estágio", que só aparece com retrato publicado. As datas dos plantões levam à ficha correspondente.
- **Testes:**
  - suíte PGlite: 498 verificações, sendo 50 novas (cálculo, retrato, versões, atomicidade, perfis e RLS);
  - Vitest: 11 novos;
  - módulo de estágio: 799 aprovados e 1 falha anterior, sem relação com este trabalho (`WeeklyPlanningForm`, posto preparado);
  - TypeScript e ESLint sem erros.
- **Para colocar em produção,** com autorização expressa:
  1. `db push` da migração;
  2. deploy;
  3. conferir a prévia de alguns cadetes;
  4. publicar somente após a ata da reunião.

## 7. Aplicação em produção (14/12/2026), ainda sem publicar

O `db push` não pôde ser usado, porque o histórico remoto tem versões que não existem localmente. Por isso, a migração foi aplicada numa única transação junto com o registro `20261214200000` em `schema_migrations`, seguindo o padrão da prorrogação de 14/12. Antes disso, um ensaio com rollback rodou em produção sem erro.

- **Tabelas preservadas.** Os hashes antes e depois são iguais: fichas 711, conversões 557, revisões 557, lotes 391 e execuções de horas 763.
- **Acessos.** A tabela de publicação existe e tem 0 linhas. O papel anônimo não lê a tabela nem executa `internship_my_score`.
- **Implantação.** `dpl_DZDuc3q5KZ76bD1s2qqXchvefXSf`, READY no domínio principal. O commit que estava antes em produção, `7541a57`, é ancestral desta branch.
- **Prévia dos 30 cadetes**, pela sessão da Coordenação e somente leitura:
  - nenhum bloqueio;
  - 30 de 30 notas finais iguais à simulação "regra" (somente Anexo IV);
  - faixas: 7 em "superior" (V. Martins, Caxias, Cristine, Freire, T. Santos, João e Silva Nunes) e 23 em "esperado";
  - Gabriel tem 8,96.
- **Nada foi publicado.** O cadete continua sem ver nota até a publicação deliberada, após a ata.
