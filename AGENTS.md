# Guia para Agentes Autônomos (AGENTS.md)

Este documento foi projetado especificamente para que novos agentes de IA que assumam este repositório possam entender rapidamente o contexto, a arquitetura e as regras de negócio do sistema **CFO Alunos**.

---

## 1. Visão Geral do Sistema
- **Nome Oficial**: CFO Alunos
- **Objetivo**: Sistema Web responsivo e PWA para a Academia de Bombeiro Militar do CBMAP gerenciar e consultar rapidamente informações dos 30 alunos do **Curso de Formação de Oficiais (CFO)**.
- **Turma Inicial**: **CFO 2026.1**
- **Perfil de Usuários**:
  - **Coordenação**: Acesso total (leitura/escrita em qualquer campo, incluindo sensíveis e administrativos).
  - **Secretaria**: Acesso a documentos, dados administrativos e de saúde (com RLS controlada).
  - **Instrutor**: Visualização restrita (LGPD-safe, apenas campos operacionais essenciais, sem dados civis/sensíveis desnecessários).
  - **Aluno**: Autoatendimento para preenchimento de seus próprios dados cadastrais e envio de enxoval/documentos. **Não edita campos críticos**.

---

## 2. Tecnologias & Stack
- **Framework**: Next.js 14+ (App Router, Server Actions)
- **Linguagem**: TypeScript (Strict Mode)
- **Estilização**: Tailwind CSS + Shadcn/UI (Radix UI)
- **Banco de Dados**: Supabase (PostgreSQL) com RLS (Row Level Security) habilitada em todas as tabelas
- **PWA/Offline**: `@serwist/next` ou similar para suporte offline básico
- **Relatórios**: `exceljs` para exportação de planilhas Excel estruturadas
- **Testes**: Playwright (E2E), Vitest (Unitários)

---

## 3. Diretrizes de Arquitetura (DDD)
O projeto segue princípios de **Domain-Driven Design (DDD)** estruturado em camadas no diretório `src/modules/`:
```
src/modules/<modulo>/
  ├── domain/          # Entidades puras, Value Objects, Regras de negócio essenciais (sem frameworks)
  ├── application/     # Casos de uso (Use Cases), Interfaces de Repositório (Ports)
  ├── infrastructure/  # Repositórios Supabase, Mappers de banco de dados, integrações externas (Adapters)
  └── presentation/    # Componentes React específicos, Server Actions, validações Zod
```

### Princípios de Desenvolvimento
1. **Modelagem de Domínio Pura**: As classes e regras de negócio em `domain` não importam bibliotecas do Supabase ou do Next.js.
2. **Value Objects**: Use as classes utilitárias de validação (como `CPF`, `Plate`, etc.) localizadas em `src/modules/shared/domain/` ou no módulo correspondente.
3. **Row Level Security (RLS)**: Toda e qualquer consulta ao banco no Supabase deve passar pelas políticas de segurança. Jamais use o cliente com privilégios de `service_role` na interface do cliente (browser) ou sem verificação robusta no servidor.

---

## 4. Regras de Domínio Críticas
Como agente de desenvolvimento, você **deve assegurar** que as seguintes regras de negócio sejam implementadas e mantidas:

1. **Campos Protegidos do Aluno**:
   - Um **Aluno** não pode editar, em nenhuma circunstância: **Número**, **Nome Completo**, **Nome de Guerra**, **Curso**, **Fase do CFO** ou **Canga**.
   - Qualquer tentativa de alteração pelo perfil de Aluno deve ser bloqueada pelas políticas de banco e validações em Server Actions.
2. **Autoridade da Coordenação**:
   - Apenas a **Coordenação** tem permissão para alterar **Número**, **Fase do CFO** e atribuição de **Canga**.
3. **Auditoria de Alterações**:
   - Alterações de campos críticos (**Número**, **Fase do CFO** e **Canga**) devem obrigatoriamente disparar logs de auditoria automáticos em `public.audit_logs`.
4. **Nomenclatura Correta**:
   - O sistema **não possui pelotões separados** no momento. A turma inicial (CFO 2026.1) é tratada de forma unificada.
   - O campo correspondente à fase de ensino é **Fase do CFO** (mapeado como `pelotao` no banco devido ao legado de modelagem, mas exposto como Fase no frontend).
   - As opções válidas para este campo são restritas ao enum: `CFO I`, `CFO II`, `CFO III`.
   - Todos os alunos iniciam na fase **CFO I**.
5. **Integração de Canga**:
   - A **Canga** não deve possuir tela ou aba separada exclusiva na visualização do aluno ou da coordenação.
   - O canga deve ser integrado diretamente à ficha do aluno, nas abas de **Resumo** ou **Dados Gerais**.
6. **Prevenção de Duplicidades**:
   - É estritamente proibido haver dois alunos com o **mesmo número** na mesma turma. Isso é garantido por uma constraint de unicidade no banco de dados (`unique (class_id, student_number)`).

---

## 5. Próximos Passos recomendados
Ao carregar este repositório, consulte `docs/PROXIMAS_TAREFAS.md` para ver o backlog técnico priorizado e `docs/STATUS_ATUAL.md` para entender as pendências encontradas nos diagnósticos de banco e código.

### Orientação posterior de 16/10/2026 — rodízio somente nas próximas gerações

- Preservar integralmente todas as escalas publicadas. Não executar as substituições da simulação de rodízio de 19–25/10.
- Após equilibrar as horas nas novas sugestões, buscar reduzir sequências longas de fins de semana usando trocas de jornadas iguais, sem modificar a projeção individual de horas. Preservar prioridades, escolhas manuais e toda elegibilidade, inclusive 24h mínimas e limite de três intervalos exatos em 28 dias.
- A busca é genérica, limitada e somente em memória; não garante alternância perfeita nem altera banco. Mostrar o efeito na prévia. Detalhes em `docs/ESTAGIO_RODIZIO_DESCANSO.md`.

### Orientação definitiva de 16/10/2026 — retorno a 24h e preservação das escalas

