# Monitoramento, Excel e PDF — 15/11/2026

Publicação autorizada e concluída em `dpl_Ez4Eqru2rzrhp7t2vGCxHTXtbbxb`, READY e promovida ao endereço principal. Nenhuma migração ou escrita de dados realizada nesta entrega. As 20 participações T5 já estavam homologadas e continuam com 12h cada, total de 240h de Liderança para 18 cadetes.

## Origem do aviso de descanso

A consulta autenticada encontrou um único intervalo abaixo de 24h e nenhuma sobreposição: Cristine encerrou USB em 27/10 às 06h e iniciou apoio ao CFSD às 18h, com intervalo de 12h. O atesto histórico registrado pela Coordenação identifica precisamente o cadete, a participação USB anterior e o período de apoio; não é inferido apenas pelo nome ou por haver uma homologação.

O painel conserva o intervalo no diagnóstico e permite expandir os dois serviços, datas e origem do atesto. Distingue ocorrências com atesto histórico das que ainda exigem conferência. O histórico não muda o descanso mínimo de 24h nas novas gerações e não altera o USB ou suas horas. Serviços contíguos continuam unidos; sobreposições permanecem sem atesto de descanso.

## Apresentação

Gráfico circular ao lado dos cards mostra cumprimento do mínimo individual agregado: 4.614h de 7.500h, 61,5% cumpridos e 38,5% restantes (2.886h). O excesso de um cadete não abate o saldo de outro. Horas pendentes (72h) e futuras (76h) permanecem separadas, já dentro do saldo a cumprir, sem antecipar crédito. A necessidade semanal identifica turma inteira e média por cadete. Uma barra separada mostra o prazo transcorrido até 13/12/2026; prazo e necessidade semanal são recalculados conforme a consulta.

Componentes de apresentação renderizados no servidor, sem nova biblioteca de gráficos, requisição no cliente ou fluxo de gravação. Gráfico com descrição acessível e prazo com semântica de progresso; layout segue a grade responsiva do projeto.

## Relatórios conferidos

- Excel: removida a célula vazia inicial de `applyHeaderRow`. Cabeçalhos do resumo agora em A6:N6 e agenda em A1:Q1, alinhados aos dados. O arquivo baixado após publicação coincidiu com a consulta atual dos 30 cadetes; 7.436 células de dados e fórmulas permaneceram iguais à exportação anterior à correção.
- PDF efetivamente baixado: 80 páginas, todos os 30 totais individuais iguais ao banco e ao Excel, dez participações diretas CFSD e dez vínculos ABM. Resumo e seção ABM renderizados e inspecionados visualmente, sem cortes.
- A nota específica da seção ABM estava sendo passada como subtítulo de tabela e desaparecia na aplicação do cabeçalho geral. Agora é legenda visível e repetida nas páginas da seção: créditos já incluídos no total curricular, sem somar novamente.
- Consulta de origem: 20 créditos oficiais distintos de 720 minutos, zero vínculos ABM acrescentados à agenda operacional e nenhuma nova homologação.

## Verificação e preservação

Cópia isolada de 1.029 arquivos da versão anterior, conferidos por SHA-1, com 12 arquivos novos/alterados autorizados. Publicados 1.035 arquivos de fonte, sem exclusões ou divergências em relação ao pacote conferido. Demais trabalhos locais não foram publicados. Projeto e equipe corretos, Node 24, build de produção testado antes de promoção.

50 testes direcionados aprovados; os 38 testes dos relatórios foram repetidos após o ajuste de legenda do PDF. TypeScript, ESLint focado e compilação remota aprovados. Gráfico e detalhamento histórico conferidos no navegador autenticado da Coordenação; sem erro de console observado. Contagens e hashes de 24 tabelas/visões idênticos antes e depois, incluindo escalas, participações, homologações, créditos ABM e atesto histórico.

[Evidência estruturada, hashes e auditoria dos arquivos](evidencias/estagio-monitoramento-relatorios-2026-11-15.json).
