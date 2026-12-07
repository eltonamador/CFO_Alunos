# Praia: correção, automação e auditoria — 15/11/2026

## Homologação posterior das onze jornadas parciais — concluída em 15/11

Após autorização expressa do usuário, foram homologados **2.928 minutos (48h48)** nas onze participações de 18/10/2026. A autorização inclui 30 minutos de mobilização nas cinco praias, nenhum tempo de desmobilização, início previsto às 07h45 nos GBMs e a consideração de Rivaldo e Sales. Os horários de saída foram registrados na ficha em minutos completos conforme o total aprovado; pontos originais com segundos e microssegundos permanecem intactos.

A operação usou a RPC existente `internship_homologate_execution`, pela Coordenação ativa FRANCIELTON ARAÚJO AMADOR, em um lote atômico com bloqueio das participações e conferência das fichas vigentes. Não houve alteração de esquema, política, permissão ou aplicativo. Cada crédito é uma nova versão parcial homologada da dispensa anterior; não foi criado outro compromisso. O identificador do lote no atesto é `e7f5eb41-5554-4224-91d5-7d189c892372`. A repetição do mesmo lote reconhece a versão já aplicada e não insere novo crédito; divergência de versão interrompe a operação.

| Cadete | Horas homologadas em 18/10 | Total curricular após o lote |
|---|---:|---:|
| RIVALDO | 6h27 | 156h27 |
| GEOVAN | 2h25 | 140h25 |
| GLEITON | 2h23 | 155h23 |
| ARIADNE | 2h30 | 179h30 |
| SALES | 6h44 | 150h44 |
| SERRA DIAS | 5h47 | 164h47 |
| FREIRE | 5h47 | 170h47 |
| T. SANTOS | 4h17 | 169h17 |
| M. NASCIMENTO | 4h20 | 157h20 |
| ARTUR | 2h55 | 155h55 |
| HAMILTON | 5h13 | 137h06 |

A carga curricular da turma passou de **4.692h para 4.740h48**. Os saldos dos outros 19 cadetes não mudaram. O livro oficial permanece com 400 participações distintas e zero duplicidade. Os 440 registros anteriores conservaram seus hashes; foram inseridas somente onze novas versões, totalizando 451 registros. Nas 26 tabelas/visões conferidas, mudaram apenas as execuções e o livro de carga oficial, como previsto. Escalas, pontos, relatos, avaliações, demais horas e os 240h do apoio CFSD foram preservados.

As três dispensas noturnas de João, Samilo e Caxias continuam com zero horas. Rivaldo e Sales foram considerados pela confirmação expressa da Coordenação; alertas de localização, horários e motivo do relato permanecem documentados nas fontes originais. Nenhuma avaliação técnica ou nota foi criada ou alterada.

**Não repetir o lançamento.** Consultar as versões vigentes ou a referência do lote antes de qualquer nova correção. A prévia registrada mais adiante é histórica e foi posteriormente homologada por esta autorização.

[Autorização e valores aprovados](evidencias/homologacao-parciais-18-10-2026-payload.json) · [Estado anterior preservado](evidencias/homologacao-parciais-18-10-2026-antes.json) · [Comprovante, novas versões e conciliação](evidencias/homologacao-parciais-18-10-2026-concluida.json) · [Lote SQL com proteção contra repetição](../scripts/homologate-internship-partial-18-oct-2026.sql).

## Correção e regra permanente publicadas

Após autorização expressa, as 30 homologações de praia identificadas no levantamento anterior receberam novas versões de 8h para 9h. São 20 cadetes e 30h adicionais. Os registros anteriores permanecem imutáveis. Os horários considerados são 09h30–18h30, com 30 minutos de mobilização e 30 de desmobilização, preservando a escala operacional de 10h–18h e os pontos originais. A justificativa aparece na ficha: determinação da Coordenação para a hora adicional de mobilização e desmobilização.

Durante a preparação foram feitas quatro homologações regulares de GBM por outros fluxos, somando 48h. A linha de base foi atualizada e essas fichas foram preservadas. Assim, a carga da turma passou de 4.662h imediatamente antes do lote para 4.692h depois dele. Os 410 registros anteriores de execução conservaram seus hashes e somente 30 novas revisões foram inseridas. As 14 dispensas com zero horas ficaram intactas. Nas 26 tabelas/visões conferidas, somente execuções e carga oficial mudaram, exatamente pelo lote; pontos (728), relatos (67), avaliações e escalas permaneceram iguais.