- A Coordenação determinou voltar à regra de **descanso mínimo de 24h**, retirando tanto a restrição quanto a preferência específica de 48h entre praia e GBM. Manter cobertura prioritária, menor carga curricular, disponibilidade, aniversário, QTS e limite de três descansos exatos de 24h em 28 dias.
- **Não alterar as escalas já publicadas.** A proposta de Geovan substituir T. Santos e Sabrina substituir Carolina foi expressamente descartada; não executar essas substituições nem outras mudanças em escalas publicadas. A praia de 18/10 e os compromissos atuais ficam intactos.
- A atualização do código do gerador não autoriza publicação de novas escalas. Conferir a prévia com o estado real; não prometer cinco cadetes se o piso de 24h e os compromissos atuais permitirem apenas três.
- Histórico da proposta descartada e evidências em `docs/ESTAGIO_DESCANSO_24H_E_PROPOSTA_PRAIA_17_10.md`; a orientação definitiva está em `docs/ESTAGIO_RETORNO_24H_SEM_REMANEJAMENTO.md`.

## 6. Diretriz da Coordenação para equidade no estágio — 09/10/2026

- Nas próximas escalas, priorizar os cadetes com menor carga curricular comprometida: horas homologadas mais reservas ativas. Mostrar os valores separadamente e recalcular após cada escolha para evitar concentração em um mesmo cadete.
- Descanso mínimo, limite de intervalos de 24h, disponibilidade e demais critérios de elegibilidade continuam obrigatórios. A carga Dia ao 1º Ano deve orientar descanso e desempates, sem substituir o crédito curricular nem excluir continuamente quem precisa cumprir o estágio.
- Comparar a carga de todos os cadetes antes e depois de cada proposta; corrigir desequilíbrios nas novas oportunidades e acompanhar o saldo até a conclusão. A preferência por maior descanso, acima do mínimo obrigatório, não deve se sobrepor à prioridade de menor carga curricular.
- A Coordenação confirmou como homologadas as participações de T. Santos e Fredson de 06/10, 18h, a 07/10, 06h, com 12h cada. Preservar essa confirmação nas análises: uma extração sem ficha digital não autoriza reclassificá-las como não homologadas. Identificar a origem da confirmação e evitar crédito duplicado quando o registro digital aparecer.
- Detalhes e limites desta orientação: `docs/ESTAGIO_DIRETRIZ_EQUIDADE_2026_10_09.md`. O gerador foi ajustado e publicado em 09/10/2026 para priorizar horas curriculares homologadas mais reservas, recalculadas após cada escolha. Implantação `dpl_5JW8C643Gn1U1wYkJNB2tYF5q2rT`, READY, confirmada no endereço principal. A entrega não alterou o banco ou escalas publicadas.
- Em 10/10/2026, foram publicadas trocas simultâneas entre dois postos da prévia, no seletor existente, e a exibição dos motivos completos dos bloqueios. Validar os dois destinos e os demais serviços, preservar os outros nomes e informar o efeito sobre a diferença de horas. A prioridade automática continua sendo a menor carga curricular. Implantação `dpl_EhfBDMtmuDuoNZzj2qUpDEDSPK2a`, READY, confirmada no endereço principal; detalhes em `docs/ESTAGIO_TROCAS_NA_PREVIA.md`. A conferência em produção usou somente uma prévia, sem gravar uma escala ou alterar homologações.

## 7. Prévia geral da escala — 10/10/2026

- A opção **Prévia geral** em `/coordenacao/estagio?escala=geral` reúne GBM e praia em um único planejamento cronológico. Considerar os serviços **já cadastrados** do Dia ao 1º Ano nas folgas e nos desempates, incluindo os que atravessam a semana; não gerar novos serviços ABM nesta opção.
- Manter a prioridade por menor carga curricular comprometida, recalculada após cada escolha de qualquer modalidade. A tabela mostra homologadas, reservas atuais, acréscimos de GBM/praia e projeção de todos os cadetes. Dia ao 1º Ano permanece separado do crédito curricular.
- Esta opção é somente de revisão: não salva rascunho, não publica e não possui botão de publicação. Ian ou a Coordenação executam as ações de geração/publicação nas opções específicas. Após cadastrar novos compromissos ou publicar escalas, gerar a prévia novamente.
- As duas homologações confirmadas pela Coordenação são conciliadas por ID de participação no contexto de planejamento, sem somar novamente a reserva e sem duplicar quando a homologação digital surgir. A origem da confirmação aparece na tabela.
- Melhoria publicada em `dpl_mzg9bEFeXsK91feV7ZbQ7Gjj4HCa`, READY, confirmada no domínio principal. Conferência: 89 testes aprovados; prévia de 12–18/10 com 48 postos GBM + 10 praias, 30 cadetes, diferença projetada de 69h para 25h. Nenhuma escala ou rascunho foi gravado. Guia e limites: `docs/ESTAGIO_PREVIA_GERAL.md`.


## 8. Rodízio mensal do Dia ao 1º Ano — 13/10/2026

- Novas equipes: um Dia ao 1º Ano e um Apoio único. O gerador busca uma participação por função em cada mês civil, contando registros ativos publicados e reservas da própria prévia, inclusive datas futuras. Não somar cancelamentos, substituições ou metades contíguas de um mesmo serviço.
- Filtrar primeiro a elegibilidade obrigatória. Na fila mensal, priorizar menor número de participações na função, quem aguardou a função no mês anterior, menor ocupação mensal e menor carga curricular homologada mais reservas. GBM e praia continuam com sua prioridade curricular existente; ABM não concede crédito curricular.
- Após cada escolha, recalcular a função e as folgas de todas as propostas. Exceções por indisponibilidade, novo ciclo em mês de 31 dias ou escolha manual devem aparecer explicadas na prévia; nenhuma exceção libera sobreposição, descanso inferior a 24h, excesso de descansos exatos ou demais bloqueios.
- O contador mostra as reservas futuras e as horas homologadas e reservadas separadamente. As duas confirmações da Coordenação de 09/10 são conciliadas por participação, sem duplicação. O QTS participa dos bloqueios.
- A entrega melhora a geração; não altera escalas publicadas nem aplica as três substituições analisadas em 13/10. Publicar escalas continua sendo ação deliberada de Ian ou da Coordenação. Depois de novos compromissos, gerar novamente a prévia.
- Melhoria publicada em `dpl_B4K798FwycWQVh5cYF4bM4hCBcY6`, READY e PROMOTED, conferida no domínio principal. Verificação: 65 testes aprovados, TypeScript e ESLint sem erros; prévia de 19–31/10 com 13 serviços e 26 postos preenchidos, sem publicação. Os hashes das quatro tabelas de escalas e participações permaneceram iguais antes e depois da conferência.

