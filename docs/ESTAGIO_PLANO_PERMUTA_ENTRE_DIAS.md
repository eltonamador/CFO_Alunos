# Plano de implantação — permuta de plantões publicados em dias diferentes

**Planejamento aprovado e implementado em 15/10/2026.** A implantação da funcionalidade não executa automaticamente nenhuma permuta real nem altera as escalas publicadas.

## Decisão de escopo

Permitir que dois cadetes troquem entre si **plantões futuros, publicados e ainda não executados** de datas diferentes, mediante solicitação e homologação da Coordenação. Cada plantão conserva data, horário, local e função; muda apenas o cadete designado. A solicitação não altera a escala.

Na primeira versão, a permuta **entre dias** somente poderá juntar plantões do mesmo programa, da **mesma modalidade de estágio** (mesmo `activity_type_id`) e da **mesma duração prevista** (`planned_minutes`). Pode envolver GBMs diferentes. Essa restrição mantém exatamente a mesma reserva curricular de cada cadete e a distribuição de horas da turma. Não muda o gerador, sua prioridade por menor carga comprometida ou os critérios de escolha de novas vagas. Permutas **do mesmo dia** continuam com as regras atuais, inclusive as modalidades e durações hoje aceitas.

Não limitar a troca à mesma semana: duas datas de semanas ou meses diferentes devem funcionar, desde que todos os critérios sejam atendidos e os recortes de PDF de ambas sejam tratados. A interface deve consultar as duas datas escolhidas, sem carregar indiscriminadamente todo o calendário.

## Critérios que continuam obrigatórios

| Critério | Como preservar |
| --- | --- |
| Elegibilidade e autorização | Dois cadetes distintos, dois plantões distintos do mesmo programa, publicados, futuros, com participação ativa e sem ficha de execução. Gestão delegada pode solicitar; somente Coordenação homologa. Conferir no servidor/RPC, não apenas no formulário. |
| Conflitos e disponibilidade | Revalidar os dois destinos contra demais estágios, Dia ao 1º Ano/ABM, QTS, impedimentos, indisponibilidade, capacidade e janelas de disponibilidade. |
| Descanso | Manter o mínimo de 24h, inclusive para plantões que atravessam a meia-noite, e o limite de três intervalos **exatos** de 24h em 28 dias. Usar o fuso do programa. |
| Equidade | Para a permuta entre dias, exigir mesma modalidade e duração no banco e mostrar horas homologadas, reservas e projeção antes/depois. Nenhum crédito homologado muda; a reserva de cada cadete conserva a quantidade de horas. Mostrar também noites, fins de semana e intervalo até os plantões vizinhos para decisão da Coordenação. |
| Integridade | Impedir pedidos/alterações concorrentes incompatíveis. Revalidar na homologação sob bloqueio; se qualquer destino falhar, desfazer toda a operação na mesma transação. Conservar histórico das duas participações substituídas e vínculo com as novas. |

A igualdade de horas **não basta** para tornar a troca válida: uma indisponibilidade, instrução, sobreposição ou descanso insuficiente bloqueia a homologação. A tela deve explicar qual critério impediu cada destino, sem expor dados sensíveis do outro cadete a perfis indevidos.

Trocar dias pode redistribuir noites, fins de semana e tempo de recuperação mesmo com horas idênticas. A conferência deve mostrar essa diferença e exigir que a Coordenação registre a justificativa da decisão; se a troca contrariar o rodízio ou concentrar serviço sem justificativa de elegibilidade, ela deve ser recusada. Esta proposta preserva os critérios existentes, mas não promete neutralidade nesses indicadores.

## Mudanças previstas

1. **Domínio e interface de solicitação.** Criar uma validação específica do par entre dias em `src/modules/internship-management/domain/`. Em `PairSwapForm.tsx` e `agenda/page.tsx`, permitir selecionar a segunda data, buscar seus plantões e mostrar os dois destinos completos com dia, hora, GBM, modalidade, duração e efeito nas reservas. Manter as opções atuais do mesmo dia. A ação deve receber somente IDs e motivo como dados de decisão; datas na URL servem para navegação, nunca para validar a troca.
2. **Pré-conferência.** Antes do envio e novamente na página de homologação, apresentar uma simulação de leitura: plantões vizinhos de cada cadete, descanso resultante, QTS/ABM e demais bloqueios, horas homologadas e reservas separadas, além de noites e fins de semana antes/depois. Uma pré-conferência favorável é provisória; dados podem mudar até a decisão.
3. **Banco de dados.** Criar uma migração aditiva para `internship_request_pair_swap` e `internship_homologate_pair_swap`: retirar somente a exigência de mesma data **para o novo par elegível**, exigir no servidor a mesma modalidade e duração quando as datas divergirem e conservar as demais verificações. A função de homologação deve bloquear as duas participações em ordem determinística, verificar o estado atual, substituir as duas e inserir as novas atomicamente. Preservar permissões/RLS e os gatilhos existentes de conflito, descanso e frequência; não usar `service_role` no navegador.
4. **Homologação e histórico.** Em `changeApprovalActions.ts` e `permuta/[id]/page.tsx`, mostrar as duas datas e a situação de cada destino. A Coordenação deve ver o resultado da conferência antes de aprovar. O pedido pendente não reserva uma vaga extra nem altera horas. Após homologação, conservar os registros anteriores como substituídos e relacionar cada novo registro ao anterior.
5. **PDFs.** Calcular todos os recortes afetados pela combinação de **serviço, GBM e período de cada plantão**. A página de permuta hoje consulta PDFs somente pela data do primeiro plantão; deve localizar os dois recortes, inclusive se forem semanas distintas no mesmo GBM. Após homologação, indicar à Coordenação as emissões/retificações necessárias e os PDFs que precisam ser novamente encaminhados. Preservar número, revisão e histórico; nunca apresentar PDF antigo como escala atual.

