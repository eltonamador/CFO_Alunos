# Publicação do apoio ao CFSD T5 — 14/11/2026

## Orientação posterior à publicação — ajuste somente local

A Coordenação esclareceu que as 20 participações da Semana Zero de 26–30/10/2026, inclusive Dia ao 1º Ano e apoio, integram o mesmo apoio ao CFSD T5 e recebem 12h de Liderança cada: 18 cadetes e 240h propostas. A exclusão inicial mencionada neste registro de publicação foi substituída para essa escala na [prévia local posterior](ESTAGIO_PREVIA_CFSD_T5_2026_11_14.md). Este documento preserva a evidência do que foi publicado antes do esclarecimento; nenhuma nova publicação ou migração foi realizada na etapa da prévia.

## Resultado

As melhorias de modalidades, atividades, turnos e contabilização de Liderança foram publicadas em **https://cfo-alunos.vercel.app**. Implantação **`dpl_EPz74NPMMwdF3LiaNA5833tedgse`**, READY e promovida, conferida no domínio principal e na sessão autenticada da Coordenação.

- Catálogo: `/coordenacao/estagio/modalidades`.
- Atividades e turnos: `/coordenacao/estagio/cfsd`.
- T5 corresponde ao CFSD 2026.3. O crédito de Liderança abrange exclusivamente o apoio ao CFSD. Dia ao 1º Ano e seus apoios preservam o tratamento atual.
- A modalidade **Apoio ao CFSD** está ativa, com sugestão de 12h. **Não há atividade ou turno CFSD cadastrado, reserva ou crédito lançado por esta entrega.**

O PDF não foi importado. Nenhuma participação, escala, avaliação ou hora existente foi alterada.

## Migrações aplicadas

| Arquivo local | Versão registrada em produção |
|---|---|
| `20261114202845_internship_modality_catalog_leadership.sql` | `20261114215239` — `internship_modality_catalog_leadership` |
| `20261114205359_internship_cfsd_leadership_activities.sql` | `20261114215253` — `internship_cfsd_leadership_activities` |

As migrações acrescentam o catálogo/vertente, estruturas e operações do novo fluxo. A única inclusão cadastral inicial é a modalidade Apoio ao CFSD; não criam atividades, turnos, participações ou horas reais.

Os corpos das **17 funções novas** foram comparados por hash ao SQL preparado: todos conferem, sem permissão de execução anônima. As cinco funções existentes de guarda de turno, elegibilidade, descanso, execução e homologação mantiveram seus hashes.

## Preservação dos dados

Antes das migrações, depois delas e após a verificação das telas, foram comparados contagem e hash integral de **17 tabelas/visões** de estágio, notas internas, permanência e repositório de PDFs. Todos permaneceram idênticos.

Entre os registros preservados estão:

- 478 turnos de estágio;
- 530 participações;
- 379 registros de execução;
- 360 linhas da fonte oficial de carga;
- 489 avaliações;
- 263 participações de serviços da ABM;
- 132 vínculos de escalas PDF.

As quatro modalidades anteriores também conservaram seu conteúdo, descontando apenas a nova coluna descritiva vazia. Ao final: **zero atividades CFSD, zero turnos CFSD e zero minutos de Liderança reservados ou homologados**.

Evidências estruturadas: [contagens, hashes e verificações](evidencias/cfsd-publicacao-2026-11-14.json).

## Publicação isolada

A versão partiu dos **980 arquivos de código-fonte da implantação vigente** `dpl_7WQD2Qf1wiybWyztNacrdfvQ6UVR`, conferidos por hash. Foram acrescentados 26 arquivos e alterados 11, limitados ao fluxo autorizado e seus encaixes. Os **1.006 arquivos efetivamente enviados** também foram verificados por hash. Alterações locais de outros trabalhos não foram incluídas.

Foi preservada a organização de tipos gerados da versão publicada, acrescentando somente os campos e contratos necessários. As dependências e o lockfile não foram alterados.

A primeira compilação, ainda sem promoção, selecionou Node 26 pela faixa aberta do projeto. A entrega definitiva fixa **Node `24.x`**, mantendo a versão utilizada anteriormente. Somente a candidata definitiva em Node 24 foi promovida.

## Verificação

- Cópia isolada: **683 testes em 96 arquivos aprovados**, TypeScript e ESLint sem erros.
- Banco descartável: **73 verificações do CFSD + 40 do catálogo**, aprovadas, com dados fictícios e sem acesso a produção.
- Compilação remota concluída; candidata READY e página de login com HTTP 200 antes da promoção.
- Consultas em produção usaram somente leitura, com papel `authenticated`: Coordenação acessa os 30 cadetes; aluno comum recebe uma única linha, exclusivamente sua, e não tem autoridade de cadastro CFSD.
- Navegador: área CFSD e catálogo conferidos na sessão da Coordenação no domínio principal. Quadro de Liderança zerado, modalidade ativa, formulário de atividade vazio. **Nenhum formulário foi enviado.**

Os avisos de segurança anteriores do projeto permaneceram iguais. O único aviso adicional do Advisor identifica a consulta autenticada `internship_leadership_workload` como `SECURITY DEFINER`: esse acesso é intencional para consultar a fonte protegida de carga, com autenticação e restrição do aluno às próprias horas, ambas verificadas. Não foi concedida execução anônima. Referência: [regra do Advisor](https://supabase.com/docs/guides/observability/advisors?lint=0029_authenticated_security_definer_function_executable).

## Uso posterior

A publicação disponibiliza os formulários; não autoriza importar o PDF, registrar sua execução, publicar turnos ou homologar horas sem decisão posterior da Coordenação. Novos cadastros e a conciliação dos serviços reais permanecem para uma ação expressamente solicitada.
