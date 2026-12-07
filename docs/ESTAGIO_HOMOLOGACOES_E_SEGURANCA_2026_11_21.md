# Homologações, referências e segurança — 21/11/2026

## Resultado curricular

A Coordenação confirmou expressamente nesta conversa os horários por determinação para Caxias, Ian Lima, Pablo e Samilo no serviço de 20–21/11; a manutenção das modalidades originais de Sales/16, Gleiton/19 e Giovanna/19 apesar dos prefixos informados; o cumprimento e os dois períodos de 30 minutos das praias de Hamilton e J. Borges/15; o horário relatado de Dias Junior/17–18; o cumprimento dos quatro serviços com divergência de GPS; e, para Carolina/17–18, saída às 06h. Os pontos e fichas originais não foram alterados nem foram criados pontos fictícios.

Foram homologadas **20 participações, 231h**, pelos lotes idempotentes:

- `302c1aba-0b60-48e4-9511-28601bab1b90`: Sales, Giovanna, Gleiton, Caxias, Ian Lima, Pablo e Samilo; 12h cada, 84h.
- `8d92654f-c270-46ae-b39b-13be52814617`: Carolina/15 (24h), Giovanna/15 (12h), Hamilton/15 (9h), J. Borges/15 (9h), Dias Junior/17 (12h) e Rivaldo/17 (12h); 78h.
- `77e2b79a-1c7f-4628-aa09-0b90ea538e34`: Carolina/17, 12h, após autorização expressa reiterada.
- `beef22a9-c1b4-4fb5-8904-bd64f0e383ed`: Geovan, Giovanna, Ariadne, Artur e Juliana nas praias de 21/11; 9h cada, 45h, por determinação expressa apesar das entradas registradas após o início da escala.
- `4d7d62df-28b1-454f-a843-4d9921c35de9`: Freire/USB de 20–21/11; 12h, saída às 06h atestada, com ponto original posterior e fora do posto preservado.

O lote inicial de sete atestos foi rejeitado pela revisão automática, que considerou insuficiente a evidência da autorização de Carolina/17. Nenhum registro foi gravado nessa tentativa. Os seis demais foram processados separadamente. Após nova autorização expressa, o caso de Carolina foi submetido isoladamente e concluído. A saída curricular foi registrada às 06h; o ponto posterior e fora do local permaneceu intacto.

Os horários nas fichas seguem os pontos em minutos, exceto saídas atestadas sem ponto de Hamilton e J. Borges às 18h (acrescidos 30 min de desmobilização), de Dias Junior às 05h32 conforme relato confirmado e de Carolina às 06h conforme determinação. Nas praias foram acrescidos também os 30 min de mobilização confirmados. Comparecimento parcial com crédito integral autorizado, sem alterar a escala. A avaliação de Ian foi enviada às 05h02 antes do término nominal, e houve ponto de saída às 06h04; a ficha e os pontos foram preservados. A ficha de Carolina/17 tem observações técnicas N; não se criou nota ou avaliação técnica.

Cada lote foi testado em PostgreSQL descartável com repetição, fonte modificada, ficha ausente, localização divergente, decisão concorrente e coordenação inativa. Os lotes conferem atômica e individualmente a preservação de 26 fontes e os saldos. Confirmação final: **448 participações distintas, sem duplicidade; 5.322h48 de 7.500h, 70,97%**. O saldo anterior era 5.091h48. Não repetir nenhum lote.

## Referências de avaliação

Das 30 referências históricas apontando a ficha de outra participação, 22 possuíam ficha própria mais recente liberada e contexto compatível. Lote `706a5651-710c-4f7e-bdb1-405ccd78de24`: 22 novas versões retificaram a referência, sem alterar horas, horários, presença, supervisor ou ocorrência. As versões anteriores permanecem imutáveis. No momento das revisões, o livro continuou com 442 participações, 5.265h48 e zero duplicidade; seis homologações posteriores levaram-no ao total acima. O lote foi testado em banco descartável com repetição e cenários de fonte alterada, ficha revogada, contexto divergente e perfil inativo. Não repetir.

Oito referências continuam para apuração: Sales/21-10; P. Amaral, Sales e V. Martins/24–25-10; Cristine/08 e 11-11; Ian Lima e M. Nascimento/13-11. A ficha própria de Ian está respondida mas não liberada; as demais estão aguardando, revogadas ou ausentes. Não revogar os créditos existentes nem inventar confirmação de identidade ou WhatsApp.

