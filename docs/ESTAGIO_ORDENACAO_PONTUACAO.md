# Ordenação da Pontuação do estágio — 19/10/2026

A consulta da Coordenação permite ordenar as médias por número do cadete, média geral parcial, USB, AR ou Praia. O seletor e os botões Menor → maior / Maior → menor funcionam junto com o filtro por cadete. Os cabeçalhos também alternam o sentido, indicam a coluna ativa e expõem `aria-sort`.

A primeira seleção de uma nota mostra as maiores primeiro. A tela inicia por número do cadete, e essa ordem pode ser recuperada pelo seletor ou pelo cabeçalho Cadete. A ordenação usa a média interna homologada exibida, incluindo as exceções históricas válidas; a comparação sem exceções continua visível, sem mudar o critério escolhido. A média geral permanece parcial, sem conversão em nota final.

Ausência de nota fica ao final nos dois sentidos, sem ser convertida em zero. Empates nas médias seguem o número do cadete; nome e ID garantem estabilidade adicional. A lista Resultados internos possui ordenação independente pela nota interna do registro, inclusive a nota das exceções históricas, mantendo filtros, estados e revisões. Empates individuais preservam a ordem original.

A mudança usa cópias dos dados já autorizados e não altera consultas, cálculo, decisões, homologações, permissões ou escalas. Acesso exclusivo da Coordenação preservado.

## Verificação

- 29 testes direcionados aprovados: ordenação, integração dos controles e filtros, cobertura das médias e proteção da página/ações.
- TypeScript e ESLint dos arquivos alterados aprovados.
- Publicação a partir da versão em produção `dpl_47GoR8oxQKxnxAqXZdbUPcMdpyx4`, em cópia isolada. Somente dois componentes e um utilitário de ordenação alteram a aplicação; dois novos arquivos de testes acompanham a entrega.

## Entrega em produção

Implantação `dpl_A9rpbWZmkLxbiMZnJdHnJR3VEYkX`, READY e promovida para `https://cfo-alunos.vercel.app`. Build concluído em 2m19s. Origem isolada: `/private/tmp/cfo-score-sort-release-20261019`.

Conferência autenticada no domínio principal: as quatro médias, em ambos os sentidos, ordenaram os 30 cadetes corretamente; valores de todas as médias idênticos antes e depois. Ausências ao final: USB 1, AR 1 e Praia 13. Cabeçalhos acionados por Enter. As 174 notas individuais também passaram nos dois sentidos, com duas ausências ao final; filtro de pendências preservou os dois registros, e busca por cadete permaneceu funcional. Nenhum erro no console durante a conferência.

Evidências: `output/validacoes/pontuacao-ordenacao-20261019.json` e `output/validacoes/pontuacao-ordenacao-20261019.png`.
