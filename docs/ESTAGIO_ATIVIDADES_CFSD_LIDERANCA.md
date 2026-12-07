# Atividades, turnos e horas de apoio ao CFSD T5 — 14/11/2026

## Esclarecimento posterior — 20 participações, 12h cada, somente prévia local

A Coordenação incluiu todas as funções da escala de 26–30/10/2026 no mesmo apoio ao CFSD T5, inclusive Dia ao 1º Ano e apoio. São 20 participações de 18 cadetes, com 12h de Liderança por participação e 240h propostas. Isso substitui a exclusão inicial registrada no histórico abaixo. [Prévia nominal e conferência dos registros](ESTAGIO_PREVIA_CFSD_T5_2026_11_14.md).

A regra específica foi implementada na prévia, separando o crédito de 12h dos horários operacionais impressos, com uma tela local exclusiva de conferência e sem comandos de gravação. A integração de gravação com os dez compromissos ABM já existentes, sem duplicar ocupação, permanece para etapa futura. O fluxo publicado, a descrição armazenada do catálogo e as migrações não foram alterados; não houve nova publicação, importação ou horas reais.

## Publicação posterior autorizada — 14/11/2026

Migrações aplicadas e aplicativo publicado em `dpl_EPz74NPMMwdF3LiaNA5833tedgse`, READY e promovido, com Node 24. Conferidos os formulários na sessão da Coordenação; hashes de 17 tabelas/visões permaneceram idênticos. PDF não importado; nenhuma atividade, turno ou hora real lançada. [Registro da publicação e evidências](ESTAGIO_PUBLICACAO_CFSD_T5_2026_11_14.md).

Os registros abaixo descrevem a implementação e validação locais anteriores à autorização de publicação.

## Histórico da entrega local e alcance

Implementação da etapa seguinte ao cadastro de modalidades. T5 corresponde ao **CFSD 2026.3**. Somente o **apoio ao CFSD** concede crédito na vertente Liderança por esta autorização. Dia ao 1º Ano e Apoio ao Dia ao 1º Ano mantêm o tratamento atual.

Não houve publicação do aplicativo, aplicação de migração em produção, importação do PDF, cadastro de serviços reais, alteração de escalas existentes ou homologação de horas reais. As gravações de verificação foram feitas exclusivamente em PostgreSQL descartável em memória.

## Fluxo disponível no código

Área `/coordenacao/estagio/cfsd`, com acesso pelo estágio e pelo catálogo de modalidades. Cadastro, confirmação e homologação são exclusivos do perfil global ativo de Coordenação; a delegação operacional do estágio não inclui essas decisões curriculares.

1. **Atividade:** título, local, primeiro e último dia, documento autorizador e oficial supervisor. Vincula a modalidade Apoio ao CFSD / Liderança a um plano autorizado e a uma equipe operacional própria.
2. **Turno em rascunho:** missão, início e término completos e cadetes selecionados. Oferece atalhos de 12h e 24h e admite duração variável positiva de até 72h. O último dia da atividade deve incluir o término dos turnos que atravessam a madrugada.
3. **Revisão e confirmação deliberada:** a Coordenação confere cadetes, missão, horários e fontes e confirma somente aquele novo rascunho. Essa operação futura publica o turno e cria reservas; não concede crédito. Rascunhos também podem ser descartados, com justificativa e histórico.
4. **Atesto e homologação individual:** informar presença, horários efetivamente cumpridos, minutos aprovados, supervisor e referência do atesto de execução. Horas futuras ou além da execução/turno são recusadas. Falta e dispensa concedem zero.
5. **Correção por nova versão:** exige justificativa e identificação do registro anterior. Preserva o histórico e contabiliza apenas a versão vigente.

Os formulários foram implementados, mas não foram utilizados em produção nesta entrega. O PDF de outubro permanece uma fonte a conferir; nenhuma das suas linhas foi lançada automaticamente.

## Contabilização e integração

- Turnos e participações usam `internship_shifts` e `internship_assignments`; execuções e créditos usam `internship_execution_records`, a mesma fonte dos demais serviços do estágio.
- Rascunhos não reservam horas. Turno publicado sem homologação reserva os minutos previstos; a homologação encerra essa reserva, inclusive quando aprova zero.
- O subtotal de Liderança mostra realizadas, homologadas e reservadas na área da Coordenação e no estágio do cadete. **As horas homologadas já compõem o total curricular e não devem ser somadas novamente ao subtotal.** O mínimo curricular existente não foi alterado.
- Madrugadas, serviços de 12h/24h e fins de semana usam minutos reais, no fuso de Belém, sem multiplicadores.
- As novas participações entram no histórico compartilhado de compromissos e cargas das próximas prévias. Liderança é identificada separadamente de GBM; sua carga curricular participa da prioridade por menor carga, preservando a prioridade específica de cobertura de avaliações de praia/AR.
- Pendências e links de conferência direcionam o apoio ao CFSD ao atesto de Liderança. A tela do cadete não solicita ficha técnica de GBM/praia para esses serviços. O banco também impede criar essa avaliação pelo fluxo antigo. Não são geradas notas, médias ou oportunidades técnicas fictícias.

