# Fechamento das notas pelo Anexo IV — 14/12/2026

## Decisão

A Coordenação decidiu, em 14/12/2026, apurar as notas do estágio **exclusivamente pelo Anexo IV**, **para todos os plantões do estágio**, inclusive os 19 realizados antes da aprovação da Norma (12/10/2026). Fica sem efeito, para o fechamento, o aproveitamento excepcional do bloco comum com 100% de peso, autorizado em 15/10/2026 para 24 fichas históricas (0 de 2 critérios técnicos observados).

Fundamento: Anexo IV, itens 4.1 (NC 40% / NT 60%), 5.1 e 5.2 (mínimo de 50% em cada bloco; abaixo disso a ficha fica no histórico pedagógico e fora da média), 8.1 e 8.2 (média por modalidade e NFE = (NUSB + NAR + NPA) / 3).

Alternativa descartada: estender a regra dos 24 a todo o estágio (aceitar 100% do comum sempre que faltasse o técnico). Na simulação, a NFE cairia para 20 cadetes e subiria para 3; Ariadne −0,28; Gabriel 9,00 → 8,89. As fichas que entrariam têm média de cerca de 8,3, porque só têm conceitos comuns.

## Execução

- As 24 conversões `pacote1-historico-comum-v1` foram revogadas na tela `/coordenacao/estagio/pontuacao`, pela sessão da Coordenação, com a opção **"Revogar somente a conversão"** (decisão `desfeita` em `internship_score_reviews`). Não houve migração, deploy nem alteração de código.
- O motivo registrado em cada uma foi: *"Fechamento conforme Anexo IV, itens 4.1, 5.1 e 5.2, aplicado a todos os plantões do estágio por decisão da Coordenação de 14/12/2026: ficha sem observação de 50% dos critérios técnicos permanece no histórico pedagógico e fica fora da média numérica. Fica sem efeito, para o fechamento, o aproveitamento excepcional autorizado em 15/10/2026."*
- **Antes:** 533 fichas · 487 notas · 0 pendentes · 24 exceções. **Depois:** 533 fichas · **463 notas** · 0 pendentes · **0 exceções**.
- As fichas dos oficiais, os conceitos, as horas, as escalas e as demais 463 notas foram preservados. As revisões ficam em tabelas com RLS exclusiva da Coordenação; nada foi exposto ao aluno.
- As 24 conversões podem voltar com "Restaurar conversão desfeita". Não restaurar sem nova decisão da Coordenação.
- **Conferência:** média geral parcial igual à simulação (Gabriel 9,01 em 12 serviços; Ariadne 8,55; João 9,05; T. Santos 8,81). NFE do Gabriel (8,67 + 9,14 + 9,07) / 3 = 8,96.
- **Efeito previsto na NFE:** 9 cadetes sobem, 7 caem e 14 ficam iguais; variação máxima de 0,09. Gabriel passa da faixa "desempenho superior" para "desempenho esperado". Nenhum cadete fica abaixo de 7,00.

## Pontos de atenção para contestação

- O item 12.1 do Anexo IV fala em efeitos prospectivos, "preservadas as avaliações regularmente realizadas sob critérios anteriormente vigentes". Os conceitos dessas fichas foram preservados. Antes do Anexo não havia regra de pontuação numérica vigente, e os parâmetros só foram fornecidos em 15/10. A ata de fechamento deve registrar essa leitura.
- O Anexo IV, item 6.4, determina duas casas decimais e arredondamento apenas ao final de cada cálculo.
- Instabilidade observada durante a execução: a consulta `internship_score_workspace` estourou o tempo limite (57014) após recargas sucessivas. Nenhuma revogação falhou, mas a tela de pontuação é pesada.

## Publicação ao aluno — 15/12/2026

- Autorizada pela Coordenação em reunião de 15/12/2026. Publicada às 12h24, na tela `/coordenacao/estagio/pontuacao/publicacao`, pela sessão de FRANCIELTON ARAÚJO AMADOR, com o fundamento "Publicação autorizada.".
- **29 cadetes**, versão 1, todas vigentes. As NFE gravadas conferem uma a uma com a prévia (de 8,54 a 9,15; 7 em desempenho superior e 22 em desempenho esperado).
- **J. Borges não foi publicada**, por decisão da Coordenação: 186h de 250h, sem plantão marcado até 31/12. A publicação dela exige nova ação deliberada na mesma tela.
- Conferência: o aluno nº 6 lê a própria nota (9,15, versão 1) por `internship_my_score`, em transação desfeita ao final.
- **Aviso enviado às 12h37:** comunicado "Nota do estágio publicada" (`648d317e-1bf4-41f9-b369-dc0bbe783a45`) aos 29, sem J. Borges, com link para Meu Estágio e a nova opção de push dos Comunicados (implantação `dpl_6ZvcZXcKFUYgQvKEV9BVPxCsbeBp`). Push em 34 aparelhos: 20 entregues, 14 expirados e desativados. **17 cadetes receberam o push**; os outros 12 (nº 2, 3, 4, 6, 7, 8, 9, 10, 12, 16, 22 e 30) veem só o comunicado no app.
- Continuam 15 fichas antigas aguardando o oficial. Se alguma for preenchida, a nota do cadete muda na pontuação interna, mas a publicada só muda com nova publicação.