A autorização permanente fica registrada, auditada e restrita à Coordenação. O agendador interno executa a cada cinco minutos, sem sessão ou interação manual da Coordenação, e só homologa os serviços de praia integrais abrangidos pela vigência de 15/11/2026: participação ativa publicada de 8h já encerrada, mais os 30 minutos finais; entrada e saída compatíveis; avaliação mais recente respondida/liberada pelo oficial e vinculada ao mesmo contexto; cadete ativo; ausência de ocorrência, passagem de serviço ou conflito com QTS/instrução. Não exige revisão manual da avaliação para conceder as horas. A nota acadêmica e os demais fluxos de avaliação não são modificados.

Os pontos de praia continuam sem raio fixo (`praia_livre`). Registros fora do raio ou imprecisos, horários incompatíveis, falta de pontos, ausência de avaliação, dispensa, jornada parcial, ocorrência ou prova conflitante impedem o crédito integral automático. As participações com execução já existente não são recreditadas. O caminho manual comum de serviço integral de praia também recebe o acréscimo uma única vez quando estiver abrangido pela autorização e sem exceções; correções explícitas e dispensas permanecem preservadas.

O processamento não modifica o JWT de um usuário nem amplia a guarda central de homologação. A execução é privativa do proprietário/agendador do banco; as aplicações são registradas por participação em tabela privada e têm auditoria indicando a autorização permanente. A função de lote histórico teve sua execução pela API autenticada revogada após a correção, mantendo somente o operador do banco e sua verificação de autoridade. Não há novo alerta de segurança em relação à linha de base.

Migração funcional remota `20261115160220`, correspondente a `20261115154212_internship_beach_mobilization_automatic_credit.sql`. Complemento remoto `20261115161733`, correspondente a `20261115161637_internship_beach_correction_operator_only.sql`, restringe a API do lote histórico. Aplicação em `dpl_441p3LRVMJKM7h6LVfXnrpdCizQB`, READY e promovida. Pacote isolado da versão anterior: 1.037 arquivos de fonte, cinco inclusões/alterações verificadas por hash e nenhuma exclusão. 74 testes de aplicação, 60 verificações de PostgreSQL descartável, TypeScript, ESLint e build aprovados. Agendador com execuções reais bem-sucedidas, sem crédito antecipado para os serviços de hoje.

## Auditoria de Plantões realizados

Retrato conferido no banco e no navegador: 391 participações encerradas; 390 fichas com decisão, incluindo 14 dispensas de zero horas; uma ficha sem homologação, Serra Dias no USB iniciado em 14/11 e encerrado em 15/11 às 07h45. Há entrada, saída antecipada para instrução na ABM e convite aguardando o oficial. São 12h previstas ainda não homologadas.

| Filtro | Cartões | Situação conferida |
|---|---:|---|
| Sem homologação | 1 | Serra Dias, 14–15/11, USB; aguarda avaliação e decisão de horas. |
| Avaliação recebida | 2 | Freire e Serra Dias, 18/10; ambos têm dispensa vigente de zero horas e avaliação recebida, relevante para reexaminar o período parcial. |
| Aguardando oficial | 13 | Seis dispensas de 18/10 com convites expirados, seis participações com 63h já homologadas mas referência documental incorreta e avaliação própria pendente, e Serra Dias sem homologação. |
| Sem convite | 16 | Dez apoios CFSD com 120h já homologadas, sem exigência de avaliação técnica; cinco dispensas de 18/10; Cristine em AR de 11/11, 12h homologadas sem ponto ou avaliação própria no acervo digital. |

Os filtros de avaliação e de horas são independentes e sobrepostos. Estar em “Aguardando oficial” não significa necessariamente horas ausentes. A interface, contudo, mistura pendências documentais, dispensas e atividades que não exigem ficha técnica, e pode induzir erro. Convites expirados de dispensas não devem ser renovados por rotina. O selo de zero horas deveria identificar dispensa/decisão, sem sugerir serviço integral cumprido.

Há 30 referências de fichas apontando UUID de avaliação de outra participação: 13 USB, 13 AR e quatro praias. Em 22 casos existe avaliação própria liberada; oito exigem nova conferência do atesto. Cristine/AR de 11/11 está entre os casos sem avaliação própria. A divergência é de rastreabilidade, não prova automática de crédito duplicado ou de serviço não cumprido. As quatro referências de praia já estavam incorretas nas versões anteriores e foram preservadas no lote autorizado. Nenhuma referência foi substituída por suposição nesta auditoria.

“Plantões realizados” apresenta 4.572h nos registros operacionais encerrados. O total curricular é 4.692h: a diferença de 120h corresponde aos dez vínculos ABM/CFSD, corretamente mantidos fora da agenda operacional para não duplicar compromissos. A consulta independente encontrou 400 participações distintas no livro oficial, sem duplicação. A interface deveria deixar explícito esse recorte.

## Suspensão coletiva de 18/10 e períodos parciais

