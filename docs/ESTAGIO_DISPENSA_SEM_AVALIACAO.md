# Dispensa de participação sem avaliação — 18/10/2026

A Coordenação pode dispensar uma participação diretamente na tela da ficha do estágio, sem preencher nem liberar uma avaliação. A ação encerra somente a participação selecionada; se não restar aluno previsto, o plantão também fica cancelado. A participação não gera registro de execução nem crédito de horas. Convites ainda sem resposta são revogados e preservados no histórico.

A ação exige conta ativa da Coordenação. O banco recusa a dispensa se houver execução, ponto, relato, avaliação respondida/liberada/devolvida, passagem de serviço ou solicitação pendente. O motivo administrativo padronizado é guardado na participação e os gatilhos existentes mantêm a auditoria.

Implementação local: migration `20261018172100_internship_coordination_dispense_assignment.sql`. Teste isolado em PostgreSQL PGlite: 57 verificações aprovadas; 13 testes direcionados de aplicação e TypeScript também aprovados. A migration e o código ainda precisam ser aplicados/publicados antes do uso em produção.
