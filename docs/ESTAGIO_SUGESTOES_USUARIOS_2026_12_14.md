# Sugestões dos usuários do estágio — 14/12/2026

Branch `feat/estagio-sugestoes-usuarios`, criada a partir de `feat/nota-estagio-aluno` (2ec1105), que é a versão em produção. A branch da nota não foi alterada. Não altera escalas, pontos, horas ou avaliações. Migrações e deploy foram feitos em 14/12, após autorização expressa (ver seção final).

## 1. Ordem dos plantões em "Meu Estágio" — implementado

- `internship_my_shifts` devolve os plantões em ordem crescente de início (`order by sh.starts_at`). Por isso, o plantão mais recente ficava no fim da lista.
- A página `/aluno/estagio` passa a ordenar no servidor, do maior para o menor início (`domain/myShifts.ts`). A RPC não foi alterada; o Diário de ocorrências e os demais usos mantêm a ordem atual.
- Plantões futuros já publicados também ficam acima dos anteriores, porque têm início mais recente. "Minhas avaliações" já vinha da mais nova para a mais antiga (`submitted_at desc`).

## 4. Aviso de ponto fora do raio — implementado

- O ponto continua sendo salvo, como antes. O alerta exibido logo após o registro, e também ao reabrir a página, agora:
  - informa, em destaque, que a entrada ou a saída foi registrada fora do raio do local do serviço;
  - mostra a distância até o local, o raio aceito, quanto passou do limite e a precisão do aparelho (por exemplo, "1,5 km … raio de 200 m (1,3 km além do limite)");
  - lista o que fazer: ir ao local ou registrar a saída ainda dentro do raio e, se havia motivo, informar a Coordenação. Também avisa que o ponto não precisa ser repetido e que as horas não sofrem desconto automático.
- Os alertas de GPS impreciso e de local sem coordenadas continuam como estavam.
- **Pendente (opcional):** avisar *antes* de salvar, para o cadete se aproximar e tentar de novo. Hoje o aluno não tem acesso às coordenadas do local (RLS restrita à administração). Isso exige uma RPC somente leitura, como `internship_my_point_preview(assignment, lat, lng, precisão)`, que devolva só a distância e a situação, e portanto uma migração.

## 3. Lembretes com dias, horas e minutos — em produção; envio aguarda os segredos do Vault

### Defeito encontrado

- `/api/jobs/duty-reminders` envia um lembrete da **escala da Academia** (`schedule_live_roster`). A chamada ocorre **uma vez por dia**, pelo cron `0 21 * * *` (18h em Belém), para os serviços **do dia seguinte**. Não há preferência de antecedência.
- O turno `morning` existe no código, mas **nenhum cron o chama**.
- Os serviços da Academia têm só a **data**, sem horário de início. Os **plantões do estágio**, que têm `starts_at`, não recebiam lembrete algum.
- O cron do Vercel no plano atual (Hobby) roda no máximo uma vez por dia, com precisão de hora.

### Solução (decisão de 14/12: `pg_cron` + `pg_net`)

- **Escopo:** plantões do estágio (participações `prevista` em turnos e programas publicados). A escala da Academia mantém o lembrete de véspera, porque não tem horário de início.
- **Tela do aluno** (`/aluno/estagio`, acima de "Meus plantões"): "Lembrete dos plantões", com campos de dias, horas e minutos (de 5 minutos a 7 dias), opção de desativar e o controle para ativar as notificações no aparelho. Sem a tabela (migração ainda não aplicada), a opção não aparece.
- **Migração** `20261214213000_internship_shift_reminders.sql`:
  - `internship_shift_reminder_preferences`: uma antecedência por conta. A RLS permite somente o próprio cadete ativo; a Coordenação não lê nem grava as preferências.
  - `internship_shift_reminder_deliveries`: deduplicação por (participação, antecedência, canal, destinatário), com retentativa limitada a 5. A Coordenação pode ler.
  - `internship_due_shift_reminders(now, janela)`: lembretes devidos na janela de 15 minutos; não envia após o início do plantão nem para participação cancelada ou conta inativa. Execução exclusiva do `service_role`.
  - `internship_reserve_shift_reminder(...)`: reserva sem repetição, também exclusiva do `service_role`.
  - `pg_net` habilitado e `internship_private.request_shift_reminders()` agendado no `pg_cron` a cada 5 minutos. A função lê `shift_reminders_url` e `cron_secret` do Vault e chama `GET /api/jobs/shift-reminders` com `Authorization: Bearer`. **Sem os dois segredos, não faz nada.**
- **Aplicativo:** `/api/jobs/shift-reminders` exige o `CRON_SECRET` e envia Web Push (validade até o início do plantão) e e-mail, como os lembretes existentes. Exemplo de aviso: "Plantão em 1 hora e 30 minutos — USB · 1º GBM, início em 15/12/2026, 07:00".
- **Não altera** escalas, pontos, horas, avaliações, os lembretes de véspera da Academia nem os crons do Vercel.

### Validação

- 21 testes de aplicação novos: domínio, ação de preferência e envio com deduplicação e falha.
- 28 verificações pgTAP (`supabase/tests/internship_shift_reminders.test.sql`) em Postgres descartável (`supabase/postgres:17.6.1.121`), com as 188 migrações aplicadas. Seis delas (0085, 0087, 0088, 0092, 0095 e 0096), que dependem de dados reais de produção, caíram no modo alternativo, como de costume. As verificações cobrem RLS, limites, janela, cancelamento, conta inativa, deduplicação, retentativa, permissões, `cron.job` e a chamada `pg_net` com segredos do Vault.

### Ativação (cada passo depende de autorização expressa)