Os registros consultados concentram em 18/10 a suspensão coletiva por falecimento do aluno-soldado. Há 14 decisões vigentes de dispensa, todas com zero horas, apoiadas em determinação expressa registrada em 19/10. Onze têm entrada e saída; João, Samilo e Caxias tinham serviços noturnos e não têm ponto ou comprovação de trabalho cadastrada.

Os onze pares somam 49h44min21s de intervalos brutos entre pontos. Esse valor não é uma proposta pronta de crédito: existem entradas anteriores ao horário oficial e saídas em horários diferentes, além de saída fora do raio do GBM em Rivaldo e Sales. A definição das horas exige conferir apresentação oficial, momento da ordem, tempo efetivamente cumprido e encerramento/desmobilização. Os pontos e relatos constituem a base para essa revisão. Não foram restauradas horas nem alteradas dispensas nesta auditoria.

| Cadete | Serviço | Entrada local | Saída local | Intervalo aproximado |
|---|---|---|---|---|
| Geovan | Praia | 09h31 | 11h55 | 2h24 |
| Artur | Praia | 09h35 | 12h25 | 2h50 |
| Gleiton | Praia | 09h42 | 11h53 | 2h11 |
| T. Santos | USB | 07h40 | 12h02 | 4h23 |
| M. Nascimento | AR | 07h30 | 12h05 | 4h35 |
| Freire | AR | 07h29 | 13h32 | 6h03 |
| Ariadne | Praia | 09h32 | 12h00 | 2h27 |
| Rivaldo | AR | 07h15 | 14h12 | 6h57 |
| Hamilton | Praia | 09h24 | 14h43 | 5h19 |
| Serra Dias | USB | 07h38 | 13h32 | 5h54 |
| Sales | USB | 07h48 | 14h29 | 6h41 |

Horários exibidos até minutos; intervalos aproximados arredondados a partir dos registros com segundos, preservados na evidência. Rivaldo e Sales têm ponto final fora do raio e precisam de confirmação específica. A ficha de Hamilton tem justificativa de acréscimo de uma hora em uma versão de dispensa zerada, outra incoerência documental que não autoriza mudar o crédito por inferência.

Foram conferidas também 135 participações canceladas/substituídas, sem pontos ou execuções associadas no acervo. Os pedidos formais incluem cancelamentos administrativos individuais e de uma escala de praia de 10/10; não foi identificado outro caso de suspensão coletiva com tempo registrado e zerado. Há 47 fichas parciais com crédito positivo, em grande parte com saídas para instrução justificadas pela Coordenação; foram preservadas. Saídas individuais por ordem ou atividade acadêmica não são equivalentes à suspensão coletiva.

## Prévia histórica das horas parciais — posteriormente homologada em 15/11

O usuário confirmou ordem de suspensão via WhatsApp do coordenador e orientou usar o início previsto e a saída individual. Em nova confirmação, esclareceu que os cinco cadetes de praia cumpriram os 30 minutos de mobilização antes do serviço, mas não participaram da desmobilização; também confirmou considerar Rivaldo e Sales. A referência “Sádesh” na fala foi vinculada a Sales, o cadete previamente destacado com Rivaldo.

Critério vigente desta prévia de 18/10: USB/AR começam às 07h45; praias começam às 09h30, incluindo os 30 minutos confirmados anteriores à escala operacional de 10h. O término é a saída individual registrada, sem acréscimo de desmobilização. Todas as saídas ocorreram antes do fim previsto. Entradas reais e alertas de localização permanecem como fatos históricos. A mensagem original e a hora única de emissão da ordem não foram recuperadas; a existência da ordem e o critério adotado foram confirmados pelo usuário. A referência administrativa de 19/10 não foi usada como horário de suspensão de 18/10.

| Cadete | Serviço | Entrada real | Início considerado | Saída registrada | Prévia em minutos completos |
|---|---|---|---|---|---:|
| **RIVALDO — considerado** | AR · 2º GBM | 07:15:47 | 07:45:00 | 14:12:20 | 6h27 |
| GEOVAN | Praia · Cidade Nova | 09:31:42 | 09:30:00 | 11:55:49 | 2h25 |
| GLEITON | Praia · Curiaú | 09:42:42 | 09:30:00 | 11:53:53 | 2h23 |
| ARIADNE | Praia · Araxá | 09:32:40 | 09:30:00 | 12:00:09 | 2h30 |
| **SALES — considerado** | USB · 2º GBM | 07:48:52 | 07:45:00 | 14:29:46 | 6h44 |
| SERRA DIAS | USB · 5º GBM | 07:38:13 | 07:45:00 | 13:32:16 | 5h47 |
| FREIRE | AR · 5º GBM | 07:29:23 | 07:45:00 | 13:32:34 | 5h47 |
| T. SANTOS | USB · 1º GBM | 07:40:24 | 07:45:00 | 12:02:57 | 4h17 |
| M. NASCIMENTO | AR · 1º GBM | 07:30:07 | 07:45:00 | 12:05:27 | 4h20 |
| ARTUR | Praia · Perpétuo Socorro | 09:35:36 | 09:30:00 | 12:25:56 | 2h55 |
| HAMILTON | Praia · Fazendinha | 09:24:27 | 09:30:00 | 14:43:07 | 5h13 |

