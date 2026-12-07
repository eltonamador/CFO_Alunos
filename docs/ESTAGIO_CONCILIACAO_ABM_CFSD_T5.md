# Conciliação curricular dos serviços ABM com o apoio ao CFSD T5

**Etapa posterior concluída:** o cadastro real e a homologação foram expressamente autorizados e executados em 14/11/2026: 20 participações de 18 cadetes, total de 240h de Liderança, com atesto da Coordenação e supervisor Cap Trajano. [Registro e evidências da homologação](ESTAGIO_CFSD_T5_REGISTRO_E_HOMOLOGACAO.md). Não repetir o crédito. O texto abaixo preserva o histórico da publicação do recurso, anterior ao cadastro.

Implementação e publicação concluídas em **14/11/2026**, após autorização expressa para aplicar a migração e publicar o aplicativo. O PDF não foi importado; não foram cadastradas atividades, turnos ou vínculos reais, nem lançadas horas. Todas as escalas e horas existentes foram preservadas.

## Publicação e conferência em produção

Migração remota `20261115001831`, `internship_cfsd_abm_reconciliation`, aplicada em 14/11 às 21h18 de Belém (15/11 em UTC). Corresponde ao arquivo local `20261114230510_internship_cfsd_abm_reconciliation.sql`, SHA-256 `e9e106099c8d5318456e7efdba93b07dca05441bb6d7ceb368cb375b2e36094d`.

