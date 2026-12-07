# Encerramento de pendências por dispensa — 19/10/2026

A Coordenação solicitou encerrar a pendência de Serra Dias de 18/10, mantendo a dispensa e zero horas. A ficha vigente já estava homologada como `dispensa`, com `approved_minutes = 0`. Uma avaliação recebida mantinha o atalho “Conferência pendente” porque a lista considerava somente o estado da avaliação. O saldo antes da correção era 63 horas cumpridas e 187 horas restantes.

A regra de pendências passa a reconhecer a dispensa homologada sem crédito como encerramento da obrigação de avaliação. Exige simultaneamente `validation_status = homologado`, `attendance_status = dispensa` e `approved_minutes = 0`. Homologações comuns, minutos desconhecidos ou positivos, dispensas pendentes e revisões que substituam uma dispensa continuam seguindo as regras anteriores.

A lista consulta as fichas do programa pela sessão autenticada, sob RLS, com paginação, e identifica a revisão vigente. Os atalhos dos cadetes usam a mesma condição. Relatos posteriores à homologação continuam sujeitos à conferência. Na ficha dispensada, a avaliação aparece no histórico e a tela informa que a pendência está encerrada, sem exigir novo convite ou revisão para liberar a avaliação. A correção por nova versão permanece disponível à Coordenação.

Nenhum dado foi gravado nesta correção: avaliações, respostas, protocolos, pontos, relatos, homologações e horas são preservados. Não há declaração de conferência no WhatsApp nem liberação da avaliação de Serra Dias. A dispensa administrativa já registrada é a fonte do encerramento. As demais dispensas homologadas com zero horas seguem a mesma regra, sem nomes ou datas fixados no código.

Validação local: 37 testes distintos aprovados nos módulos de pendências, progressão, atalhos e reservas da agenda; TypeScript e lint dos arquivos alterados aprovados. Os casos cobrem todos os estados de avaliação, ausência de avaliação, revisões e relato posterior à dispensa.

A entrega foi isolada em `/private/tmp/cfo-dispensa-pendencias-release-20261019`, a partir da fonte exata da implantação `dpl_9Vmq2N6E57ui1hpLqQmXJotHX1G9`. Somente cinco arquivos de aplicação e dois arquivos de testes foram alterados. As outras mudanças locais do repositório não fazem parte desta publicação. Não há migração de banco.

Publicação concluída: `dpl_7bVxtc41cKA49BYRgjaCBDRKE78c`, READY e promovida ao domínio principal `https://cfo-alunos.vercel.app`. A compilação de produção, TypeScript e lint passaram. Na sessão autenticada da Coordenação, a lista exibiu **Todas (0)** e **Nenhuma pendência neste filtro**. A ficha de Serra Dias exibiu **Participação dispensada · pendência encerrada**, **Versão 1 · Recebida · histórico da dispensa** e **Horas confirmadas: 0 h 00 min**, sem formulário de liberação ou novo convite.

O quadro de cadetes preservou 63 horas cumpridas e 187 horas restantes de Serra Dias e deixou de mostrar “Conferência pendente”. O plantão de 18/10 passou a ser identificado como **Dispensada · zero horas homologadas**. As 14 pendências residuais das dispensas de 18/10 foram encerradas pela regra geral; nenhuma homologação foi alterada.

Evidências locais privadas em `output/validacoes/`: `serra-dias-18-10-ficha-antes.txt`, `serra-dias-18-10-saldo-depois.txt`, `pendencias-dispensas-18-10-encerradas.txt`, `serra-dias-18-10-pendencia-encerrada.txt` e `serra-dias-18-10-pendencia-encerrada.jpg`.
