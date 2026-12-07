# Estágio CFO 2026.1: prazo, carga e distribuição dos serviços

Diagnóstico de 07/10/2026, 06h35 (America/Belem), e plano de implementação. Fonte: leitura do projeto Supabase `cfo-alunos-prod` (`waspsdnnxbpdwnyeqtxb`) e do código deste repositório. Este é um retrato; escalas, homologações e remanejamentos posteriores mudam os resultados.

## Resumo para decisão

- Os 30 cadetes matriculados têm **939 h homologadas** de **7.500 h mínimas** da turma (12,5%). Restam **6.561 h oficiais**. Existem **132 h previstas em 11 participações encerradas sem homologação** e **432 h em 33 participações futuras publicadas**. Essas 564 h não podem ser somadas ao total oficial antes da execução e homologação.
- O programa termina em **13/12/2026**. A última participação publicada termina em **12/10/2026**. Por isso, nenhuma data de conclusão está confirmada pela escala atual. Para alcançar o mínimo, a turma precisa homologar aproximadamente **680 horas-cadete por semana** até o fim; por cadete, a necessidade atual varia de **19,9 a 24,6 h/semana**.
- Se o ritmo homologado desde o início do programa fosse mantido sem mudança, **11 dos 30** alcançariam 250 h até 13/12. Esta extrapolação usa apenas 11 dias de história, atravessa semanas parciais e ignora a escala ainda não publicada; é um **cenário exploratório**, não uma previsão confiável nem um juízo sobre desempenho pessoal.
- Não apareceu sobreposição ou intervalo inferior a **24 h** entre os serviços ativos **com horário conhecido** de estágio e permanência. O menor intervalo encontrado foi 24 h; há cinco intervalos de exatamente 24 h, distribuídos entre quatro cadetes. Há 82 atribuições ABM publicadas só por data, mas **todas são anteriores ao início deste estágio** (25/05–15/09); elas não afetam essa conferência de 26/09–12/10. QTS e outras obrigações externas ainda impedem afirmar que todo o intervalo foi folga efetiva.
- Nos três fins de semana cobertos pela escala publicada, **9 cadetes têm os três comprometidos**, **18 têm dois** e **3 têm um**. A carga com horário em sábados e domingos vai de **10h15 a 48h** por cadete. Não há atribuições ABM só por data nesses três fins de semana. A diferença merece revisão na próxima escala, respeitando indisponibilidades, tipo de serviço, instruções e escolhas justificadas.

## Definições e limites da conferência

O programa publicado começa em 26/09/2026, exige **250 h** (`required_minutes = 15000`), tem meta nominal de **252 h** (`target_minutes = 15120`) e encerra em 13/12/2026. A consulta encontrou 32 registros vinculados à turma: 30 `matriculado`, 1 `excluido` e 1 `outro`. Todas as tabelas abaixo incluem somente os 30 matriculados não excluídos logicamente.

**H** = minutos aprovados em fichas `homologado`, usando apenas a versão terminal de cada cadeia de retificações; **P** = carga planejada de participação publicada já encerrada e ainda sem homologação; **F** = carga planejada de participação publicada futura. Participações canceladas e substituídas não entram. **H** é a única coluna que reduz o saldo curricular. `H+P+F` é carga comprometida para planejamento, sujeita a falta, ajuste de horário e decisão administrativa. Permanência e serviço ABM **nunca** entram nas 250 h.

O cenário de data usa `H / 11,27 dias` desde 26/09 às 00h até 07/10 às 06h35 como ritmo diário constante e projeta `250 h - H`. É uma extrapolação linear frágil. As datas são arredondadas ao dia, sem simular disponibilidade, vagas, QTS, descanso, fim de semana, faltas nem futuras homologações. “Até o prazo” significa até o fim civil de 13/12, não garantia de emissão de termo. O ritmo necessário usa o tempo de 07/10 às 06h35 até o fim civil de 13/12. Todas as datas e fatias de fim de semana usam `America/Belem`.

