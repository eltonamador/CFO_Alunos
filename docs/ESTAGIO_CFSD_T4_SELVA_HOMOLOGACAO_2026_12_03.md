# Apoio à selva CFSD T4 — homologação em 03/12/2026

A Coordenação confirmou neste chat que os 12 cadetes da escala cumpriram
integralmente o apoio de 29/11 às 18h a 30/11 às 6h, na ABM, sob supervisão
do Cap Trajano. Autorizou 12h de Liderança por cadete e confirmou que o apoio
de Campos ocorreu dentro de seu compromisso ABM. Horários em Belém.

Fonte: `Escala_apoio_selva_CFSD_T4_29-30_nov_2026.pdf`, SHA-256
`af469fe10e23a96504828a0d9c2e5bfb6a950ca8fe5a022e972089b6b5d78760`.
A escala indica os nomes e horários; o efetivo cumprimento, local, supervisor
e enquadramento curricular foram atestados pela Coordenação.

Foram homologadas 12h para Rivaldo, Ian Lima, Gabriel, Cristine, Gleiton,
Giovanna, Ariadne, Campos, Sales, Serra Dias, Samilo e Artur: **144h**.
Atividade `f08e11d3-575d-4244-a2cd-eb1a76910941`; turno direto
`ce429345-5ff2-44e8-8eb2-cbd61742db19`, com 11 participantes. Campos:
vínculo curricular `26c15582-8771-4b9a-b875-7f5c5c4e7c1c` ao ABM
`617ccc70-827b-4647-b46f-8ea313c7425b`, que permanece de 29/11 às 6h a
30/11 às 6h; somente 18h–6h recebeu 12h curriculares.

Seis cadetes tinham estágio terminado às 7h45 de 29/11 (10h15 de descanso)
e dois tinham ABM terminado às 6h (12h de descanso). A confirmação da
Coordenação refere-se ao serviço histórico efetivamente cumprido; a exceção
foi limitada a esses pares identificados, sem autorizar sobreposição ou
reduzir o descanso das próximas escalas. Nenhuma escala anterior foi alterada.

O lote `scripts/register-homologate-cfsd-t4-selva-2026-11-29.sql` usou as
APIs curriculares, verificou 12 acréscimos individuais de 720 minutos e
preservou todas as linhas anteriores de 26 fontes em uma transação. A consulta
posterior confirmou as 12 participações no livro, sem duplicidade nas 536
participações oficiais do programa. **Não repetir o lote.**

Migração local `20261203122636_internship_cfsd_t4_selva_20261129.sql`,
remota `20261203123245`. Em banco fictício descartável, 202 verificações
passaram; no módulo, 763 testes em 110 arquivos passaram, e o ESLint do ajuste
de apresentação não apontou erros. A função interna do descanso não é
executável por perfis públicos.

O painel da Coordenação passou a exibir também o vínculo de Campos nesta
política, com a legenda “Função conciliada” para não atribuir ao PDF uma função
que ele não especifica. Publicação `dpl_45PopvbSwUndBgkhU9PAsYVPyNxC`,
READY e confirmada no domínio principal; o painel autenticado mostrou as 11
participações diretas e o vínculo de Campos com 12h homologadas cada. A
implantação partiu do código em produção e alterou somente esse componente.
