# Leitura da escala Superior/Oficial de Dia da Academia — 21/10/2026

## Problema e correção

A escala 068/2026, de 20 a 26/10/2026, tinha o título visual separado em vários itens de texto no PDF. O parser exigia “ESCALA DE SERVIÇO Nº” e “OFICIAL DE DIA” no mesmo item; retornava zero oficiais, e a importação no navegador recorria ao leitor de cadetes. O processamento automático também procurava cadetes em documentos de oficiais. A interface podia exibir “Nenhum aluno da turma foi identificado”.

O título passa a ser reconhecido pela linha visual. Fragmentos próximos de uma mesma célula são recompostos sem juntar colunas. O navegador usa a mesma interpretação geométrica para texto nativo e palavras provenientes de OCR. O tipo `oficial_dia` mantém a categoria Oficial, inclusive ao adicionar linhas manualmente ou quando nenhum serviço é reconhecido. O servidor separa esse tipo antes da busca de cadetes; as mensagens de revisão identificam serviços de oficiais.

A publicação permanece após conferência explícita. A mudança não importa automaticamente o arquivo fornecido, não reprocessa documentos anteriores e não altera escalas existentes. Não há migração de banco.

## Conferência

- PDF fornecido: `ESCALA_068_SUPERIOR_ODA_ABM_20_A_26OUT_2026_REVISADA.pdf`, SHA-256 `7797ad2550c286f9f53076795b653980107b9018334468256f34ab2d48e49b33`.
- Antes: zero serviços reconhecidos pelo parser de oficiais. Depois: 19 serviços, em sete dias; dois de Superior e 17 de Oficial de Dia. Nomes, datas, funções e turnos comparados com a página 1 renderizada.
- Fixture de regressão em `tests/fixtures/schedules/academy-068.tokens.json`. A assinatura e as prescrições foram omitidas da fixture. O PDF original não foi incluído no pacote.
- 65 testes direcionados aprovados e um teste preexistente ignorado. TypeScript, ESLint e build local aprovados no pacote isolado de publicação.
- Cobertura inclui título fragmentado, fragmentação por palavras, homônimo de cadete, vinculação de perfil, turnos de dias úteis/fim de semana, orientação de revisão e ausência de consultas de cadetes no processamento de oficiais.
- A fragmentação sintética verifica recomposição das palavras, não a acurácia de OCR sobre qualquer foto. Documentos ilegíveis ou outros layouts ainda exigem conferência.

## Publicação

Pacote reconstruído a partir de `dpl_xk1htgGzFgVy5FDruBUEkH8y1uYB`, com os 974 arquivos originais conferidos por SHA-1. Apenas sete arquivos de aplicação, um teste existente e quatro arquivos de testes/fixture adicionais diferem. Alterações locais alheias à correção foram preservadas fora do pacote.

Publicação concluída em `dpl_C6CHFa8BSTJP9WMJnagMjTBvH5nT`, READY e promovida ao domínio principal `https://cfo-alunos.vercel.app`.

No navegador autenticado, em **Coordenação → Escalas PDF → Publicar nova escala**, foi selecionado **Superior/Oficial de Dia · Academia** e o PDF fornecido. A leitura pelo botão **Ler arquivo e conferir** produziu 19 linhas, todas da categoria Oficial. Os 19 nomes, datas, funções, turnos e horários do formulário foram comparados integralmente com a transcrição conferida do original. A vigência foi preenchida de 20 a 26/10/2026. Nenhum erro de console foi registrado. A publicação permaneceu desabilitada, com a confirmação de conferência desmarcada; nenhuma gravação de escala, reprocessamento de documento existente ou notificação foi acionada. A prévia foi deixada aberta para a Coordenação.

Evidência visual: `docs/evidencias/escala-academia-068-previa-2026-10-21.png`.