## 9. Cobertura de avaliações de praia e AR — 16/10/2026

- Nova orientação expressa: nas próximas propostas, priorizar quem está sem avaliação interna válida em praia/AR e sem oportunidade já reservada. No recorte inicial, são 13 cadetes em praia e Fernandes em AR. A fila é dinâmica, sem nomes fixados no algoritmo.
- Esta prioridade precede as horas; dentro da fila e nas demais vagas, manter a menor carga curricular homologada mais reservas e recalcular após cada escolha. Descanso, disponibilidade e demais bloqueios continuam obrigatórios. USB e Dia ao 1º Ano mantêm as regras próprias.
- Reservar uma oportunidade suspende a preferência adicional na mesma modalidade. A reserva não equivale a avaliação válida nem cria nota. Escalas publicadas e escolhas manuais não são alteradas pela geração.
- Detalhes, simulações e limites: `docs/ESTAGIO_PRIORIDADE_MODALIDADES_2026_10_16.md`. Prioridades operacionais podem ser usadas pelo escalante autorizado; notas e médias continuam exclusivas da Coordenação.

## 10. Preferência praia/GBM nas duas direções — 16/10/2026

> Histórico: substituído pela orientação definitiva de retorno à regra de 24h registrada acima. Não aplicar preferência específica de praia/GBM às novas gerações.

- Evitar praia → GBM e GBM → praia no dia civil seguinte, como desempate de baixa prioridade. Considerar USB/AR, serviços anteriores e posteriores, reservas publicadas e da própria prévia, independentemente da ordem de geração.
- Descanso mínimo de 24h, limite de três intervalos exatos em 28 dias e disponibilidade continuam obrigatórios. A preferência não supera as prioridades por modalidade, menor carga curricular e demais desempates já existentes; não impede uma escolha manual válida.
- A mudança aplica-se a novas sugestões e não modifica escalas publicadas. Detalhes: `docs/ESTAGIO_RODIZIO_DESCANSO.md`.


## 11. Intervalo obrigatório praia/GBM — publicado em 16/10/2026

> Histórico: a restrição de 48h foi revogada pela Coordenação. Aplicar a orientação definitiva de 24h registrada acima e não alterar escalas publicadas.

- Orientação anterior, agora revogada: **48 horas do término ao início somente nas transições praia ↔ GBM (USB/AR)**, nos dois sentidos. Substituiu a preferência flexível da seção 10 naquela entrega. Outros pares, inclusive Dia ao 1º Ano, mantinham 24h e o limite de três descansos exatos em 28 dias.
- A busca pode redistribuir postos automáticos para equilibrar as horas, mas preserva escolhas manuais, compromissos cadastrados e a quantidade de cadetes prioritários atendidos em cada modalidade. Revalida todos os intervalos e impedimentos; não relaxa bloqueios para preencher vagas.
- Cenário local de 19–25/10: 58/58 postos válidos, dez oportunidades prioritárias de praia e Fernandes em AR, cargas projetadas de 92h a 105h (diferença 13h), menor transição praia/GBM de 52h. A combinação pode diferir da simulação anterior.
- Publicação do aplicativo autorizada posteriormente pela Coordenação e concluída: `dpl_GuNz2TdSz6t657TTvdV1mvWLGKaP`, READY e PROMOTED, confirmada no domínio principal. Prévia autenticada de 19–25/10: 58/58 vagas, diferença de 13h, dez prioridades de praia e Fernandes em AR, sem erros de console. Os hashes dos 258 plantões e 295 participações permaneceram iguais antes/depois. Nenhuma escala foi gravada ou publicada; nenhum gatilho/RPC foi alterado e nenhuma migração aplicada. Detalhes e limites: `docs/ESTAGIO_INTERVALO_PRAIA_GBM_48H.md`.

## 12. Ficha v3 e pontuação interna — publicado em 16/10/2026

- Nova ficha com I — Insuficiente (zero observado) e fato observado mais orientação/providência obrigatórios para R ou I em qualquer bloco. Preservar os seis critérios comuns e os dois técnicos agrupados; não criar respostas retroativas. Transcrição física identifica o modelo recebido; novos envios digitais usam v3.
- Cálculo `anexo-iv-ficha3-v1` arredonda cada bloco e a nota ponderada 40%/60% para duas casas. Médias derivadas v2 arredondam ao final usando as notas armazenadas. N fica fora da média; vazio não é N nem zero. Mínimo observado: três comuns e um técnico, com todos os campos respondidos.
- Cálculos e decisões antigos e homologação interna automática preservados. As 24 exceções históricas foram revogadas em 14/12/2026 (ver seção 23). Revogação/revisão não são sobrescritas. Notas e médias são exclusivas da Coordenação, sem nota final ou divulgação aos alunos. Vigência e uso acadêmico dos históricos dependem de formalização.
- Publicação `dpl_2aWWV556dJU4banv6ndeuKHE7aF6`, READY e PROMOTED; migration `20261016164723_internship_evaluation_annex_iv_v3.sql`. 671 verificações de banco e 53 testes de aplicação aprovados. Produção: 148 notas incluídas, duas pendentes, 75/90 médias internas e 69/90 sem exceções; nenhuma nota exibida mudou. Avaliações, conversões, decisões, plantões e participações conferidos por hash e intactos. Detalhes e pendências humanas: `docs/ESTAGIO_FICHA_ANEXO_IV_V3.md`.

## 13. Apoio ao CFSD T5 e Liderança — publicado em 14/11/2026