Para descanso, foram unidos os intervalos de participações ativas em turnos publicados e os serviços de permanência confirmados com início/fim conhecidos. Pares contíguos representam uma jornada contínua. A coluna “menor intervalo” é o mínimo **entre serviços conhecidos**, e `—` significaria ausência de dois serviços comparáveis. O histórico ABM só por data é anterior ao programa e não foi convertido artificialmente em horas nem em repouso. Se houver novo serviço ABM sem horário durante o programa, ele deve entrar como bloqueio por data, sem presumir duração. “Fim de semana” conta sábado e domingo como um só, com apenas os minutos efetivamente sobrepostos a esses dias; sexta à noite entra somente após meia-noite. A escala publicada cobre os fins de semana de 26/09, 03/10 e 10/10.

## Carga e cenário de término por cadete

`H / P / F` em horas. “Necessário” é a média semanal **a homologar daqui até 13/12**. “Ritmo” é a média semanal homologada desde 26/09. A comparação das duas colunas é sinal de planejamento, pois a amostra é curta. Cada linha ainda precisa de novos plantões: o maior total comprometido é 93 h, abaixo das 250 h.

| Nº · cadete | H / P / F | Ritmo h/sem | Necessário h/sem | Data no ritmo atual* |
| --- | ---: | ---: | ---: | --- |
| 01 · RIVALDO | 24 / 0 / 0 | 14,9 | 23,4 | 21/01/2027 |
| 02 · IAN LIMA | 24 / 12 / 12 | 14,9 | 23,4 | 21/01/2027 |
| 03 · P. AMARAL | 36 / 0 / 12 | 22,4 | 22,1 | 13/12/2026 |
| 04 · V. MARTINS | 36 / 0 / 24 | 22,4 | 22,1 | 13/12/2026 |
| 05 · SABRINA | 33 / 0 / 24 | 20,5 | 22,4 | 20/12/2026 |
| 06 · CAXIAS | 21 / 0 / 12 | 13,0 | 23,7 | 07/02/2027 |
| 07 · GABRIEL | 30 / 12 / 12 | 18,6 | 22,7 | 28/12/2026 |
| 08 · PABLO | 24 / 0 / 12 | 14,9 | 23,4 | 21/01/2027 |
| 09 · CRISTINE | 24 / 12 / 12 | 14,9 | 23,4 | 21/01/2027 |
| 10 · GEOVAN | 33 / 12 / 0 | 20,5 | 22,4 | 20/12/2026 |
| 11 · GLEITON | 33 / 0 / 12 | 20,5 | 22,4 | 20/12/2026 |
| 12 · FERNANDES | 24 / 24 / 12 | 14,9 | 23,4 | 21/01/2027 |
| 13 · GIOVANNA | 36 / 0 / 12 | 22,4 | 22,1 | 13/12/2026 |
| 14 · ARIADNE | 57 / 0 / 36 | 35,4 | 19,9 | 14/11/2026 |
| 15 · CAMPOS | 48 / 0 / 12 | 29,8 | 20,9 | 23/11/2026 |
| 16 · DIAS JUNIOR | 45 / 12 / 12 | 27,9 | 21,2 | 27/11/2026 |
| 17 · SALES | 30 / 0 / 12 | 18,6 | 22,7 | 28/12/2026 |
| 18 · SERRA DIAS | 30 / 0 / 12 | 18,6 | 22,7 | 28/12/2026 |
| 19 · FREIRE | 24 / 0 / 0 | 14,9 | 23,4 | 21/01/2027 |
| 20 · T. SANTOS | 24 / 12 / 0 | 14,9 | 23,4 | 21/01/2027 |
| 21 · JOAO | 33 / 0 / 12 | 20,5 | 22,4 | 20/12/2026 |
| 22 · SAMILO | 36 / 0 / 0 | 22,4 | 22,1 | 13/12/2026 |
| 23 · M. NASCIMENTO | 36 / 0 / 24 | 22,4 | 22,1 | 13/12/2026 |
| 24 · ARTUR | 45 / 0 / 24 | 27,9 | 21,2 | 27/11/2026 |
| 25 · FREDSON | 24 / 12 / 12 | 14,9 | 23,4 | 21/01/2027 |
| 26 · SILVA NUNES | 36 / 0 / 24 | 22,4 | 22,1 | 13/12/2026 |
| 28 · J. BORGES | 33 / 12 / 36 | 20,5 | 22,4 | 20/12/2026 |
| 29 · CAROLINA | 12 / 0 / 12 | 7,5 | 24,6 | 18/05/2027 |
| 30 · JULIANA | 36 / 0 / 12 | 22,4 | 22,1 | 13/12/2026 |
| 31 · HAMILTON | 12 / 12 / 36 | 7,5 | 24,6 | 18/05/2027 |

