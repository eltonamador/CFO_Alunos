# Exceção pontual na prévia de praia — 18/10/2026

Autorização expressa da Coordenação em 16/10/2026 nesta conversa: “Então autorize uma exceção pontual para Hamilton, com as 28h de descanso, e coloque ele em Fazendinha na prévia de 18/10. Mantenha a regra geral de 48h e não publique ainda.”

- Cadete: 31 · Hamilton. Programa CFO 2026.1.
- Serviço anterior: USB, 1º GBM, 16/10 às 18h até 17/10 às 06h; participação `71f1378b-1ad7-43d9-ac95-b0a7a515cf35`.
- Prévia autorizada: Fazendinha, 18/10/2026, 10h–18h, 8h. Intervalo anterior: exatamente 28h.
- Escopo: somente essa pessoa, programa, local, data, horários e término do serviço anterior. A autorização não permite publicar a escala.

A prévia remove exclusivamente o impedimento da transição anterior de 48h nesse caso. Sobreposição, indisponibilidade, aniversário, demais intervalos e frequência de descansos mínimos continuam impedindo a seleção. Mudanças nos horários ou em outros compromissos exigem nova conferência; nenhum critério é relaxado automaticamente para outra pessoa ou outro posto.

A regra geral em `rotation.ts` e `transitionRest.ts` permanece em 48h. A exceção é aplicada apenas ao planejamento semanal, identificada na tela e na linha selecionada. A publicação dessa linha fica bloqueada na interface e na Server Action, inclusive por chamada direta. Não houve migração ou gravação de escala, participação ou rascunho no banco.

Na prévia devem ser preservados os outros quatro postos: Artur em Perpétuo Socorro, Dias Junior em Curiaú, J. Borges em Cidade Nova e Ariadne em Araxá. Hamilton passa de 72h comprometidas para 80h projetadas (60h homologadas + 12h reservadas + 8h nesta prévia). As 8h da proposta não constituem reserva publicada nem hora homologada.

Verificações: limite exato de 28h, escopo por identificadores e horários, bloqueios concorrentes, transição futura, ausência de mutação do contexto, manutenção dos testes gerais de 48h e bloqueio de publicação na interface e no servidor.

## Entrega e conferência

Implantação `dpl_8Con2bGDgUDtiTr3dVgxvefHwLV8`, READY e PROMOTED no aplicativo. Base: `dpl_2aWWV556dJU4banv6ndeuKHE7aF6`. Foram incluídos somente os dez arquivos relacionados a esta exceção, sem as outras alterações locais. 96 testes aprovados na cópia enviada, TypeScript sem erros e ESLint dos arquivos alterados sem erros; compilação remota concluída com dois avisos preexistentes de lint. A página de entrada respondeu HTTP 200 antes da promoção.

A prévia autenticada de 18/10 confirmou os cinco postos, os quatro nomes preservados, Hamilton em Fazendinha com 28h de descanso e carga projetada de 80h, aviso da autorização e publicação bloqueada. A autorização continua restrita a esse caso; Gleiton, Sabrina, Geovan e os demais candidatos continuam sujeitos aos bloqueios gerais. Captura em `output/validacoes/hamilton-previa-18-10.jpg`. A seleção fica na prévia aberta do navegador; nenhuma escala foi publicada.

Contagens e hashes das tabelas antes e depois da conferência permaneceram iguais: 258 plantões (`71b15bf9865aedaf51247919d464d759`) e 297 participações (`f46a2b8e817d61c379804c3a96823720`).

## Autorização posterior para publicação

A Coordenação ampliou expressamente a autorização nesta conversa: “Agora pode publicar a escala de praia de 18/10 com os cinco cadetes, registrando a exceção pontual de 28h para Hamilton em Fazendinha e mantendo a regra geral de 48h.” Esta autorização substitui a limitação anterior à prévia apenas para esta escala.

A publicação passa por nova leitura do contexto, valida os cinco postos e seus cadetes e exige a confirmação exata das 28h e dos horários já autorizados. É executada pela Server Action autenticada da Coordenação usando a função de publicação atômica e idempotente já existente. A justificativa, o usuário autorizador, a participação anterior, os horários, 1.680 minutos de descanso e a regra geral de 2.880 minutos são incluídos na linha de Hamilton em `internship_weekly_publications.payload`, gravada na mesma transação dos cinco plantões. Nenhum campo do aluno ou regra geral de descanso é alterado; não há migração de banco.

## Publicação efetivada

Em 16/10/2026, às 20h26 (Belém), a Server Action autenticada confirmou cinco plantões publicados para 18/10, 10h–18h. Request idempotente: `e6161088-9311-4df8-8a5e-c20882870a26`. Hamilton em Fazendinha; Artur em Perpétuo Socorro; Dias Junior em Curiaú; J. Borges em Cidade Nova; Ariadne em Araxá. Foram criados exatamente cinco plantões e cinco participações previstas, cada um com 480 minutos, totalizando 40h previstas. Não foi feita homologação de horas.

A exceção foi conferida no payload persistido: 1.680 minutos de descanso, regra geral de 2.880 minutos, referência ao USB anterior e autorizador igual ao usuário criador da publicação. As 258 linhas anteriores de plantões e 297 participações permaneceram intactas, com os mesmos hashes registrados acima. A agenda autenticada, filtrada por 18/10 e guarda-vida, exibiu cinco registros com situação Publicada. Evidências: `output/validacoes/praia-publicada-18-10.json` e `output/validacoes/praia-publicada-18-10.jpg`.

A atualização de publicação é a implantação `dpl_9K4giepjGRrv96JuJMSfpFJHdPJB`, READY e PROMOTED. Incluiu somente seis arquivos relacionados à autorização posterior, partindo da implantação anterior; 52 testes passaram na cópia enviada, TypeScript e ESLint sem erros novos, compilação remota e tela de entrada HTTP 200 conferidas. A regra geral de 48h em `rotation.ts` e `transitionRest.ts` permanece inalterada. Nenhuma migração foi aplicada.
