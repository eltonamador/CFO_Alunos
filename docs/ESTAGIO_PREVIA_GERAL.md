# Prévia geral do estágio

## Uso pela Coordenação e pelo escalante autorizado

1. Em **Estágio**, abrir **Prévia geral**.
2. Conferir a semana (a próxima vem preenchida) e clicar em **Gerar prévia geral**. Os oito turnos usuais de GBM e todos os GBMs já vêm selecionados. Praia entra automaticamente no sábado e domingo.
3. Conferir a tabela de todos os cadetes: homologadas, reservas ativas, carga atual, novas horas de GBM, novas horas de praia e carga projetada. A diferença entre a maior e a menor carga aparece antes e depois.
4. Revisar nomes ou usar **Trocar com** entre postos. A proposta recalcula o balanceamento e os motivos de bloqueio a cada escolha. Os serviços já cadastrados aparecem em **Compromissos já cadastrados**.

## Critérios

- Um único planejamento cronológico considera GBM e praia juntos. A menor carga curricular comprometida (homologadas + reservas ativas) continua sendo a primeira prioridade entre cadetes elegíveis. Cada oportunidade sugerida entra no recálculo das próximas vagas.
- Dia ao 1º Ano utiliza os serviços já cadastrados. Afeta ocupação, descanso e desempates; suas horas aparecem separadas e não são crédito curricular de estágio. A conferência inclui serviços anteriores e posteriores à semana.
- Descanso mínimo de 24h nos dois lados, limite de três descansos exatos de 24h em 28 dias, aniversários, impedimentos, indisponibilidades e instruções do QTS continuam obrigatórios.
- Plantões publicados não são recriados. Dias de praia com planejamento registrado são mostrados com ligação para a agenda.
- Homologações de T. Santos e Fredson de 06/10, 18h, a 07/10, 06h, permanecem homologadas por confirmação da Coordenação de 09/10. A participação é identificada pelo ID; a ficha digital futura substitui essa origem sem crédito ou reserva duplicados.
- Ausência de Dia ao 1º Ano ou de instruções cadastradas no período é sinalizada. Compromissos cadastrados depois exigem gerar a prévia novamente.

## Limites e publicação

Esta opção só consulta dados e mantém escolhas na tela. Não salva rascunho, não chama a ação de publicação e não possui botão **Publicar escala**. Não propõe novos serviços do Dia ao 1º Ano. Ian ou a Coordenação continuam responsáveis pela geração e publicação deliberada nas opções específicas de cada escala.

A proposta não é uma garantia de distribuição ideal nem substitui compromissos que ainda não foram cadastrados. Vagas pendentes e escolhas que aumentem a diferença devem ser revistas. A prévia reflete os dados consultados ao gerá-la; depois de novas publicações, deve ser atualizada.

## Verificação

Testes de domínio, interface e ações cobrem planejamento conjunto, folgas do Dia ao 1º Ano, soma curricular, reservas, homologações confirmadas, recalculação manual, autorização da Coordenação/escalante e ausência de publicação na prévia. A verificação no site usa somente geração de prévia, sem escrever escala no banco.

## Publicação e conferência de 10/10/2026

Melhoria publicada no domínio principal na implantação `dpl_mzg9bEFeXsK91feV7ZbQ7Gjj4HCa`, **READY**, sobre a fonte exata da implantação anterior `dpl_EhfBDMtmuDuoNZzj2qUpDEDSPK2a`. Nenhuma migração de banco foi necessária. Os 858 arquivos enviados foram conferidos por hash; a entrega contém somente esta melhoria e seus testes/documentação.

### Fluxo verificado

| Etapa | Resultado | Evidência |
|---|---|---|
| Entrada da interface | Conferida em produção | Opção **Prévia geral**, próxima semana preenchida e oito turnos usuais selecionados |
| Interface → ação | Conferida | Uma chamada inclui GBMs, turnos e praia; a ação exige Coordenação ou escalante habilitado |
| Ação → dados | Conferida | Consultas existentes com cliente autenticado/RLS; Dia ao 1º Ano vem do contexto de permanência |
| Dados → proposta | Conferida | 89 testes aprovados, checagem TypeScript e ESLint; prioridade por carga e bloqueios obrigatórios preservados |
| Proposta → interface | Conferida em produção | 58 postos de 12 a 18/10 (48 GBM + 10 praias), 30 cadetes, diferença projetada de 69h para 25h; 58 escolhas coincidem com a simulação independente |
| Proteção contra publicação | Conferida em produção | Zero botões **Publicar escala** nesta opção; quantidades no banco iguais antes/depois |

A conferência exibiu oito compromissos que atravessam o início da semana: seis participações GBM e os serviços de GEOVAN e GLEITON no Dia ao 1º Ano, de 11/10 06h a 12/10 06h. Carolina, Geovan e Gleiton possuem bloqueio de descanso anterior no primeiro plantão de 12/10. As horas desses serviços ABM aparecem separadas e não aumentam a carga curricular. Não havia instruções QTS cadastradas no período, condição informada na tela.

O banco permaneceu com 205 plantões, 241 participações de estágio e 161 participações ABM; nenhum plantão publicado ou rascunho a partir de 12/10. A simulação gerada na tela permanece apenas como prévia.

Evidências locais: `/private/tmp/cfo-general-preview-release/evidence/verification.json`, `production-ui.json`, `uploaded-manifest-verification.json`, `production-after.json`. Captura: `/private/tmp/cfo-general-previa-publicada.png`.