\* **Não é data prometida.** Se as 11 fichas pendentes forem homologadas, vários ritmos mudarão imediatamente. A data de Hamilton, por exemplo, não considera as 36 h futuras já publicadas; a de Carolina considera apenas as 12 h homologadas e não prevê novas vagas após 12/10. A data serve para mostrar a sensibilidade do prazo ao ritmo, não para classificar o cadete.

## Serviço, fim de semana e descanso por cadete

“Estágio” é a quantidade de participações ativas publicadas. “Permanência” são horas de serviços confirmados com horário, separadas da carga curricular. “FDS” e “h FDS” usam estágio + permanência **com horário**. As 82 atribuições ABM só por data pertencem a maio, junho ou 09–15/09; nenhuma está nos três fins de semana analisados. A permanência com horário soma 24 participações na turma. O menor intervalo não descreve aula, deslocamento ou repouso real fora do sistema.

| Nº · cadete | Estágio | Permanência | FDS | h FDS | Menor intervalo |
| --- | ---: | ---: | ---: | ---: | ---: |
| 01 · RIVALDO | 2 | 48 h | 2 | 24h00 | 37h45 |
| 02 · IAN LIMA | 4 | 0 h | 2 | 24h00 | 58h15 |
| 03 · P. AMARAL | 4 | 24 h | 2 | 36h00 | 48h00 |
| 04 · V. MARTINS | 5 | 24 h | 3 | 34h15 | 24h00 |
| 05 · SABRINA | 5 | 24 h | 3 | 30h15 | 36h00 |
| 06 · CAXIAS | 3 | 48 h | 2 | 20h00 | 36h00 |
| 07 · GABRIEL | 5 | 0 h | 3 | 40h00 | 28h00 |
| 08 · PABLO | 3 | 24 h | 2 | 22h15 | 58h15 |
| 09 · CRISTINE | 4 | 24 h | 3 | 48h00 | 48h00 |
| 10 · GEOVAN | 4 | 24 h | 3 | 30h15 | 28h00 |
| 11 · GLEITON | 4 | 48 h | 2 | 44h00 | 24h00 |
| 12 · FERNANDES | 5 | 0 h | 2 | 24h00 | 58h15 |
| 13 · GIOVANNA | 4 | 0 h | 1 | 12h00 | 58h15 |
| 14 · ARIADNE | 6 | 0 h | 3 | 28h30 | 28h00 |
| 15 · CAMPOS | 4 | 24 h | 2 | 20h30 | 49h45 |
| 16 · DIAS JUNIOR | 5 | 0 h | 2 | 18h15 | 28h00 |
| 17 · SALES | 4 | 0 h | 2 | 28h00 | 28h00 |
| 18 · SERRA DIAS | 4 | 0 h | 2 | 28h00 | 28h00 |
| 19 · FREIRE | 2 | 24 h | 2 | 24h00 | 109h45 |
| 20 · T. SANTOS | 3 | 48 h | 2 | 36h00 | 24h00 |
| 21 · JOAO | 4 | 24 h | 3 | 44h00 | 28h00 |
| 22 · SAMILO | 2 | 24 h | 1 | 10h15 | 46h15 |
| 23 · M. NASCIMENTO | 5 | 0 h | 2 | 24h00 | 37h45 |
| 24 · ARTUR | 5 | 24 h | 2 | 18h15 | 28h00 |
| 25 · FREDSON | 4 | 24 h | 3 | 46h15 | 24h00 |
| 26 · SILVA NUNES | 4 | 0 h | 2 | 22h15 | 58h15 |
| 28 · J. BORGES | 6 | 24 h | 3 | 28h30 | 28h00 |
| 29 · CAROLINA | 2 | 24 h | 1 | 10h15 | 61h45 |
| 30 · JULIANA | 4 | 24 h | 2 | 22h15 | 34h15 |
| 31 · HAMILTON | 4 | 24 h | 2 | 34h15 | 25h45 |