- T5 corresponde ao **CFSD 2026.3**. A Coordenação esclareceu posteriormente que **todas as 20 participações da escala da Semana Zero de 26–30/10/2026 integram o mesmo apoio ao CFSD**, inclusive Cadete de Dia ao 1º Ano e Apoio ao Dia. Cada participação recebe **12h de Liderança**, independentemente da duração operacional indicada no PDF. J. Borges e Ariadne participam em dois dias distintos e somam 24h cada: **18 cadetes, 20 participações, 240h propostas**. Esse enquadramento específico não concede crédito aos demais serviços ABM.
- Etapa inicial da prévia autorizada apenas localmente, posteriormente publicada com a conciliação da seção 14. Prévia em /coordenacao/estagio/cfsd/previa-t5, exclusiva da Coordenação, com consultas somente de leitura e sem comandos de gravação. Relatório em docs/ESTAGIO_PREVIA_CFSD_T5_2026_11_14.md. Dez participações já correspondem a compromissos ABM; conciliar sem duplicar. Em 28/10, funções de J. Borges e M. Nascimento divergentes entre PDF e banco; Cristine tem intervalo de 12h com USB anterior. Preservar todos os nomes e créditos na proposta, registrar as divergências e não remanejar escalas ou homologações. Na conferência inicial da prévia, 19 de 20 tabelas/visões mantiveram os hashes, incluindo escalas e horas; duas novas avaliações regulares de 14/11 foram conciliadas, com os 489 registros anteriores preservados. A publicação posterior preservou integralmente os hashes das 20 tabelas/visões e os saldos atuais, conforme seção 14.
- Catálogo de modalidades e área `/coordenacao/estagio/cfsd` publicados, com atividades, turnos em rascunho, confirmação deliberada, conciliação manual de PDF e atesto/homologação na fonte única de horas. Operações curriculares exclusivas do perfil global de Coordenação; aluno comum consulta apenas as próprias horas. Liderança não cria notas nem cobertura técnica de USB/AR/praia.
- A publicação **não autoriza importar o PDF, cadastrar seus serviços ou lançar horas reais**. Nenhuma dessas ações foi realizada; novos registros dependem de solicitação expressa. Preservar todas as escalas e horas existentes.
- Implantação `dpl_EPz74NPMMwdF3LiaNA5833tedgse`, READY e PROMOTED, Node `24.x`, confirmada no domínio principal e na sessão da Coordenação. Migrações remotas `20261114215239` e `20261114215253`. Na cópia isolada: 683 testes e 113 verificações SQL aprovados, TypeScript/ESLint e compilação remota sem erros. Hashes de 17 tabelas/visões e de cinco guardas existentes preservados; zero atividades/turnos CFSD e zero crédito de Liderança ao concluir a entrega.
- Detalhes e evidências: `docs/ESTAGIO_PUBLICACAO_CFSD_T5_2026_11_14.md`.

## 14. Conciliação curricular dos serviços ABM / CFSD T5 — publicada, 14/11/2026

- Implementado vínculo curricular para os dez compromissos ABM existentes, com crédito integral de 12h por participação e ocupação mantida exclusivamente na fonte. As outras dez participações seguem no apoio direto CFSD; alvo de 20 participações de 18 cadetes, total de 240h. Não duplicar plantões, cadetes, horários ou créditos.
- Vínculos em rascunho não reservam horas; confirmação do enquadramento reserva 12h e não publica uma escala. Atesto e homologação são posteriores, exclusivos da Coordenação global ativa, com revisão por nova versão e proteção da fonte consultada. Planejamento soma o crédito sem criar outro intervalo de descanso. Relatórios curriculares separam o vínculo da agenda operacional.
- Migração remota `20261115001831` aplicada após autorização expressa, correspondente a `20261114230510_internship_cfsd_abm_reconciliation.sql`. Implantação `dpl_3xccMu4ChXKQ5Cn7wXMFPqCfRqt6`, READY e PROMOTED, Node 24, confirmada no domínio principal e na sessão da Coordenação. Inclui a prévia e a correção de enquadramento anteriores. Nenhum PDF importado, atividade/turno/vínculo real cadastrado ou crédito real lançado. Não interpretar a publicação como autorização de lançamento.
- Guardas operacionais anteriores preservadas. Divergências de função de 28/10 e intervalo de 12h de Cristine com USB continuam para conferência histórica; não alterar a escala, descartar suas 12h propostas nem relaxar o descanso das novas escalas.
- Validação do pacote isolado: 763 testes de aplicação em 114 arquivos, 139 verificações em PostgreSQL descartável, TypeScript/ESLint e compilação remota aprovados. Os 1.029 arquivos publicados foram conferidos por hash, com apenas 49 inclusões/alterações sobre a versão anterior. Hashes de 20 tabelas/visões e de cinco guardas, além dos saldos curriculares, intactos antes/depois. Zero atividades, turnos, autorizações T5, vínculos e execuções CFSD ao concluir; prévia 20/18/240h e alertas conferidos sem enviar formulários. Implementação, publicação e evidências em docs/ESTAGIO_CONCILIACAO_ABM_CFSD_T5.md.

## 15. CFSD T5 — cadastro e homologação concluídos, 14/11/2026

- Após autorização posterior expressa, a confirmação do cumprimento das 20 participações pela Coordenação foi aceita como atesto neste chat. O solicitante informou **Cap Trajano** como supervisor. Atividade `f33a4233-a392-425d-a00d-d7c1594323b2`: dez vínculos ABM existentes e dez participações diretas em cinco turnos, **20 participações de 18 cadetes e 240h homologadas de Liderança**, zero reservas. J. Borges e Ariadne têm 24h cada por dois dias diferentes; os outros 16 participantes, 12h cada.
- **Não repetir o cadastro ou lançar outro crédito para os mesmos serviços.** Consultar os IDs e as versões vigentes em `docs/evidencias/cfsd-t5-registro-homologacao-2026-11-14.json`. A prévia reconhece as 20 participações e as 240h já homologadas.
- As diferenças de função de M. Nascimento e J. Borges em 28/10 foram documentadas nos vínculos, sem alterar funções, cadetes ou horários ABM. O crédito é curricular; os dez compromissos ABM não foram duplicados.
- Cristine foi expressamente autorizada como **registro histórico** de 27/10, 18h, a 28/10, 06h, após confirmação de cumprimento. Atesto histórico imutável/auditado referencia o USB anterior e o hash de sua execução vigente. USB e homologação preservados. A guarda central consulta somente esse atesto para o par histórico autorizado; demais condições e guardas permanecem. **Novas escalas continuam com descanso mínimo de 24h**, sem liberação geral de sobreposição ou outros bloqueios.
- Migração remota `20261115011828`, correspondente a `20261115011231_internship_cfsd_t5_historical_attestation.sql`. Validação: 172 verificações SQL descartáveis, lote atômico, saldos dos 30 cadetes conferidos, 3.637 linhas anteriores de 20 tabelas/visões intactas por hash e tela em produção com 240h já homologadas. Analisador de segurança sem alteração de avisos. Registro em `docs/ESTAGIO_CFSD_T5_REGISTRO_E_HOMOLOGACAO.md`.