**Total revisto: 48h48 (2.928 minutos completos por participação).** São 2h30 a mais que a primeira prévia de 46h18, exatamente 30 minutos por cada uma das cinco praias. Os nove cadetes sem alerta de saída fora do raio somam 35h37; Rivaldo e Sales somam 13h11 e estão considerados pela confirmação expressa do usuário. Na etapa de prévia não houve homologação; a autorização posterior foi executada e consta no início deste documento. Antes da conversão em minutos inteiros, a apuração soma 48h54min19,233556s; segundos e microssegundos permanecem na evidência. Minutos completos são a convenção desta prévia, sem definir regra definitiva de arredondamento.

- **Rivaldo — considerado:** prévia de 6h27, de 07h45 até a saída de 14h12min20s. O ponto de saída está a aproximadamente 3.464 m do 2º GBM (raio de 200 m) e o relato menciona instrução na ABM. Esses fatos permanecem registrados; o usuário confirmou considerar a participação, resolvendo a pendência para a prévia.
- **Sales — considerado:** prévia de 6h44, de 07h45 até a saída de 14h29min46s. A entrada real foi às 07h48min52s e o ponto de saída está a aproximadamente 4.838 m do 2º GBM (raio de 200 m). O relato menciona liberação por luto. A confirmação expressa do usuário permite considerar a participação na prévia com o início previsto, preservando as diferenças documentais.
- As cinco praias recebem os 30 minutos anteriores completos, por confirmação de cumprimento, inclusive quando a marcação de entrada ocorreu após 09h30. Nenhum tempo após a saída foi incluído. A regra publicada para serviços integrais permanece preservada.
- Freire e Serra Dias possuem avaliação própria respondida pelo oficial. Pontos, relatos, avaliações e confirmações desta conversa permanecem identificados como fontes distintas, sem criação de avaliações retroativas.
- Hamilton mantém a observação histórica de mobilização em ficha zerada; nenhum crédito foi lançado nesta revisão.
- João, Samilo e Caxias continuam fora da prévia, com os três serviços noturnos sem ponto e a dispensa vigente preservada.

A validação independente em SQL confirmou todos os valores em minutos e microssegundos, os 150 minutos de mobilização e a ausência de acréscimo de desmobilização. A consulta final encontrou o mesmo recorte de 14 participações e respectivos plantões, 22 pontos, 15 versões de ficha, onze relatos e dez avaliações. Naquela etapa de prévia, as 14 dispensas continuavam com zero horas e não foi gravada homologação, escala, ponto, convite ou avaliação. Onze delas foram retificadas posteriormente, conforme a seção de homologação concluída no início deste documento.

[Entrada da consulta e confirmações do critério](evidencias/previa-horas-parciais-18-10-2026-input.json) · [Prévia nominal e cálculo exato](evidencias/previa-horas-parciais-18-10-2026.json) · [Validação independente e preservação](evidencias/previa-horas-parciais-18-10-2026-validacao.json) · [Cálculo local reproduzível](../scripts/preview-internship-partial-18-oct-2026.py).

## Serviços de 15/11

QTS 024: Direito Administrativo (prova), das 09h30 às 12h, ABM. Apresentação às 08h foi informada pelo usuário nesta conversa. Na consulta final de 15/11 às 13h30 (America/Belem), oito dos 14 serviços iniciados no dia tinham entrada após a prova e nenhum tinha saída: praia — Gleiton (13h19), Hamilton (13h26), J. Borges (13h27) e Artur (13h28); GBM — Juliana (13h22), Geovan (13h24), M. Nascimento (13h25) e P. Amaral (13h25). Ariadne, Fernandes e Carolina ainda não tinham ponto nos serviços diurnos. Pablo, V. Martins e Giovanna estavam previstos para USB às 19h45. Esses pontos mostram retorno individual de parte dos cadetes, sem comprovar jornada integral nem determinação geral de retorno. Ausência de ponto nos demais não prova ausência ou cancelamento. As escalas não foram canceladas.

Os cinco serviços iniciados na noite de 14/11 têm entrada e saída; quatro já foram homologados com 12h por decisões anteriores, e Serra Dias permanece pendente. A automação de praia impede a homologação integral nos serviços de 15/11 por conflito com a prova e entradas tardias; eventual atividade parcial exige apuração de seus registros após o encerramento.

[Evidências, versões, hashes, lista de referências e consultas](evidencias/praia-correcao-automatica-e-auditoria-2026-11-15.json).