### Interpretação operacional

1. **Carga:** a diferença de horas oficiais entre cadetes é de 45 h (12 a 57 h). Considerando também pendências e futuro publicado, a diferença sobe para 69 h (24 a 93 h). Isso não prova distribuição incorreta: a escala é parcial, há modalidades de duração diferente, uma indisponibilidade estruturada e restrições de serviço. Mas a próxima geração deveria mostrar explicitamente quem fica abaixo da trajetória necessária ao prazo antes de escolher entre cadetes elegíveis.
2. **Fichas:** a prioridade imediata é conferir as 11 participações encerradas sem homologação, especialmente Fernandes (2) e os cadetes com 1. Os 132 h são potencial máximo planejado, não horas realizadas confirmadas. A análise do prazo deve mostrar a diferença entre atraso de registro e atraso de escala.
3. **Fim de semana:** as maiores cargas conhecidas são CRISTINE (48 h), FREDSON (46h15), GLEITON e JOAO (44 h). GIOVANNA tem 12 h; SAMILO e CAROLINA, 10h15. Antes de compensar, conferir impedimentos, tipo de atividade e as escolhas manuais. No próximo fim de semana, preferir elegíveis com menor compromisso acumulado, sem usar a igualdade bruta como regra rígida.
4. **Descanso:** V. MARTINS, GLEITON, T. SANTOS e FREDSON aparecem no piso de 24 h; GLEITON tem duas ocorrências exatas. O limite atual é três em 28 dias. Não há infração identificada nos horários conhecidos, mas um painel deve destacar o piso e recalcular quando houver retificação, substituição ou permanência nova.
5. **Capacidade:** a semana cheia de 28/09 teve 656 horas-cadete publicadas. A necessidade média restante está perto de 680 h/semana. Esta comparação indica que a capacidade precisa ser acompanhada semanalmente; uma única semana não comprova que haverá vagas, oficiais, locais e descanso suficientes até dezembro. A semana de 05/10 e a de 12/10 ainda não são comparáveis porque a escala publicada está incompleta.

## Plano de implementação

### Entrega 1 — fonte única e indicadores verificáveis

Criar um caso de uso de leitura em `src/modules/internship-management/application/` e funções puras em `domain/` para montar um `CadetMonitoringSnapshot`. Reutilizar as consultas existentes do módulo e a semântica de `internship_coordination_workload`, mas separar **homologado**, **encerrado pendente**, **futuro publicado** e **sem escala**. A versão terminal das fichas deve ser escolhida por `revision_of_id`, jamais somando retificações. No planejamento, contar uma vez por participação: minutos aprovados se houver homologação, senão minutos previstos. Permanência deve aparecer em coluna própria; ABM sem horários deve aparecer em contagem de dias, não em horas estimadas.

Expor o resultado somente à Coordenação e aos administradores ativos autorizados do estágio, com verificação no servidor e política/RPC compatível; o aluno poderá ver apenas o próprio saldo se isso for incluído depois. Evitar `service_role` no browser. Nenhuma tabela nova é necessária para o retrato calculado. Se forem desejados fechamentos mensais auditáveis, acrescentar posteriormente snapshots imutáveis com data de corte, versão da regra, parâmetros e RLS por perfil. Verificar índices nas junções por programa, aluno, status e revisão antes de otimizar.

**Aceite:** 30 linhas para a turma atual; soma de horas oficiais igual ao controle existente; alteração/cancelamento/retificação refletida uma única vez; ausência de hora inventada para ABM; acesso negado aos perfis sem autorização.

### Entrega 2 — monitor de prazo e equidade