## 16. Praia: hora adicional e homologação automática — 15/11/2026

- Por autorização expressa, 30 participações de praia de 24/10 a 08/11 foram corrigidas de 8h para 9h por novas versões, +30h para 20 cadetes. **Não repetir o lote.** Pontos, escalas, avaliações, dispensas e 410 registros anteriores ficaram preservados; evidência em `docs/evidencias/praia-correcao-automatica-e-auditoria-2026-11-15.json`.
- Jornada operacional de praia preservada em 10h–18h; no serviço integral, considerar 09h30–18h30 para crédito, com 30 minutos de mobilização e 30 de desmobilização. Regra permanente auditada em `internship_beach_credit_authorizations`, vigente para a automação desde 15/11. Justificativa identifica determinação da Coordenação e os dois períodos de 30 minutos.
- A rotina privada do banco executa a cada cinco minutos e homologa automaticamente a praia integral comprovada, sem nova interação da Coordenação: pontos compatíveis, avaliação própria recebida/liberada do oficial, período encerrado incluindo desmobilização, cadete e escala ativos, sem ocorrência, passagem ou QTS/instrução conflitante. Não recredita execução já existente. Não altera a guarda central de homologação nem notas acadêmicas.
- Falta de ponto, atraso/saída antecipada, jornada parcial, dispensa, incidente e prova conflitante não autorizam lançar 9h por suposição. O ponto e o relato originais continuam intactos. A rotina não cancela escalas nem restaura dispensas anteriores.
- Migração remota funcional `20261115160220`, fonte local `20261115154212_internship_beach_mobilization_automatic_credit.sql`; complemento local `20261115161637_internship_beach_correction_operator_only.sql` restringe a função de lote histórico ao operador do banco. Aplicativo `dpl_441p3LRVMJKM7h6LVfXnrpdCizQB`, READY e promovido; 74 testes de aplicação, 60 verificações SQL, TypeScript/ESLint/build e agendador real conferidos. Nenhum novo alerta de segurança em relação à linha de base.
- Auditoria posterior encontrou 14 dispensas de 18/10 zeradas; onze têm pontos e podem exigir crédito parcial, mas dependem de apuração da apresentação, ordem e desmobilização. Rivaldo/Sales têm saída fora do raio. **Não restaurar jornadas inteiras nem aplicar os intervalos brutos sem a definição das horas a considerar.** Há também 30 referências documentais preexistentes apontando outra participação; isso não revoga horas por si só. Novas solicitações devem usar o relatório em `docs/ESTAGIO_PRAIA_AUTOMATICA_E_AUDITORIA_2026_11_15.md`.

## 17. Horas parciais de 18/10 — homologadas em 15/11/2026

- A Coordenação autorizou expressamente homologar a prévia revista: **onze participações, 48h48**, início às 07h45 nos GBMs e às 09h30 nas praias, com 30min de mobilização e sem desmobilização adicional. Rivaldo e Sales foram expressamente considerados, com divergências originais preservadas nos pontos e relatos.
- Lote `e7f5eb41-5554-4224-91d5-7d189c892372` concluído pela RPC existente, sem migração, alteração de permissões ou publicação de aplicativo. Onze novas versões **parciais homologadas**, uma por participação, com 440 fichas anteriores imutáveis preservadas. **Não repetir o crédito.** IDs e conciliação em `docs/evidencias/homologacao-parciais-18-10-2026-concluida.json`.
- Escalas, pontos, relatos, avaliações, demais horas e CFSD preservados. Os outros 19 cadetes mantiveram seus saldos; João, Samilo e Caxias continuam com dispensas noturnas de zero horas. Livro oficial com 400 participações distintas e zero duplicidade; total curricular da turma após o lote: **4.740h48**.
- Valores por participação: Geovan 2h25; Artur 2h55; Gleiton 2h23; Ariadne 2h30; Hamilton 5h13; T. Santos 4h17; M. Nascimento 4h20; Freire 5h47; Serra Dias 5h47; Rivaldo 6h27; Sales 6h44. Os horários das fichas usam minutos completos conforme as 48h48 aprovadas; os pontos originais com segundos não foram alterados.


## 18. Projeção de praia, prévia atualizada e restrição operacional — 15/11/2026

> Decisão final da Coordenação em 06/12/2026. Para 07–13/12, manter a prévia anterior dos demais 29 cadetes, sem praia. J. Borges fica fora da escala da semana, inclusive dos plantões de AR de 08/12 e USB de 11/12 que chegaram a ser considerados. Manter a restrição operacional vigente. A Coordenação reavaliará o retorno após o recesso antes de qualquer nova designação.

