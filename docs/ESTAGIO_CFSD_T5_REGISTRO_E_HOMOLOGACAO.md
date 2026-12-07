# CFSD T5 — cadastro e homologação das 20 participações

Concluído em **14/11/2026, às 22h22 de Belém**, após autorização expressa para cadastrar os registros e usar a confirmação da Coordenação como atesto. A conferência final ocorreu às 22h25 (15/11 em UTC).

## Resultado em produção

- Atividade: **Semana Zero — Apoio ao CFSD T5 (2026.3), 26–30/10/2026**.
- Supervisor informado pelo solicitante: **Cap Trajano**. Local: Academia Bombeiro Militar (ABM).
- **20 participações de 18 cadetes, todas homologadas com 12h de Liderança: 240h**, sem reservas pendentes.
- Dez vínculos curriculares referenciam os compromissos ABM já publicados; cinco novos turnos históricos registram as outras dez participações de apoio direto.
- J. Borges e Ariadne receberam 24h cada, por participarem em dois dias diferentes; os outros 16 participantes receberam 12h cada. Os 12 cadetes que não participaram não tiveram acréscimos.

Identificador da atividade: `f33a4233-a392-425d-a00d-d7c1594323b2`.

[Consultar no CFO Alunos](https://cfo-alunos.vercel.app/coordenacao/estagio/cfsd?programa=345ddc36-01c1-4c86-8410-9bcd2d38ba6f).

## Atesto e divergências

A comprovação é a confirmação da Coordenação comunicada pelo solicitante neste chat: cumprimento das 20 participações, com 12h de Liderança por participação. Essa confirmação foi expressamente autorizada como atesto. O registro distingue esse atesto da escala prevista recebida em PDF; não afirma a existência de documento físico de presença ou de atesto assinado pelo supervisor.

Em 28/10, M. Nascimento consta como Dia no PDF e Apoio no sistema; J. Borges consta como Apoio no PDF e Dia no sistema. As duas divergências foram documentadas na justificativa dos vínculos, sem troca de nomes, funções ou horários na escala ABM.

As dez jornadas ABM mantêm seus intervalos operacionais de 24h. O crédito homologado é de 12h por participação, separado da ocupação operacional; os vínculos não acrescentam outro compromisso à agenda.

## Registro histórico de Cristine

Foi registrado o apoio de 27/10, 18h, a 28/10, 06h, com 12h de Liderança, conforme o atesto e a determinação expressa de tratamento histórico. O USB de 26/10, 18h, a 27/10, 06h, e sua homologação de 12h ficaram intactos.

Um atesto histórico imutável e auditado, exclusivo da Coordenação, referencia o compromisso USB e o hash da execução vigente. A guarda central consulta esse atesto apenas para o par histórico autorizado. O intervalo de 12h continua documentado; não se transforma em descanso operacional regular.

A exceção está limitada ao apoio T5 de 27/10/2026, 18h, a 28/10/2026, 06h, após o USB homologado da mesma cadete e sem sobreposição. Outras datas, outros compromissos, outros cadetes sem atesto, ABM, QTS, impedimentos, aniversário e frequência de descansos mantêm seus bloqueios. A regra das novas escalas continua em 24h.

Migração remota: `20261115011828`, `internship_cfsd_t5_historical_attestation`. Arquivo local: `supabase/migrations/20261115011231_internship_cfsd_t5_historical_attestation.sql`. SHA-256: `084b9035113a12da23f72f9bf02a9009b2c0e242fe57f72a2f8ca9f898293119`. A migração não lançou dados; o atesto e o lote foram gravados depois pelas operações protegidas.

## Verificação e preservação

- Lote gravado em uma única transação pelas RPCs oficiais, com verificação de identidades, fontes ABM, total de 20 participações/18 cadetes/14.400 minutos e preservação das linhas anteriores antes de concluir.
- **3.637 linhas anteriores de 20 tabelas/visões** conservaram seus hashes: ABM, escalas, participações, execuções, carga oficial, avaliações, notas e catálogos. Apenas os novos registros autorizados foram acrescentados.
- Carga dos 30 cadetes comparada antes/depois: acréscimos exatamente iguais às participações autorizadas, somando 240h. Liderança: 240h homologadas e zero reservas.
- Guarda central alterada apenas pela consulta ao atesto histórico; demais condições idênticas. Guardas de turno, execução, frequência de descansos e homologação intactas. Nenhum gatilho foi desativado.
- **172 verificações em PostgreSQL descartável** aprovadas, incluindo 33 adicionais do histórico: bloqueios sem atesto, acesso, reenvio, fonte alterada, fuso horário, preservação do USB e demais impedimentos.
- RLS habilitada na nova tabela; nenhuma função histórica com execução anônima; analisador de segurança sem alteração de avisos. Conferidos 47 eventos de auditoria das entidades verificadas: atividade, turnos, vínculos, execuções e atesto histórico.
- Tela autenticada da Coordenação conferida sem reenviar formulários: atividade/supervisor, cinco turnos, dez créditos ABM e prévia com 240h já homologadas. O alerta histórico de descanso permanece visível. A área já publicada apresentou os dados sem nova implantação do aplicativo nesta etapa.

[Evidência com os 20 registros e comparação dos saldos](evidencias/cfsd-t5-registro-homologacao-2026-11-14.json).

Não repetir o lote. Para revisão, partir dos identificadores e das versões vigentes. A prévia já reconhece os vínculos e as participações homologadas.