Criar `/coordenacao/estagio/monitoramento`, com ligação a partir de **Estágio** e **Relatórios do estágio**. Mostrar no topo: horas oficiais e saldo da turma, carga pendente, futuro publicado, última data coberta pela escala e necessidade semanal até 13/12. Na tabela dos 30 cadetes: H/P/F, saldo para 250 e para 252 h, ritmo recente, horas semanais necessárias, faixa de término, nível de confiança, número de fins de semana, horas nesses dias, maior sequência de fins de semana, menor descanso conhecido, descansos exatos de 24 h, serviços ABM sem horário, indisponibilidades e link para fichas/agenda. Filtros: prazo, pendência, carga, fim de semana e descanso; ordenar por maior risco. A ficha detalhada deve explicar quais turnos e restrições compõem cada indicador.

Usar três camadas de prazo, sempre rotuladas: **confirmado até a escala publicada** (horas homologadas e turnos futuros condicionais); **cenário no ritmo recente** (extrapolação); **ritmo necessário** para cumprir 250/252 h no prazo. Antes de duas semanas completas de dados e pelo menos três plantões homologados por cadete, exibir “amostra insuficiente” para a previsão pessoal; o cenário exploratório pode ficar disponível apenas para Coordenação, com seus pressupostos visíveis. Após esse mínimo, usar janela móvel de 28 dias e apresentar faixa de sensibilidade de ritmo (por exemplo, 75% e 125% do observado), identificada como **cenário**, não intervalo estatístico de confiança. Se o ritmo for zero ou faltar calendário futuro, exibir “sem data estimável”. Recalcular após publicação, cancelamento, remanejamento e homologação. Nunca contar serviço futuro como concluído.

**Aceite:** nenhum cadete marcado concluído antes de 250 h homologadas; 252 h mostradas como meta separada; data não apresentada como promessa; prazo e fuso consistentes; a pessoa consegue abrir os turnos que justificam um alerta.

### Entrega 3 — auditoria de folgas e distribuição

Aplicar a função já existente de união de intervalos de serviço aos turnos de estágio e permanência. Medir repouso anterior/posterior, ocorrência de intervalo exato de 24 h na janela móvel de 28 dias, fins de semana distintos, consecutivos e minutos em cada um, horas noturnas e dias de serviço. Exibir **sem informação suficiente** quando só houver atribuição ABM por data ou QTS não publicado; “sem serviço publicado” não equivale a folga garantida. Separar bloqueios obrigatórios (conflito, instrução, 24 h, limite 3/28) de preferências de equidade (mais descanso, menos fins de semana e carga equilibrada).

Acrescentar à prévia da escala o **efeito antes/depois** por cadete e na turma: carga comprometida, prazo necessário, fins de semana, intervalo mínimo e alertas. Para decidir justiça entre pessoas, comparar apenas cadetes elegíveis ao mesmo posto e período; mostrar o motivo da inelegibilidade. O algoritmo de sugestões continua subordinado às restrições e à decisão motivada da Coordenação. Não remanejar automaticamente escalas já publicadas.

**Aceite:** fins de semana que atravessam a meia-noite contados uma vez, sábado/domingo fatiados no fuso local, pares contíguos unidos, 24h exatas contadas, 24h01 não contadas como piso, inserção entre serviços futuros conferida dos dois lados, ABM sem horário não convertido em horas.

### Entrega 4 — relatório e rotina de acompanhamento

Adicionar exportação PDF/Excel em **Relatórios do estágio** com uma linha por cadete, totais da turma, parâmetros, data de corte, cobertura de escalas, critérios de cálculo e avisos de dados ausentes. Manter os relatórios individuais existentes; o novo documento é o **relatório gerencial de prazo e equidade**. Permitir uma comparação semanal salva pela Coordenação, de modo que uma verificação futura mostre o que mudou desde a anterior sem reescrever o histórico. Uma rotina semanal sugerida é: fechar fichas pendentes, verificar cobertura publicada para as próximas 2–4 semanas, conferir capacidade até 13/12, revisar alertas de descanso e fins de semana, ajustar a próxima escala com prévia, registrar decisões.

**Aceite:** PDF e Excel reproduzem o mesmo snapshot visto na tela; filtros e data de corte ficam explícitos; nenhuma informação sensível de outro cadete chega ao perfil de aluno ou instrutor; testes de autorização e RLS cobrem exportações e snapshots.

