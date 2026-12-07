# Diretriz da Coordenação para equidade no estágio

Decisão expressa da Coordenação em 09/10/2026, após a análise individual dos 30 cadetes. Aplicar nas próximas propostas de escala e revisões de equidade.

## Homologações confirmadas

A Coordenação determinou que as duas participações abaixo sejam consideradas e mantidas como homologadas, com a carga de 12h de cada plantão:

| Cadete | Participação | Período em America/Belem | Crédito confirmado |
|---|---|---|---:|
| 20 · T. Santos | `bb5c148e-3b5c-4d4a-828d-00c9ffb6afec` | 06/10/2026, 18h, a 07/10/2026, 06h | 12h |
| 25 · Fredson | `a4e72702-defc-4169-9d6a-809f5aacaa6f` | 06/10/2026, 18h, a 07/10/2026, 06h | 12h |

Para a revisão do relatório de equidade, cada cadete passa de 24h para 36h homologadas. A turma passa de 1.191h para 1.215h homologadas; as duas participações deixam de compor pendências. As 288h futuras da fotografia original permanecem apenas como oportunidades previstas.

A origem destas duas homologações é a confirmação da Coordenação nesta conversa. A leitura digital consultada ainda não fornecia fichas de execução para essas participações. Manter a confirmação humana nas análises e identificar sua origem, sem tratá-las como não homologadas nem criar horários efetivos de presença não informados. Quando o registro digital correspondente estiver disponível, conciliar pela participação e substituir a confirmação, sem somar novamente as 12h. Não reabrir, deshomologar ou alterar crédito por iniciativa do agente.

## Prioridade nas próximas escalas

1. Filtrar os cadetes elegíveis, respeitando conflitos, impedimentos, disponibilidade, instruções, descanso mínimo e limite de intervalos de 24h.
2. Priorizar quem tem menor carga curricular comprometida: horas homologadas mais reservas ativas. Exibir os dois valores separadamente para que a correção de uma diferença não gere concentração de novas oportunidades.
3. Distribuir novas vagas em rodadas entre os cadetes prioritários, recalculando a comparação após cada escolha. Usar tempo sem estágio e oportunidade na modalidade como critérios de desempate.
4. Avaliar o efeito da proposta sobre toda a turma antes da publicação: horas homologadas, horas reservadas, saldo curricular, noites, fins de semana e modalidades. Ajustar a proposta quando aumentar o desequilíbrio sem motivo de elegibilidade documentado.
5. Usar a carga Dia ao 1º Ano na avaliação de descanso e ocupação, separadamente do crédito curricular. Evitar que ela exclua continuamente um cadete das oportunidades de cumprir o estágio.

A preferência por descanso acima de 24h continua útil como desempate; não prevalece sobre a prioridade de menor carga curricular quando os candidatos já atendem aos limites obrigatórios.

## Referência da revisão

Na fotografia de 09/10/2026, às 11h35, considerando as duas homologações confirmadas, a primeira fila proposta para novas vagas é Carolina, Rivaldo e Freire; depois Caxias; depois Pablo, T. Santos e Samilo. Recalcular com os dados atuais antes de cada nova escala: esta fila não é permanente. Fredson possui 36h homologadas e mais 12h futuras na fotografia, enquanto T. Santos possui 36h homologadas e nenhuma reserva futura.

O mínimo do programa é 250h por cadete até 13/12/2026. O saldo da turma nesta revisão é 6.285h; descontadas as 288h já reservadas, ficam 5.997h ainda sem reserva. A distribuição precisa combinar equidade com oferta suficiente para concluir o estágio.

## Implementação no gerador — 09/10/2026

A melhoria publicada em 10/10 para trocas simultâneas entre postos e explicação dos bloqueios está descrita em `docs/ESTAGIO_TROCAS_NA_PREVIA.md`, implantação `dpl_EhfBDMtmuDuoNZzj2qUpDEDSPK2a`. A publicação de 09/10 descrita abaixo permanece a referência da diretriz original.

- A função compartilhada `rankRotationCandidates`, em `src/modules/internship-management/domain/rotation.ts`, passou a comparar primeiro a carga curricular comprometida entre cadetes elegíveis. A preferência por recuperação até 72h, fins de semana, carga ABM, modalidade e local continua como desempate.
- Sugestões diárias e semanais, inclusive GBM e guarda-vidas, usam essa prioridade. A geração semanal inclui as escolhas da própria proposta como reservas e recalcula a ordem a cada vaga, inclusive nas tentativas de combinações alternativas.
- Para gerar permanência Dia ao 1º Ano, o modo explícito `permanence` compara a carga combinada de estágio e permanência, incluindo os serviços em preparação. Suas horas continuam separadas do crédito curricular e não substituem a prioridade curricular nas vagas de estágio.
- Conflitos, disponibilidade, aniversário, instruções, descanso mínimo de 24h e limite de três intervalos de 24h em 28 dias continuam obrigatórios. Escolhas manuais permanecem preservadas; a revisão da proposta pela Coordenação continua necessária.
- Homologações digitais contam uma única vez. Na fonte digital consultada, as duas participações confirmadas pela Coordenação já entram na carga comprometida como reservas ativas de 12h cada. Quando forem conciliadas com a homologação digital de 12h, a carga comprometida se mantém; não se adiciona outro crédito ou reserva. A confirmação humana permanece homologada no relatório e nesta orientação.

A alteração foi publicada em produção em 09/10/2026, na implantação `dpl_5JW8C643Gn1U1wYkJNB2tYF5q2rT`, READY, promovida para [CFO Alunos](https://cfo-alunos.vercel.app/coordenacao/estagio). Nenhum registro do banco, ficha homologada ou escala publicada foi alterado por esta implementação.

### Verificação local

Passaram 81 testes em oito arquivos de domínio, ações e formulários de planejamento; `pnpm typecheck` e `git diff --check` também concluíram sem erros. A cobertura inclui menor carga prevalecendo sobre descanso adicional entre elegíveis, reservas evitando concentração, conciliação de homologação sem duplicidade, separação da carga curricular e ABM, recálculo durante a geração semanal, restrições de descanso e preservação de escolhas manuais. Os testes de formulário emitiram um aviso sobre `action` de formulário no ambiente React de teste, sem falha.

### Publicação e conferência em produção

- A cópia de publicação foi reconstruída a partir dos 830 arquivos da implantação anterior `dpl_7RBqVa88mjZfmjxExKLD57ErZJoa`, preservando as outras funcionalidades publicadas. Foram alterados somente o gerador, seus formulários, testes e orientações desta entrega. Os 831 arquivos enviados, incluindo a nova diretriz, corresponderam por hash à cópia validada.
- Os mesmos 81 testes e a verificação TypeScript passaram nessa cópia. A compilação de produção na Vercel terminou com sucesso. A página de login da implantação respondeu HTTP 200 antes da promoção; a inspeção do endereço principal confirmou a nova implantação após a promoção.
- A prévia autenticada de USB de 19/10/2026 preencheu os três GBMs com Freire, Carolina e Rivaldo, cada um passando de 24h para 36h de carga curricular comprometida na proposta. Os três estavam elegíveis, com descanso acima de 24h e nenhum intervalo mínimo projetado. O texto da nova prioridade foi conferido no site. A escala de teste não foi publicada.
- A consulta inicial de logs de erro da nova implantação não retornou registros. Essa janela curta não substitui o acompanhamento do próximo uso real.
- Evidência local: `/private/tmp/cfo-equidade-publicada-20261009.png`. As credenciais e os dados operacionais não foram modificados durante a conferência.