1. Deploy do aplicativo. Sem a migração, a opção continua oculta.
2. Aplicar a migração em produção com `supabase db query --linked`, em transação.
3. Criar os segredos no Vault, pelo operador, sem registrá-los no repositório:
   `select vault.create_secret('https://<domínio principal>/api/jobs/shift-reminders','shift_reminders_url');`
   `select vault.create_secret('<mesmo valor do CRON_SECRET>','cron_secret');`
4. Conferir `net._http_response` e `internship_shift_reminder_deliveries` após o primeiro plantão com lembrete.

## 2. Escala do oficial de praia — em produção

Decisão de 14/12: **um oficial por dia, para todos os postos de praia.**

### O que existia

- O dia de praia (`internship_schedule_lifeguard_day*`) grava `officer_name` opcional no plano de operação e `planned_supervisor_name` nos cinco postos. É texto livre, sem telefone, informado só na publicação.
- A escala DOP (`internship_officer_rosters`) cobre apenas o Superior de Dia e os 1º, 2º e 5º GBMs.

### Implementação

- **Migração** `20261214223000_internship_beach_officer_duties.sql`: tabela `internship_beach_officer_duties` (`duty_date` única, `officer_name` com 3 a 120 caracteres, `phone` no formato `55` + DDD + número, `updated_by`, `updated_at`).
  - RLS: leitura pela Coordenação e pelos alunos, como na escala DOP; o instrutor não lê. Gravação, substituição e remoção **somente pela Coordenação**, também como na escala DOP; um gatilho registra a autoria.
  - Toda inclusão, alteração ou remoção vai para `audit_logs` (`internship_audit_change`).
  - Não altera turnos, planos de operação, participações, pontos, horas ou avaliações.
- **Coordenação:** em `/coordenacao/estagio/oficiais`, a seção "Oficial de praia" tem data, posto e nome, telefone (normalizado como na escala DOP), a lista a partir da semana anterior e a opção de remover. Salvar em uma data que já tem oficial substitui o anterior. A seção fica oculta até a migração ser aplicada.
- **Aluno:** no cartão do plantão de praia aparece "Oficial de praia (escala): NOME · telefone", e ele vem como primeira sugestão no convite de avaliação, com o rótulo "oficial de praia · escala", sem duplicar um contato já confirmado. O aviso para confirmar quem de fato acompanhou o serviço continua.
- **Não alterado:** a página de revisão da avaliação da Coordenação continua sugerindo só os contatos atuais.

### Validação

- 13 testes de aplicação novos ou ampliados: escolha pela data de Belém, sugestão sem duplicar, rótulo e ações com validação e restrição à Coordenação.
- 23 verificações pgTAP (`supabase/tests/internship_beach_officer_duties.test.sql`) em banco descartável com as 190 migrações. Cobrem um oficial por dia, substituição, formato, permissões de Coordenação, aluno, instrutor e anônimo, auditoria das três operações e turnos e planos de praia intactos por hash.

### Ativação

Com autorização expressa: aplicar a migração via `supabase db query --linked`, em transação, e fazer o deploy do aplicativo, em qualquer ordem. Depois, a Coordenação cadastra os oficiais em "Oficial de praia".

## Aplicação em produção — 14/12/2026

- O `db push` não pôde ser usado (o histórico remoto diverge). Por isso, as duas migrações foram aplicadas em uma única transação via `supabase db query --linked`, junto com os registros `20261214213000` e `20261214223000` em `supabase_migrations.schema_migrations`. Antes disso, um ensaio em produção terminou com erro proposital e foi desfeito: 3 tabelas, 1 agendamento, `pg_net` 0.20.0, 2 versões e 4 políticas.
- **Dados preservados:** hashes iguais antes e depois em 12 tabelas: programas (1), turnos (719), participações (895), pontos (1.066), execuções de horas (763), avaliações (711), planos de operação (34), escala DOP (84), execuções CFSD (19), assinaturas push (36), lembretes de véspera (96) e notas publicadas (0).
- **Acessos:** anônimo sem leitura das três tabelas novas; RLS ativa; `authenticated` sem execução das funções de lembrete e do agendador; `service_role` executa a consulta de lembretes devidos. As três tabelas estão vazias.
- **Agendador:** `internship-shift-reminders` executou às 20h45 com `succeeded`. Sem os segredos do Vault, não chama o aplicativo.
- **Implantação:** `dpl_3A3LjDfsxkFmVQQsha8eYyGYQ7Gj`, READY, alias `cfo-alunos.vercel.app`, a partir do commit `1c78552` (descendente de `feat/nota-estagio-aluno`, 2ec1105). `/api/jobs/shift-reminders` responde 401 sem o segredo ou com segredo errado.
- **Ajuste posterior:** o cartão "Lembrete dos plantões" abre em destaque enquanto o cadete não configura a antecedência (commit `bf686b7`, implantação `dpl_2FxmxJedW2SH54XCaphXXYjiyLBo`, READY em `cfo-alunos.vercel.app`).
- **Ativação dos lembretes (14/12, 21h):** o administrador gerou um novo `CRON_SECRET`, salvo como Secret na Vercel (o anterior não podia ser revelado), e criou `shift_reminders_url` e `cron_secret` no Vault. Redeploy `dpl_BHwF8uUPwuzay82YEajyLtne3GVd`, READY. A chamada do agendador às 00:05 UTC, anterior ao redeploy, recebeu 401; a das 00:10 UTC recebeu **200** (`due` 0). Os demais jobs do Vercel usam o novo valor automaticamente. Pendente apenas a conferência visual das telas com sessão de aluno e de Coordenação.