## Ordem prática de execução

1. **Agora, sem código novo:** conferir as 11 participações encerradas e publicar calendário adicional além de 12/10; revisar manualmente os extremos de carga e fins de semana com as restrições reais. Não creditar automaticamente as 132 h pendentes.
2. **Primeira implementação:** Entrega 1 e a tabela básica da Entrega 2, com testes de reconciliação de horas e de permissões. Isso já cria o lugar de conferência futura.
3. **Depois:** cenários de prazo e auditoria de descanso/fim de semana; validar as regras com casos de retificação, passagem de serviço, indisponibilidade e serviços sem horário.
4. **Por fim:** prévia de efeito da escala, exportação e snapshots semanais. Validar com uma semana operacional completa antes de usar os alertas para decisões de distribuição.

## Evidência técnica e verificações recomendadas

- Base: `public.internship_programs`, `students`, `internship_shifts`, `internship_assignments`, `internship_execution_records`, `duty_rosters`, `duty_assignments`, `duty_permanence_services` e `internship_student_blackouts`. Na leitura atual: 120 participações ativas em turnos publicados; 85 registros de execução brutos para 76 participações, com 9 retificações; 24 serviços de permanência com horário no período do programa. Há também 82 atribuições ABM publicadas apenas por data entre matriculados, todas em maio, junho ou 09–15/09, fora do estágio.
- Código de referência: `src/modules/internship-management/domain/workload.ts`, `rotation.ts`, `rotationFairness.ts`; `src/app/(app)/coordenacao/estagio/page.tsx`; `src/app/(app)/coordenacao/estagio/relatorios/page.tsx`; `src/lib/reports/internship-report-data.ts`. Regras de negócio: [plano do módulo](PLANO_MODULO_CONTROLE_ESTAGIO.md), [rodízio e descanso](ESTAGIO_RODIZIO_DESCANSO.md), [cinco etapas](ESTAGIO_CINCO_ETAPAS.md).
- Reconciliar o snapshot calculado com a RPC `internship_coordination_workload` e com os relatórios existentes. Testar especialmente: revisão de ficha, saída antecipada com minutos aprovados diferentes do realizado, cancelamento, substituição, plantão em andamento, dupla jornada contígua, serviço noturno e data de fechamento do programa.
- A checagem aqui foi **somente leitura** da base online e do código. Não foi publicada escala, homologada ficha nem alterado dado operacional. A ausência de intervalo menor que 24 h vale apenas para os intervalos ativos com horário conhecido nesta fotografia; não certifica obrigações externas ou histórico arquivado.

## Implementação iniciada em 07/10/2026

- **Entregue no código:** monitor de Coordenação em `/coordenacao/estagio/monitoramento`, com leitura das RPCs existentes, acesso controlado no servidor, horas homologadas/pendentes/futuras separadas, saldo para 250 e 252 h, ritmo recente e necessário, cenário de prazo com faixa de sensibilidade, fins de semana e descansos conhecidos. Permanência prevista ou confirmada de escala publicada entra na análise de serviço, mas não nas horas curriculares; ABM sem horário fica em dias, sem horas presumidas.
- **Entregue no código:** filtros, links para agenda e fichas, prévia simples do efeito da escolha de cadete na escala, exportação gerencial PDF/Excel e retrato JSON para comparação manual entre semanas. O arquivo de comparação contém identificadores e números por cadete; deve ser guardado pela Coordenação. A comparação não é um fechamento imutável nem cria registro no banco.
- **Verificado localmente:** tipos, lint, testes unitários de cálculo/exportação e testes de negação de acesso ao relatório para perfis não autorizados. Ainda é necessária conferência funcional com uma conta real da Coordenação antes de usar os alertas em decisões operacionais.
- **Próximos incrementos:** detalhar por turno a origem de cada alerta, incluir indisponibilidades e horas noturnas com critério aprovado, ampliar a prévia para impacto na turma e elegibilidade por posto, validar a reconciliação após retificações/remanejamentos reais e decidir se serão necessários fechamentos semanais imutáveis com RLS. Até lá, a faixa de término permanece cenário exploratório, e ausência de serviço visível não prova folga.
