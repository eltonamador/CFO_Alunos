# Dispensas e reservas da agenda — 19/10/2026

A Coordenação determinou a dispensa dos plantões de 18/10/2026, sem crédito de horas. A conferência autenticada encontrou 14 participações homologadas com zero minutos. Os vínculos originais continuam como `prevista` em turnos `publicado`, preservando pontos, relatos, avaliações e histórico. A duração originalmente escalada dessas participações soma 184 horas.

O gerador já encerrava a reserva quando `approvedMinutes` era zero: zero é uma homologação, diferente de `null`. A prévia geral autenticada confirmou que essas 184 horas não entravam nas reservas. As 40 horas restantes correspondiam a cinco participações de praia de 17/10 ainda pendentes: Samilo, Joao, Dias Junior, J. Borges e Caxias, com 8 horas cada. Não foi publicada nem gravada uma escala durante a conferência.

A agenda, entretanto, usava apenas o estado do vínculo e do turno para somar “Participações ativas” e “Carga prevista ativa”. A correção define a reserva como participação prevista em turno publicado ainda não homologada. Os cartões agora apresentam **Participações com reserva** e **Horas reservadas**; homologações, inclusive de zero hora, encerram a reserva. O filtro “Ativas (com reserva)” usa a mesma regra.

O filtro **Dispensadas** e o rótulo **Dispensada · homologada** identificam a situação da ficha vigente. A consulta das fichas usa a sessão autenticada e RLS, percorre todas as páginas e descarta fichas substituídas por revisão. Uma dispensa pendente ou revogada não é apresentada como homologada. A tabela distingue horas reservadas da duração da escala original e das horas homologadas. As dispensas permanecem acessíveis pelo histórico e por um link no resumo do período.

Verificação: 32 testes de agenda, rodízio, prévia geral e carregamento do contexto semanal aprovados; TypeScript e lint dos arquivos alterados aprovados. Os casos incluem as 14 dispensas/184h, homologação com zero, homologação positiva sem duplicação, pendências, cancelamentos, substituições e revisão da ficha. O código de geração e as regras de descanso não foram alterados. Nenhuma migração ou alteração de dados foi necessária nesta correção.

A entrega foi preparada em uma cópia isolada do commit publicado `918c1eb`, correspondente à implantação `dpl_GvBVv3nzQHZwo3HUF5y77btMK6Sw`. Foram incluídos apenas a página da agenda, o módulo de cálculo e os testes relacionados; as demais alterações locais não integram a entrega.

Publicação concluída: `dpl_9Vmq2N6E57ui1hpLqQmXJotHX1G9`, READY e promovida ao domínio principal em 19/10/2026. A compilação de produção passou. Na sessão autenticada da Coordenação, o recorte de 18/10 apresentou zero participações com reserva, zero horas reservadas, zero horas homologadas e zero pendências. O filtro Dispensadas retornou as 14 fichas; o filtro Ativas retornou zero registros. O histórico Todas preservou também quatro participações anteriormente substituídas. A consulta das pendências de 17–18/10 manteve os cinco registros de 17/10 e suas 40 horas reservadas.

Evidências locais privadas: `output/validacoes/dispensas-18-10-2026-reservas-corrigidas.json`, `output/validacoes/dispensas-18-10-2026-reservas-corrigidas.jpg`, `output/validacoes/reservas-18-10-2026-antes.json` e `output/validacoes/reservas-17-10-2026-pendentes.json`.