## Elegibilidade e conciliação de fontes

O cadastro e a confirmação reutilizam os gatilhos existentes de turma/matrícula, capacidade, sobreposição, descanso mínimo de 24h, limite de três intervalos exatos em 28 dias, aniversário, QTS/instruções e impedimentos. A confirmação revalida o estado atual; conflito de um cadete reverte a operação inteira. Compromissos publicados e escolhas existentes não são remanejados.

O repositório de PDFs guarda **data e função**, mas não guarda horários estruturados nas participações dos cadetes. Por isso, não é possível afirmar uma correspondência automática de horários a partir desse cadastro.

Para conciliar o mesmo serviço, o formulário permite selecionar o registro do PDF e exige confirmação manual expressa de que os horários do documento são os mesmos do turno. O banco confere cadete, turma, data e função CFSD, preserva uma cópia da referência consultada e revalida sua situação na confirmação/homologação. O registro do PDF permanece intacto e não gera outra reserva curricular. Se a fonte mudar, o vínculo será recusado para nova conferência.

Outros registros publicados próximos do turno, ou registros sem data, são bloqueados para conciliação por não permitirem comprovar a ausência de conflito/descanso insuficiente. Esse bloqueio não cancela nem corrige a fonte. Registros antigos classificados em outro serviço também não são convertidos automaticamente para Liderança.

## Migração e segurança

Pré-requisito: `20261114202845_internship_modality_catalog_leadership.sql`.

Nova migração, **somente preparada**: `20261114205359_internship_cfsd_leadership_activities.sql`.

A migração cria os vínculos imutáveis de atividades/turnos CFSD, políticas RLS, operações transacionais, consultas e gatilhos específicos. Não contém carga de dados reais nem executa remanejamentos, publicações ou homologações. Sua aplicação e a publicação do aplicativo não foram autorizadas nesta etapa e não foram realizadas.

As operações de escrita usam `SECURITY INVOKER`, verificação do perfil global e as guardas existentes. Funções internas com acesso privilegiado são restritas a gatilhos. A consulta de subtotal verifica autenticação/perfil e limita o cadete comum às suas próprias horas. Atividades, turnos, decisões de escala e homologações/correções têm autoria/histórico auditável.

Criação de atividades/turnos usa identificadores de requisição e verificação do conteúdo para impedir duplicação em reenvios. Confirmação exige rascunho inalterado; homologação exige o registro de execução esperado, recusando decisões desatualizadas.

## Validação

- 688 testes do módulo de estágio aprovados, incluindo os novos testes de formulários, validação, permissões, pendências e contexto de CFSD.
- 73 verificações do novo fluxo em PostgreSQL PGlite descartável: guardas/migrações reais, dados fictícios, identidades e dependências externas simuladas. Cobrem criação, rascunho, confirmação, reenvio, reservas, 12h/24h, fim de semana, execução parcial, revisão, falta/dispensa, privacidade, descanso, QTS, aniversário, impedimentos e conciliação manual de PDF.
- 40 verificações de regressão do catálogo anterior aprovadas.
- TypeScript, ESLint dos arquivos envolvidos e conferência de diferenças sem erros. O serviço GBM e sua participação usados como histórico fictício ficaram idênticos antes/depois.

Comandos locais:

```sh
pnpm typecheck
pnpm exec vitest run src/modules/internship-management
CFO_MODALITY_TEST_RUNTIME=/tmp/cfo-modality-db-runtime node scripts/test-internship-cfsd-db.mjs
CFO_MODALITY_TEST_RUNTIME=/tmp/cfo-modality-db-runtime node scripts/test-internship-activity-catalog-db.mjs
```

Os scripts SQL usam `@electric-sql/pglite@0.3.14` instalado em diretório externo ao projeto, conforme o procedimento da etapa anterior. Não leem `.env` nem recebem endereço/credencial de banco remoto. Não houve teste autenticado em produção ou conferência de elegibilidade dos cadetes reais nesta entrega.