## Horas ainda pendentes

Na última consulta havia **oito serviços encerrados, 96h nominais previstas**, todos aguardando ficha própria. A previsão não é crédito comprovado:

- 16/11: Sabrina/AR e Cristine/USB.
- 17/11: Freire/USB; saída registrada fora do local às 04h43. A Coordenação confirmou o cumprimento apesar da localização; aguarda ficha própria.
- 18/11: V. Martins/USB e Artur/AR.
- 19/11: Dias Junior/USB e Serra Dias/AR.
- 20/11: Rivaldo/AR aguarda ficha; ponto de saída às 08h01 fora do local. A Coordenação confirmou o cumprimento e determinou considerar a saída às 06h, preservando o ponto original.

As rotinas automáticas de USB/AR e praia continuam ativas a cada cinco minutos; a prévia USB/AR retornou zero caso regular elegível. Ficha recebida não equivale automaticamente a nota ou homologação; após o recebimento, revalidar pontos, horário e conflitos. A autorização de 20–21/11 foi específica dos quatro serviços nomeados; não presumir sua extensão aos demais.

## Segurança

- Migração remota `20261122000747`, fonte `20261122000648_protect_student_views.sql`: três visões protegidas por perfil ativo e barreira de segurança; acesso anônimo e escrita removidos. Aluno acessa a lista básica da própria turma; instrutor os cartões e a lista; Secretaria/Coordenação os indicadores de saúde. Testes reais por perfil, bloqueio anônimo e testes descartáveis aprovados.
- Migração remota `20261122001734`, fonte `20261122001424_restrict_instructor_student_table.sql`: remove política que permitia ao instrutor ler diretamente CPF/RG dos alunos. No teste de produção, instrutor passou de 31 fichas civis acessíveis diretamente a zero, mantendo 30 cartões e 30 nomes na visão básica; aluno conserva seu próprio cadastro e a Coordenação mantém acesso. A escala operacional passou a usar a visão básica. Aplicativo isolado `dpl_AbygL51FxeCegsNUix2uQcnnKvLR`, READY e promovido; manifesto 1.055 arquivos, nenhum removido, um de aplicação alterado e quatro arquivos de migração/teste acrescentados. TypeScript, ESLint, testes e build remoto aprovados. Sessão visual de instrutor não foi testada.
- Migração remota `20261122020630`, fonte `20261122003602_restrict_instructor_private_contacts.sql`: remove leitura direta dos contatos pessoais pelo instrutor; antes eram acessíveis 31 e-mails pessoais e 12 observações. Após a mudança, instrutor consulta zero linhas diretamente e mantém 30 telefones nos cartões operacionais; aluno mantém seu próprio contato e Coordenação/Secretaria os acessos anteriores. Testes por perfil em produção e em banco descartável aprovados.
- Migração remota `20261122003207`, fonte `20261122003142_restrict_followup_deadline_rpc.sql`: remove execução anônima de rotina de prazos de acompanhamento, preservando autenticados e serviço.
- Migração remota `20261122003350`, fonte `20261122003306_scope_followup_deadline_execution.sql`: aluno só aciona a rotina para os próprios registros; Coordenação ativa e serviço mantêm varredura geral. Testados aluno, inativo, Coordenação, serviço e idempotência em banco descartável. Não executada a rotina em produção para teste.

O analisador mantém 3 avisos genéricos de views SECURITY DEFINER (agora com filtro por perfil e sem acesso anônimo), 28 de funções SECURITY DEFINER acessíveis ao anônimo, 157 ao autenticado, 9 de search_path, 2 de RLS sem política e 1 de proteção contra senhas vazadas desativada. Nem todo aviso é falha: alguns endpoints de avaliação precisam de acesso por token, e várias funções são de gatilho. Ainda exigem revisão específica; não foi afirmado que a auditoria de segurança foi concluída. A documentação do Supabase recomenda examinar [views e RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

Hashes de escalas, participações, pontos, avaliações e execuções CFSD/ABM coincidiram com a linha de base. Sem alteração de escalas ou publicação de novas escalas.

## Fila geral administrativa

A contagem de 243 na Coordenação é distinta das horas: **0 alterações cadastrais, 73 documentos enviados/em análise e 170 itens de materiais marcados comprados sem validação**. Não foi presumida a veracidade dos documentos nem a presença física dos itens. Continuam para conferência no fluxo próprio.