- Praias integrais futuras abrangidas pela autorização vigente projetam **9h curriculares**, mantendo horários operacionais e descanso existente. Reservas do gerador, fila, balanceamento e prévia geral usam esse valor. Decisões homologadas prevalecem; não presumir hora integral adicional em serviço em andamento, parcial, com relato de exceção ou QTS conflitante.
- A nova publicação semanal exige assinatura do estado real, comparada atomicamente no banco; mudança de horas, compromissos ou demais dados de planejamento exige nova prévia. A função anterior foi preservada, mas sua chamada direta foi fechada. Repetir a mesma publicação já concluída não duplica compromissos.
- Por determinação expressa da Coordenação, **J. Borges permanece prioritária em praia e temporariamente bloqueada para novas designações de USB, AR e demais serviços de GBM**. Regra específica do programa, cadastrada em `internship_modality_limits`, sem nomes fixos no algoritmo. Registro `606ae969-d177-40cd-b6f5-bbe91be481d9`, requisição `1df255ec-6879-407e-959b-69a13f04ca89`, desde 15/11 e sem liberação presumida. A Coordenação pode encerrar com justificativa auditada. Contexto do escalante contém somente a regra operacional, sem diagnóstico. Não repetir o cadastro.
- **Preservar escalas publicadas, pontos e horas anteriores.** Nenhuma escala ou hora nova foi lançada nesta entrega. Na prévia geral de 16–22/11, 58/58 vagas e J. Borges em praia no dia 21/11 com 9h projetadas. A prévia não foi publicada. Praia apenas oferece no máximo quatro novos serviços/36h até 13/12; sábado e domingo seguidos continuam impedidos pelo descanso mínimo de 24h. Não prometer conclusão por praia nem criar crédito genérico de Liderança.
- Publicação `dpl_UME1iVVfzW5b198Nuip1UcZZhm7p`, READY e promovida no domínio principal, Node 24; migração remota `20261115182838`, fonte `20261115175633_internship_planning_projection_freshness.sql`. 755 testes do módulo, 45 verificações SQL descartáveis, TypeScript/ESLint/build aprovados; 1.046 arquivos de origem conferidos por hash. As 26 tabelas/visões, os saldos dos 30 cadetes e seis funções anteriores permaneceram intactos após a prévia; 400 participações oficiais, zero duplicidade e 4.740h48. A API de publicação em produção não foi usada para testes: revisão automática bloqueou essa tentativa; validação de rejeição realizada em banco descartável. Detalhes em `docs/ESTAGIO_PLANEJAMENTO_PRAIA_E_RESTRICAO_OPERACIONAL_2026_11_15.md` e sua evidência JSON.


## 19. CFSD T4 — Batismo de Fogo homologado em 20/11/2026

- Autorização expressa posterior: seis cadetes (Sabrina, Caxias, Gabriel, Dias Junior, João e Fredson), **12h de Liderança cada, 72h**. A Coordenação confirmou cumprimento, uso da confirmação como atesto, **Cap Trajano** como supervisor e término 12h após o início: **14/11/2026, 16h, a 15/11/2026, 04h**. CFSD T4 é a turma **2026.2**, distinta do T5/2026.3.
- Atividade `363ad707-eb98-43f7-a364-6c4576526dc7`. Um turno histórico com quatro oficineiros, 48h; dois vínculos com ABM de Sabrina/Caxias, 24h. ABM operacional original de 06h a 06h preservado; execução curricular atestada de 16h a 04h. Não duplicar ocupação, plantão ou crédito.
- **Não repetir cadastro ou homologação.** Livro oficial com 408 participações distintas, zero duplicidade; turma de 4.764h48 para **4.836h48**, Liderança **312h = 240h T5 + 72h T4**. Outros 24 cadetes mantiveram os saldos. Todas as linhas anteriores de 26 tabelas/visões foram conferidas dentro do lote atômico e preservadas.
- Migração remota `20261120203103`, fonte `20261120202628_internship_cfsd_t4_batismo_credit.sql`. A tabela de autorizações mantém o nome legado T5, com política T4 distinta `cfsd_t4_batismo_2026_11_12h`. Permissão específica de evento, intervalo e fontes; não concede crédito genérico ABM nem altera a regra de novas escalas. 187 verificações SQL descartáveis, oito testes de apresentação/contratos, TypeScript e ESLint aprovados.
- Evidência com IDs e saldos: `docs/evidencias/cfsd-t4-registro-homologacao-2026-11-20.json`. Relatório: `docs/ESTAGIO_CFSD_T4_BATISMO_REGISTRO_E_HOMOLOGACAO.md`. Lote com proteção contra repetição: `scripts/register-homologate-cfsd-t4-2026-11-14.sql`. Preservar T5, parciais de 18/10, escalas, pontos, avaliações e demais horas.

- Apresentação T4 publicada em `dpl_BfQ1ETZGiiLMfZzfsCLj1dEjDg6s`, READY no domínio principal, com as seis homologações conferidas na sessão da Coordenação. Quatro arquivos de aplicação ajustados, três fontes de migração/testes adicionadas e 1.042 arquivos anteriores reutilizados por SHA.

## 20. Homologações pendentes — lote de 255h concluído, 20/11/2026

- O administrador determinou homologar os casos comprovados e manter os duvidosos para análise. Confirmou carga integral quando a apresentação/liberação ocorreu por determinação da Coordenação e confirmou essa abrangência para os serviços de **14–19/11**, relativos à prova de 15/11, instruções e TAF. Confirmou 30min de mobilização e 30min de desmobilização nas praias de Gleiton, Ariadne e Artur de 15/11. Não generalizar esta decisão para atrasos ou serviços futuros.
- Lote **`eca42755-32ea-5d15-a59f-b4ec799c9677` concluído: 20 participações de 15 cadetes, +255h**. Horários dos pontos preservados em minutos na ficha; comparecimento parcial com crédito integral justificado. Três praias com 9h cada. **Não repetir o crédito.** Os 457 registros anteriores ficaram intactos; agora 477 fichas e 428 participações oficiais distintas, zero duplicidade. Total da turma **5.091h48 (67,89%)**, faltam 2.408h12. Liderança permanece em 312h.
- Restam 17 participações: nove sem ficha respondida; Hamilton e J. Borges/praia de 15/11 e Dias Junior/USB de 17/11 sem ponto de saída; Carolina/AR e Giovanna/USB de 15/11, Rivaldo/AR e Carolina/USB de 17/11 com localização divergente; Sales/USB de 16/11 com prefixo AR 049 na ficha. A autorização de Rivaldo/Sales de 18/10 não cobre essas outras datas. Conferir fontes antes de decidir; não fabricar ponto ou avaliação.
- Avaliações e notas não foram liberadas/alteradas. A confirmação de carga não equivale a identidade/protocolo do WhatsApp conferidos. Não criar valores fictícios nesses campos. Pendência de avaliação pode coexistir com horas já homologadas; não repetir crédito para limpar cartões. Não foi acrescentado selo/aviso de processamento automático.
- Preservados os hashes de 24 fontes; somente execuções e livro oficial receberam as 20 inclusões. Conferência dos saldos dos 30 com o gerador e livro oficial; painel publicado mostra 5.091h48 e 67,9%. Quinze verificações do lote em PostgreSQL descartável. Sem nova migração, deploy, alteração de permissões, escala ou automação permanente USB/AR.
- Plano, fila humana, totais e evidências: `docs/ESTAGIO_HOMOLOGACOES_PENDENTES_2026_11_20.md`; registros `docs/evidencias/homologacoes-pendentes-2026-11-20-concluidas.json`; verificação `docs/evidencias/homologacoes-pendentes-2026-11-20-verificacao.json`.

