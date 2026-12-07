# Clareza das horas de estágio — 21/11/2026

Implantação `dpl_bcmTH1BLuxUGfpczZ6S2Ue7Vbgsb`, READY e promovida no domínio `cfo-alunos.vercel.app`. Base `dpl_BfQ1ETZGiiLMfZzfsCLj1dEjDg6s`. Migração remota `20261121235913` (`internship_credit_display`), correspondente à fonte `20261121234423_internship_credit_display.sql`.

A tela inicial inclui o crédito curricular dos vínculos ABM/CFSD, sem duplicar plantões. Em Meu Estágio, a nova consulta lista as próprias participações e distingue carga prevista, homologada, serviços encerrados sem homologação e não encerrados. Zero homologado é uma decisão; não é pendência. Valores previstos não garantem crédito e a diferença entre totais não é calculada como pendência.

O pacote foi reconstruído a partir de todos os 1.049 arquivos da implantação anterior, verificados por SHA-1. Na Vercel, 1.051 arquivos foram verificados: nenhum removido, quatro modificados (página do aluno, tipo da função e componente/teste de progresso), duas inclusões (migração e teste SQL). Nenhuma outra alteração local foi incluída. Compilação remota, TypeScript, ESLint, três testes de componente e teste PostgreSQL descartável aprovados. O pacote de produção usa o `types.generated.ts` e a estrutura de tipos da versão anterior.

Antes e depois da migração, hashes idênticos em escalas, participações, execuções, pontos, avaliações e execuções CFSD/ABM. O livro tinha 428 participações distintas e 5.091h48 no momento da conferência. Para Ariadne, consultas de produção retornaram 200h previstas e 188h30 homologadas; a nova consulta da tela inicial retornou 188h30. A sessão da Coordenação mostrou 188h30. A verificação visual da página Meu Estágio em sessão de cadete não foi realizada. Não houve publicação de escala ou homologação de horas nesta entrega.

O analisador de segurança acrescentou um aviso para a nova função `SECURITY DEFINER` executável por usuários autenticados. É deliberada, verifica perfil ativo de aluno, limita a consulta ao próprio aluno e não concede execução ao papel anônimo; testes isolados conferiram essa separação. Verificações adicionais de segurança preexistentes exigem investigação independente.

Na conferência somente de leitura, três visões `SECURITY DEFINER` anteriores (`v_health_indicator_secretaria`, `v_student_card_instructor`, `v_student_class_basic`) possuíam permissão SELECT para o papel anônimo. Com `SET LOCAL ROLE anon`, as consultas retornaram respectivamente 31 indicadores, 30 fichas de instrutor e 30 registros básicos. A ficha de instrutor inclui contatos e resumo operacional de restrição validada. A exposição efetiva pela API HTTP não foi testada; a permissão no banco foi confirmada e deve ser tratada com urgência. Nenhuma permissão dessas visões foi alterada nesta entrega.

Inventário das alterações locais em comparação à base anterior: `docs/INVENTARIO_ALTERACOES_E_PRODUCAO_2026_11_21.md`. Trata-se de retrato anterior à publicação desta correção.
