# Cadastro de modalidades e vertente Liderança — 14/11/2026

## Esclarecimento posterior da Coordenação — prévia local

Para a escala específica da Semana Zero de 26–30/10/2026, todas as 20 participações integram o mesmo apoio ao CFSD T5, inclusive Dia ao 1º Ano e Apoio ao Dia. O crédito proposto é de 12h de Liderança por participação: 18 cadetes, 240h. Essa decisão substitui a exclusão inicial descrita no histórico abaixo, sem estender crédito a outros serviços ABM. [Prévia nominal e conciliação](ESTAGIO_PREVIA_CFSD_T5_2026_11_14.md).

O ajuste do enquadramento e a prévia estão apenas no código local. A descrição armazenada do catálogo, as migrações já aplicadas e a produção foram preservadas. Não houve nova publicação, importação ou lançamento.

## Publicação posterior autorizada — 14/11/2026

Catálogo e fluxo de atividades/turnos publicados em `dpl_EPz74NPMMwdF3LiaNA5833tedgse`, READY e promovido. Migrações remotas `20261114215239` e `20261114215253`; modalidade Apoio ao CFSD ativa, sem importação do PDF, atividade/turno real ou crédito lançado. [Registro da publicação e preservação dos dados](ESTAGIO_PUBLICACAO_CFSD_T5_2026_11_14.md). Os registros locais abaixo são históricos.

## Escopo inicial autorizado — histórico substituído para esta escala

A Coordenação confirmou que T5 corresponde à turma CFSD 2026.3 e que o aproveitamento de estágio na vertente Liderança abrange **somente o apoio ao CFSD**. Dia ao 1º Ano e Apoio ao Dia ao 1º Ano mantêm o tratamento atual, sem crédito por esta autorização.

Esta entrega implementa o cadastro local. **Não houve publicação, aplicação de migração em produção, importação do PDF, lançamento de participações ou homologação de horas.**

## Cadastro

- Página `/coordenacao/estagio/modalidades`, acessível pelo link **Modalidades e vertentes do estágio** em **Configurações e outras opções** do estágio.
- Cadastro por programa, com nome, descrição/alcance, vertente, duração sugerida, exigência de plano autorizado e situação ativa/inativa.
- Vertentes: APH, Salvamento, Integrado e Liderança.
- Acesso exclusivo ao perfil global ativo de Coordenação, no servidor, na página e no banco. A delegação operacional de administrador do estágio não autoriza alterar o catálogo curricular.
- Modalidades já utilizadas em turnos publicados ou cancelados preservam nome, código, vertente, duração e alcance. Somente a disponibilidade pode ser alterada. Programas encerrados permitem apenas consulta.
- Identificadores permanecem estáveis, alterações desatualizadas são recusadas, nomes duplicados são verificados e criação/edição/desativação são auditadas.

A duração é uma sugestão entre 1 minuto e 72 horas; não representa crédito concedido. O cadastro admite novas modalidades sem uma lista de nomes fixada na aplicação.

## Migração preparada, ainda não aplicada

Arquivo: `supabase/migrations/20261114202845_internship_modality_catalog_leadership.sql`.

A migração amplia a restrição de vertentes, acrescenta descrição ao catálogo existente, restringe sua escrita à Coordenação, acrescenta auditoria e cria a operação transacional de cadastro/edição sujeita a RLS. Mantém o gatilho existente de proteção de modalidades já utilizadas.

Quando aplicada em ambiente autorizado, cadastra somente no programa CFO I / CFO 2026.1 a modalidade **Apoio ao CFSD**, vertente **Liderança**, duração sugerida de **12 horas**, com exigência de plano autorizado e descrição do alcance T5 / CFSD 2026.3. Não sobrescreve uma modalidade com o mesmo código. Outros programas utilizam o formulário de cadastro.

A migração não cria ou atualiza turnos, participações, registros de execução, avaliações, escalas de permanência ou horas. A aplicação da migração é pré-requisito para usar a nova página; sua publicação permanece fora desta autorização.

## Limite desta entrega

A etapa inicial acima trata somente do catálogo. A etapa seguinte foi implementada localmente em 14/11/2026: [atividades, turnos e horas de apoio ao CFSD](ESTAGIO_ATIVIDADES_CFSD_LIDERANCA.md). Acrescenta rascunhos, confirmação deliberada, conciliação manual com PDF, atesto e homologação, sem publicação do aplicativo ou aplicação de migrações em produção.

Nessa integração, devem ser preservadas a fonte única de horas homologadas, a separação entre reservas e crédito, a identificação única de cada compromisso e todas as regras de conflito e descanso. Crédito de Liderança não preenche avaliações técnicas de USB, AR ou praia.

## Verificação local

- 44 testes de aplicação, formulário, permissão e regressão de acesso/carga aprovados.
- TypeScript e ESLint dos arquivos envolvidos sem erros.
- 40 verificações em PostgreSQL PGlite descartável em memória, executando a migração e os gatilhos reais de catálogo/auditoria.
- Cobertura de permissões, acesso direto via RLS, programa encerrado, duplicidade, concorrência, proteção de modalidade usada e auditoria. Escalas, participações e horas fictícias idênticas antes/depois.

Comandos de aplicação:

```sh
pnpm typecheck
pnpm exec vitest run src/modules/internship-management/application/activityCatalog.test.ts src/modules/internship-management/presentation/activityCatalogActions.test.ts src/modules/internship-management/presentation/ActivityCatalogForm.test.tsx src/modules/internship-management/domain/access.test.ts src/modules/internship-management/domain/workload.test.ts
```

O teste SQL usa `@electric-sql/pglite@0.3.14` instalado fora do projeto, sem credenciais ou conexão de banco. Exemplo:

```sh
npm install --prefix /tmp/cfo-modality-db-runtime --no-save --no-package-lock --ignore-scripts --no-audit --no-fund @electric-sql/pglite@0.3.14
CFO_MODALITY_TEST_RUNTIME=/tmp/cfo-modality-db-runtime node scripts/test-internship-activity-catalog-db.mjs
```