## 21. USB/AR — homologação de casos simples publicada, 20/11/2026

- Por autorização expressa posterior, instalada rotina permanente a cada cinco minutos para USB/AR encerrados, ficha própria completa recebida/liberada, pontos no local cobrindo a jornada e ausência de exceções. A presença na OBM é comparada ao padrão da escala quando ele já inclui deslocamento ABM; o crédito permanece em 12h/24h, sem bônus novo. Não presumir tolerância nem estender a autorização excepcional de horários de 14–19/11.
- Nova autorização `0a9a47d5-05fc-4501-970e-5f1097e0f6ed`, requisição `cd5bc9b1-5f21-45b7-9b60-e502c408758c`, exclusiva da Coordenação global ativa. Job `internship-gbm-auto-credit` (ID 2). Migração remota `20261120214704`, fonte `20261120213759_internship_gbm_automatic_credit.sql`. **Não repetir a ativação nem criar outra regra para o mesmo programa.**
- Qualquer execução já existente (inclusive pendente, dispensa, falta ou parcial) impede novo crédito pela rotina. Pontos ausentes/divergentes, ficha devolvida/revogada/incompleta, viatura incompatível, R/I/ocorrência, passagem, alteração pendente e conflito de instrução/QTS ficam para a Coordenação. N não significa ausência. A automação não libera avaliação, não cria nota ou confirmação de WhatsApp e não adiciona selo/aviso à interface.
- Na ativação, zero novo crédito e as mesmas 17 pendências (15 USB/AR e duas praias). Total **5.091h48 / 67,89%**, 428 participações distintas, Liderança 312h. Preservados hashes das 26 fontes e nove funções anteriores; 185 verificações SQL descartáveis aprovadas, sem novo aviso de segurança. Publicação apenas da rotina no banco; frontend e automação de praia preservados.
- Regra, limites e evidências: `docs/ESTAGIO_HOMOLOGACAO_AUTOMATICA_USB_AR_2026_11_20.md`; recibos privados vinculam avaliação/pontos/execução e impedem repetição. A prévia `internship_private.process_gbm_credits(false)` não lança horas. Desativar a autorização suspende novos processamentos sem apagar histórico.

## 22. Homologações e segurança — 21/11/2026

- Após confirmações expressas da Coordenação, 20 participações foram homologadas, **231h**: lotes `302c1aba-0b60-48e4-9511-28601bab1b90` (84h), `8d92654f-c270-46ae-b39b-13be52814617` (78h), `77e2b79a-1c7f-4628-aa09-0b90ea538e34` (12h), `beef22a9-c1b4-4fb5-8904-bd64f0e383ed` (45h) e `4d7d62df-28b1-454f-a843-4d9921c35de9` (12h). **Não repetir os créditos.** Pontos originais intactos; saídas sem ponto e divergências aceitas apenas nos casos expressamente atestados.
- Corrigidas por revisão 22 referências documentais de avaliação, lote `706a5651-710c-4f7e-bdb1-405ccd78de24`, preservadas as versões e horas anteriores. **Não repetir as revisões.** Oito referências seguem para apuração; não presumir ficha própria ou confirmar WhatsApp sem evidência.
- Livro oficial conferido: **448 participações distintas, 5.322h48**, zero duplicidade. Havia oito serviços encerrados aguardando ficha do avaliador; Freire/17 e Rivaldo/20 também apresentavam GPS divergente. Não homologar sem a ficha nem estender automaticamente atestos individuais a outros serviços.
- Para Freire/USB de 17–18/11, a Coordenação atestou cumprimento apesar do GPS na saída registrada às 04h43. Para Rivaldo/AR de 20–21/11, atestou cumprimento e determinou considerar saída às 06h, preservando o ponto fora do local às 08h01. Ambos aguardam ficha; não repetir a confirmação de GPS/horário já prestada nem homologar antes da ficha.
- Visões de alunos e saúde protegidas por perfil ativo; acesso anônimo bloqueado. Instrutor não lê diretamente a tabela civil de alunos; escala operacional usa a visão básica. Aplicativo `dpl_AbygL51FxeCegsNUix2uQcnnKvLR`, READY e promovido. Migrações remotas `20261122000747` e `20261122001734`.
- Instrutor também deixou de consultar diretamente contatos privados; o cartão operacional mantém os contatos autorizados. Migração remota `20261122020630`, fonte `20261122003602_restrict_instructor_private_contacts.sql`. Acesso do aluno ao próprio contato e da Coordenação/Secretaria preservado.
- Rotina de prazos de acompanhamento não pode ser chamada anonimamente; aluno ativo só aciona seus próprios registros, Coordenação ativa e serviço mantêm varredura geral. Migrações remotas `20261122003207` e `20261122003350`. Avisos remanescentes do analisador ainda exigem revisão individual.
- Detalhes, limites, testes e listas: `docs/ESTAGIO_HOMOLOGACOES_E_SEGURANCA_2026_11_21.md`.

## Prévia final de GBM de 07 a 13/12/2026

A distribuição confirmada pela Coordenação está cadastrada em `internship_prepared_week_slots`. O formulário **Gerar escala de GBM** recupera 58 postos, sendo 42 regulares e 16 complementares, no total de 732h. A semana não tem praia nem plantões de J. Borges. Gabriel já supera a meta na base comprometida e os outros 28 cadetes recebem os plantões da prévia. A geração reconfere a disponibilidade e a publicação continua a cargo do escalante. As 250h dos 29 são uma projeção condicionada à execução e à homologação. Consultar a agenda e as publicações antes de repetir qualquer operação sobre essa semana.