## Verificação antes de liberar

- **Testes de regra:** par válido em dias, semanas e meses diferentes; plantão noturno; fuso de Belém; troca no mesmo dia como regressão; modalidade ou duração diferente barrada apenas na permuta entre dias.
- **Testes de bloqueio:** serviço sobreposto, descanso menor que 24h, quarto intervalo exato de 24h/28 dias, ABM, QTS, impedimento, indisponibilidade, capacidade, ficha executada, escala não publicada, plantão iniciado e pedido concorrente.
- **Testes de transação e acesso:** cada um dos dois destinos pode falhar sem deixar alteração parcial; proposta pendente não modifica escala; somente Coordenação homologa; chamada direta à RPC não contorna a regra; reavaliação rejeita dados que mudaram entre pedido e decisão.
- **Testes de equidade e documentos:** horas homologadas intactas, reservas por cadete e distribuição da turma idênticas para troca entre dias; PDFs corretos para dois GBMs e para dois períodos do mesmo GBM; revisões e versões anteriores preservadas.
- **Conferência de ponta a ponta:** em ambiente isolado com dados de teste, solicitar, homologar e revisar agenda, consulta do aluno, histórico e ambos os PDFs. Antes/depois da conferência em produção, comparar os registros de participações e horas para garantir que testes de leitura não os alteraram.

**Condição para liberar:** todos os bloqueios obrigatórios precisam atuar também no banco, os testes de regressão do mesmo dia precisam passar, a simulação de equidade não pode alterar a carga curricular de nenhum cadete nessa primeira versão, e os dois recortes de PDF precisam aparecer. Se qualquer condição falhar, não habilitar a permuta entre dias.

## Implantação e operação

1. Implementar e testar a migração e a interface em ambiente isolado, com dados sintéticos. Revisar o diff e as permissões da função `security definer`.
2. Implantar banco e aplicação de forma coordenada; evitar expor a opção nova antes de o banco aceitar e validar o novo par. Verificar produção com leitura e simulação, sem registrar uma permuta real de teste.
3. A partir daí, Ian ou a gestão delegada podem solicitar uma troca real; a Coordenação decide após conferir os dois destinos. A aprovação retifica a escala vigente, mas não encaminha PDFs automaticamente. A Coordenação emite e distribui os recortes afetados.
4. Em caso de falha após a implantação, desabilitar a opção entre dias no formulário **e no servidor**, mantendo as permutas do mesmo dia. Uma troca já homologada exige correção administrativa auditável; não apagar histórico nem reverter silenciosamente.

## Exemplo de Ian: Fredson 17/10 e Samilo 18/10

Na fotografia consultada em 15/10/2026, ambos os plantões eram USB de 12h, publicados e futuros; Fredson estava em 17/10, 07h45–19h45, no 1º GBM, e Samilo em 18/10, 19h45–19/10, 07h45, no 2º GBM. A troca conservaria **12h reservadas para cada um**. Os descansos mínimos projetados a partir dos compromissos conhecidos eram superiores a 24h (Samilo: 25h45 antes do novo plantão; Fredson: 85h45). Não apareceu bloqueio na fotografia consultada. Isso **não equivale a autorização ou homologação**: a pré-conferência e a validação transacional precisam ser refeitas com os dados vigentes no momento do pedido e da decisão.

## Referências no repositório

- `docs/ESTAGIO_DIRETRIZ_EQUIDADE_2026_10_09.md`
- `docs/ESTAGIO_RETIFICACOES_PDF.md`
- `supabase/migrations/20261010123749_internship_gbm_lifeguard_pair_swap.sql`
- `src/modules/internship-management/presentation/PairSwapForm.tsx`
- `src/app/(app)/coordenacao/estagio/agenda/page.tsx`
- `src/app/(app)/coordenacao/estagio/permuta/[id]/page.tsx`

## Registro da implementação — 15/10/2026

- A interface permite escolher as duas datas e só oferece, entre dias, pares de mesma modalidade e duração. A página de decisão mostra horas, descanso, intervalos exatos de 24h, fim de semana e pernoite; a justificativa da Coordenação é obrigatória.
- A migração `20261015145843_20261015143934_internship_cross_day_pair_swap.sql` altera as funções de solicitação, homologação e decisão. O banco conserva as verificações de impedimento, QTS, descanso, indisponibilidade e atomicidade, inclusive em chamadas diretas às RPCs.
- A página de PDFs identifica os recortes de ambas as datas, mesmo em semanas diferentes do mesmo GBM.
- Verificação: 52 afirmações SQL com zero falhas em transação revertida; 828 testes de aplicação aprovados (um teste existente ignorado); TypeScript, lint e build concluídos. Dois avisos de lint preexistentes não bloquearam a compilação.