Implantação `dpl_3xccMu4ChXKQ5Cn7wXMFPqCfRqt6`, **READY e promovida**, Node `24.x`, confirmada em [CFO Alunos](https://cfo-alunos.vercel.app/coordenacao/estagio/cfsd). O pacote foi composto a partir dos 1.006 arquivos da versão anterior em produção, com apenas as 49 inclusões/alterações desta entrega. Os 1.029 arquivos publicados foram conferidos por hash, sem mudanças extras ou remoções. A entrega inclui a prévia e a correção de enquadramento da etapa local anterior; os demais trabalhos do diretório local não foram publicados.

Na sessão da Coordenação, a [prévia sem gravação](https://cfo-alunos.vercel.app/coordenacao/estagio/cfsd/previa-t5?programa=345ddc36-01c1-4c86-8410-9bcd2d38ba6f) mostrou 20 participações, 18 cadetes, 240h propostas, zero horas homologadas para elas, dez compromissos ABM existentes e duas divergências de função. O alerta de 12h de Cristine permaneceu visível. Nenhum formulário foi enviado.

Os hashes de **20 tabelas/visões** e os saldos da Coordenação/Liderança ficaram iguais antes da migração, imediatamente depois e após a publicação. As cinco guardas operacionais anteriores conservaram seus hashes. Ao concluir: zero atividades, turnos, autorizações T5, vínculos ABM e execuções CFSD. RLS permanece habilitada nas três novas tabelas; nenhuma função nova aceita execução anônima e a visão oficial conserva `security_invoker=true`.

Validação do pacote efetivamente publicado: **763 testes em 114 arquivos**, **139 verificações SQL descartáveis**, TypeScript, ESLint e compilação remota aprovados. Nenhum erro de execução apareceu na consulta dos logs da implantação durante a conferência. Os três novos avisos do analisador sobre consultas `SECURITY DEFINER` correspondem às RPCs de contexto, relatório e carga ABM, com controles explícitos de perfil e escopo; nenhum aviso anônimo ou de RLS foi acrescentado. [Evidência desta publicação](evidencias/cfsd-abm-publicacao-2026-11-14.json).

## Comportamento implementado

A autorização específica da Semana Zero T5 reconhece 12h de Liderança por participação, inclusive Dia ao 1º Ano e apoio. O alvo da prévia continua sendo **20 participações de 18 cadetes, somando 240h**. J. Borges e Ariadne têm duas participações em dias diferentes, com 24h cada.

- Os dez serviços ABM são referenciados pelo identificador do compromisso original. A conciliação não cria plantão, não troca o cadete ou a função e não encurta o período operacional de 24h.
- As outras dez participações seguem no fluxo de apoio direto ao CFSD, com crédito curricular integral limitado a 12h na autorização T5. A ocupação operacional e a carga curricular são campos distintos nas consultas.
- A fonte é conferida por cadete, turma, data, função e intervalo. Divergências entre a função no documento e no sistema ficam registradas na justificativa; a escala original permanece intacta.
- Vínculo em rascunho não reserva nem homologa horas. A confirmação do enquadramento reserva 12h curriculares e não publica outra escala. A homologação requer presença, horários efetivamente cumpridos, supervisor, atesto e justificativa.
- Reenvios são conciliados por identificador de requisição e conteúdo. Uma única conciliação ativa pode referenciar cada participação ABM, mesmo em atividades diferentes. Fontes alteradas são recusadas na confirmação e na concessão de crédito.
- Revisões de horas acrescentam uma nova versão, exigem o registro vigente e não somam o histórico. A mudança posterior da fonte não apaga horas homologadas. Uma retirada de crédito exige decisão explícita, nova versão zero e justificativa.

O enquadramento é escolhido expressamente na atividade: Semana Zero T5, com período de 26 a 31/10/2026 para incluir o término final da madrugada. Os serviços dessa autorização começam de 26 a 30/10, às 06h ou 18h, e terminam às 06h seguintes. Outros apoios e futuras atividades usam o modo geral; o crédito não se estende automaticamente aos demais serviços ABM.

## Contabilização sem duplicação

A fonte oficial de consulta reúne os registros habituais de estágio e as execuções curriculares vinculadas ao ABM. O segundo ramo referencia o serviço original; não representa outra ocupação na agenda.

Foram integrados os totais da Coordenação e do cadete, o subtotal de Liderança, a prioridade por menor carga, o balanceamento semanal e a prévia geral. Reserva e crédito homologado entram uma única vez na carga curricular. O período ABM continua orientando descanso e desempates em sua origem.

A prévia identifica um crédito ABM já vinculado e homologado antes de propor novo lançamento. Os relatórios PDF/Excel apresentam o vínculo em uma seção curricular própria; a agenda e a impressão operacional continuam contendo apenas os compromissos de suas fontes. Relatórios individuais filtram os créditos do próprio cadete.

## Permissões e preservação

Cadastro da autorização, conciliação, confirmação e homologação são exclusivos da Coordenação global ativa, tanto nas ações do servidor quanto no banco. Administrador delegado do estágio pode consultar a carga para planejamento, mas não concede crédito. Aluno consulta apenas sua própria carga. Não são criadas avaliações técnicas, notas ou cobertura fictícia de AR/praia.

A migração não reescreve as guardas existentes de atribuição, turno, execução, descanso ou homologação. RLS está habilitada nas três novas estruturas; operações de gatilho e funções anteriores encapsuladas ficam sem execução pública. A consulta oficial mantém execução sob as políticas de acesso.

As duas divergências de função em 28/10 e o intervalo de 12h de Cristine com USB permanecem na prévia. A conciliação curricular ABM não remaneja serviços nem libera o descanso nas novas escalas. A futura inclusão das participações de apoio direto continua sujeita às guardas existentes; a ocorrência histórica de Cristine exige conferência do atesto e tratamento pela Coordenação antes de qualquer gravação, sem descartar suas 12h propostas ou modificar a homologação USB.

## Migração e validação da implementação local

Arquivo: [20261114230510_internship_cfsd_abm_reconciliation.sql](../supabase/migrations/20261114230510_internship_cfsd_abm_reconciliation.sql).

As estruturas novas são a autorização T5, o vínculo curricular ABM e suas execuções versionadas. A criação de funções e consultas não popula esses registros. A migração foi posteriormente aplicada e publicada conforme o registro acima. Os testes abaixo documentam a implementação local anterior; a cópia isolada publicada foi validada separadamente.

- 139 verificações em PostgreSQL descartável: regressão do fluxo CFSD, cenário fictício com dez vínculos ABM mais dez participações diretas, 18 cadetes, 240h curriculares e 360h operacionais, reenvios, fonte alterada, versões, privacidade e bloqueios.
- Os serviços ABM fictícios ficaram idênticos após conciliar e homologar as 20 participações do cenário de teste. As cinco guardas anteriores também conservaram seus hashes; a migração começou com zero vínculos e zero execuções.
- 768 testes distintos de aplicação/relatórios aprovados: 767 na suíte conjunta e um teste individual adicional de privacidade. TypeScript e ESLint sem erros. Nenhum teste utiliza dados de execução reais ou conecta o script SQL à produção. [Evidência da etapa](evidencias/cfsd-abm-implementacao-local-2026-11-14.json).

Execução local do teste SQL: CFO_MODALITY_TEST_RUNTIME=/tmp/cfo-modality-db-runtime node scripts/test-internship-cfsd-db.mjs.

[Prévia nominal e conferência anterior dos registros](ESTAGIO_PREVIA_CFSD_T5_2026_11_14.md).