## 23. Fechamento das notas pelo Anexo IV — 14/12/2026

- A Coordenação decidiu apurar as notas **exclusivamente pelo Anexo IV, para todos os plantões**, inclusive os anteriores a 12/10. Exigir 50% dos critérios em cada bloco e aplicar NC 40% / NT 60%. A ficha abaixo do mínimo fica no histórico e fora da média. Fica sem efeito o aproveitamento de 100% do bloco comum autorizado em 15/10.
- As 24 conversões `pacote1-historico-comum-v1` foram revogadas pela tela de Pontuação ("Revogar somente a conversão"), com motivo registrado. Resultado: **463 notas, 0 exceções, 0 pendentes**. Fichas, conceitos e horas preservados. **Não restaurar nem estender a exceção** sem nova decisão. Não aplicar a regra do bloco comum a outras fichas.
- Notas continuam exclusivas da Coordenação. A publicação ao aluno depende de decisão da reunião da Coordenação; o plano está em `docs/ESTAGIO_PLANO_PUBLICACAO_NOTAS_ALUNO.md`. Tela de publicação em `/coordenacao/estagio/pontuacao/publicacao` (branch `feat/nota-estagio-aluno`). Migração `20261214200000_internship_score_student_release.sql` aplicada com o mesmo número no histórico remoto; fichas, conversões, revisões, lotes e execuções intactos por hash. Implantação `dpl_DZDuc3q5KZ76bD1s2qqXchvefXSf`, READY no domínio principal. A prévia dos 30 cadetes não mostrou bloqueios, e as notas finais bateram, uma a uma, com a simulação somente pelo Anexo IV. **Publicadas em 15/12/2026, 12h24**, após a reunião da Coordenação, na tela de publicação pela sessão de FRANCIELTON ARAÚJO AMADOR: 29 cadetes, versão 1, fundamento "Publicação autorizada.". As NFE gravadas conferem uma a uma com a prévia. **J. Borges não publicada** por decisão da Coordenação (186h de 250h); publicar só por nova ação deliberada. Não republicar sem mudança; correção de ficha exige nova versão pela tela. Aviso enviado às 12h37 pelo comunicado `648d317e-1bf4-41f9-b369-dc0bbe783a45` com push (17 cadetes receberam); não reenviar. Detalhes em `docs/ESTAGIO_FECHAMENTO_ANEXO_IV_2026_12_14.md`.

## Prorrogação do estágio até 31/12/2026 — 14/12/2026

- Ian não conseguia publicar o Dia ao 1º Ano porque o programa "Estágio Supervisionado CFO 2026.1" terminava em 13/12. Suas delegações (`internship_administrators` e `schedule_publishers`) já estavam ativas e não foram alteradas.
- Por determinação da Coordenação, `ends_on` passou para **31/12/2026**, aplicado em produção pela migração `20261214120000_internship_program_extend_2026_12_31.sql`, com o mesmo número no histórico remoto. A guarda de programa publicado foi desligada só nessa transação e já está ativa de novo; a alteração ficou registrada em `audit_logs`. Nova prorrogação exige outra decisão expressa.
- Teste como Ian, com reversão ao final: a publicação do Dia ao 1º Ano de 14/12 passou. Nenhuma escala foi gravada.

## 24. Sugestões dos usuários do estágio — 14/12/2026

- "Meu Estágio" lista o plantão mais recente primeiro. O alerta de ponto fora do raio mostra a distância, o raio, o excesso, a precisão do GPS e o que fazer. O ponto continua sendo salvo, sem desconto automático.
- Lembrete dos plantões do estágio com antecedência escolhida pelo cadete (dias, horas e minutos; de 5 minutos a 7 dias), no card "Lembrete dos plantões" em `/aluno/estagio`. `pg_cron` (`internship-shift-reminders`, a cada 5 minutos) chama `/api/jobs/shift-reminders` via `pg_net`; a URL e o `CRON_SECRET` ficam no Vault (`shift_reminders_url`, `cron_secret`). **Sem esses segredos, nada é enviado.** A escala da Academia mantém o lembrete de véspera. **Ativado em 14/12**: segredos no Vault, `CRON_SECRET` renovado na Vercel e implantação `dpl_BHwF8uUPwuzay82YEajyLtne3GVd`; primeira chamada com resposta 200.
- Escala do oficial de praia: **um oficial por dia, para todos os postos**, cadastrado somente pela Coordenação em `/coordenacao/estagio/oficiais` e auditado. Aparece no cartão do plantão de praia e como primeira sugestão no convite de avaliação. Não altera turnos ou planos publicados.
- Migrações `20261214213000` e `20261214223000` aplicadas por transação com registro no histórico remoto. Hashes de 12 tabelas protegidas intactos. Implantação `dpl_3A3LjDfsxkFmVQQsha8eYyGYQ7Gj`, depois `dpl_2FxmxJedW2SH54XCaphXXYjiyLBo` (cartão do lembrete aberto em destaque enquanto não configurado), READY, branch `feat/estagio-sugestoes-usuarios`, descendente de `feat/nota-estagio-aluno`. Detalhes em `docs/ESTAGIO_SUGESTOES_USUARIOS_2026_12_14.md`.

## 25. Guia de Trânsito e publicação sobreposta — 21/12/2026

- Em 18/12, `/aluno/guia-transito` (branch `feat/guia-transito`, commit `5b1508e`) foi publicado a partir de uma base sem os commits de 15/12 e tirou da produção lembretes, push dos Comunicados e demais ajustes. Corrigido em 21/12 pela junção `342ee70`, implantação `dpl_EF4r51dkerWdnCobk6YWUaa4jWcK`.
- **Antes de `vercel deploy --prod`, confirmar que o commit contém a última versão publicada** (`git merge-base --is-ancestor <último-publicado> HEAD`). O `main` está atrasado; a produção sai de branches de trabalho.
- A guia é preenchida na tela e não é salva; a Coordenação não tem registro de quem viaja.
