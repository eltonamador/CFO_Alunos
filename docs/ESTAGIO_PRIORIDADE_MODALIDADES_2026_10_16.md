# Prioridade de cobertura por modalidade — 16/10/2026

Orientação expressa da Coordenação: priorizar nas próximas propostas os 13 cadetes sem avaliação válida de praia e Fernandes em AR, preservando descanso, disponibilidade, equilíbrio de horas e escalas publicadas.

## Regra aplicada

- A fila é consultada a cada geração, por programa e cadetes matriculados, usando a elegibilidade das médias internas já homologadas. Não há nomes fixados no algoritmo. O recorte atual retorna 13 lacunas em praia e uma em AR (Fernandes). USB e Dia ao 1º Ano mantêm suas regras.
- Entre elegíveis, a falta de avaliação válida em praia/AR passa à frente da comparação de horas. Dentro dessa fila e nas demais vagas, permanece a menor carga curricular comprometida (homologadas + reservas), recalculada após cada escolha. Esta é a alteração expressamente solicitada sobre a diretriz anterior de prioridade absoluta das horas.
- Um serviço ativo em andamento/futuro, ou outra vaga da própria prévia, reserva uma oportunidade e suspende a preferência adicional naquela modalidade. Uma avaliação válida homologada remove a lacuna. Cancelamentos e serviços passados sem avaliação válida não encerram a lacuna. A reserva não cria nota e não garante que a avaliação futura será válida.
- Na geração conjunta, primeiro são reservadas as oportunidades prioritárias elegíveis; os demais postos são preenchidos depois. Isso protege a folga necessária para a praia contra escolhas anteriores de USB. O resultado permanece apresentado em ordem cronológica.
- Todos os bloqueios continuam obrigatórios: sobreposição, descanso de 24h, limite de descansos exatos, indisponibilidades, impedimentos, aniversário e QTS. Escolhas manuais continuam possíveis e validadas; não são substituídas silenciosamente. A busca alternativa continua limitada e não promete solução ótima.
- A tela informa quantos cadetes foram contemplados na prévia, quantos já têm reserva e quem segue sem oportunidade. Quando não há postos ou elegibilidade suficientes, a pessoa permanece na fila. Gerar novamente após mudanças em serviços ou avaliações.

## Segurança e preservação

Migração `20261016141303_internship_planning_modality_coverage.sql`: consulta pública invoker com implementação privada protegida por identidade autenticada e administração ativa do estágio. Retorna somente ID de cadete e modalidade prioritária. O classificador interno existente confere homologação, revisão, origem alterada, duplicidade e exceções históricas. Nenhuma nota, média, conceito ou detalhe de revisão é devolvido ao escalante.

Coordenação e administrador delegado do estágio podem usar as prioridades operacionais; aluno comum, instrutor, secretaria e anônimo não podem consultar essa lista. O administrador delegado continua sem acesso aos registros numéricos, reservados à Coordenação. O teste dessa negativa executou a função sem devolver seu conteúdo e confirmou erro de permissão.

Não há escrita de escalas, participações, conceitos, homologações, horas ou notas na consulta/geração. Nenhum registro histórico foi alterado e nenhuma nota final foi calculada. A publicação de uma escala continua sendo ação deliberada de Ian ou da Coordenação.

## Validação

- 106 testes relacionados aprovados: regras do gerador, carga/resto, reservas, escolhas manuais, trocas, ações de acesso, integração da consulta e resumo da cobertura. TypeScript e ESLint sem erros.
- Consulta real retornou exatamente Fernandes em AR e os 13 cadetes de praia identificados. Testes de permissão confirmaram acesso operacional autorizado, recusa dos demais perfis e preservação do bloqueio das notas ao administrador delegado.
- Simulação somente em memória com dados de produção de 16/10: semana de 19–25/10, 58 postos preenchidos, nenhum conflito. Dez postos de praia para dez cadetes da fila; Fernandes em AR em 19/10. Diferença curricular de 45h antes para 22h projetadas (gerador anterior: 19h, mas apenas cinco das lacunas de praia contempladas).
- Restaram V. Martins, M. Nascimento e Juliana. Ao simular a semana seguinte considerando as primeiras propostas como reservas, os três foram os primeiros escolhidos para praia, completando oportunidades para os 13. Essa segunda simulação também não apresentou conflitos. São propostas de validação; nenhuma foi gravada/publicada.
- O diagnóstico de segurança não apontou achados na nova função; manteve avisos preexistentes em outros objetos, fora deste escopo.

## Implantação

Entrega preparada sobre cópia verificada dos 916 arquivos da implantação `dpl_amL2jc7Vda6MK4gYe61Mek7DRbqB`, incorporando somente os arquivos desta alteração. As demais mudanças locais do repositório não fazem parte desta entrega.

Publicada em `dpl_GPtf6zZeWMqr57ZBHZMgVNin2Vrg`, READY e PROMOTED, no domínio principal. Foram enviados 923 arquivos: nove modificados e sete novos sobre a base verificada. Build de produção concluído, com dois avisos de lint já existentes em arquivos fora desta mudança.

Conferência autenticada no navegador em `/coordenacao/estagio?escala=geral`: prévia de 19–25/10 com 58/58 postos sem bloqueio, dez oportunidades para os 13 de praia e uma de AR para Fernandes. Resumo e nomes dos três restantes visíveis. Nenhum botão de publicação foi acionado. O acesso anônimo ao aplicativo redireciona para login e não devolve dados da cobertura.

Hashes integrais antes/depois permaneceram idênticos: 258 plantões (`71b15bf9865aedaf51247919d464d759`), 295 participações (`4b7362a07572e3ef965c53ea6102cf99`), 174 conversões (`1547a92cda223ede97f816339b847d8d`) e 148 conferências (`45032c6c3c95fbf64729df0bc054df5a`).
