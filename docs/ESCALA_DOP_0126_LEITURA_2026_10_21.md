# Leitura da DOP 0126/2026 — 21/10/2026

## Correção

O PDF `0126_ SUPERIOR DE DIA E OUTRAS ESCALAS.pdf` contém quatro tabelas, nas páginas 2–4, com Superior de Dia e responsáveis dos 1º, 2º e 5º GBMs de 21 a 27/10/2026. SHA-256 do original: `39737e9b2bc1c3d3ee8c96cc9b0825706f7256c0684ed76277137d1c0dc69e8b`.

O navegador inseria um espaço depois de cada item de texto retornado pelo PDF.js. Como o PDF fragmenta palavras e números, isso transformava, por exemplo, CHARLLYS em CH AR LLYS e também quebrava datas, matrículas e telefones. O parser recebia campos inválidos e retornava zero posições.

`dopPdfBrowser.ts` agora preserva os espaços reais fornecidos pelo PDF.js e acrescenta apenas as quebras de linha indicadas por `hasEOL`, seguindo a mesma composição já usada no servidor pelo unpdf. Não há nomes fixados no leitor, mudança de regras de publicação, migração ou reprocessamento de documentos anteriores.

## Verificação

- Teste de regressão do leitor do navegador falhou com zero posições antes da correção e passou com as 28 posições depois.
- Fixture com os fragmentos originais das quatro tabelas; matrículas e telefones anonimizados, mantendo o tamanho e a fragmentação. Textos legais e assinaturas omitidos.
- 59 testes direcionados aprovados e um teste preexistente ignorado. TypeScript, ESLint e build local aprovados no pacote de publicação.
- O original foi renderizado e os 28 nomes, datas, locais, classificações e telefones foram comparados integralmente com transcrição visual. Referência DOP 0126/2026, vigência 21–27/10/2026 e nenhuma posição faltante. O extrator do servidor já retornava os mesmos 28 registros.

## Publicação

Pacote isolado sobre a produção `dpl_C6CHFa8BSTJP9WMJnagMjTBvH5nT`. Apenas um arquivo de aplicação alterado, um teste e uma fixture novos e atualização do README das fixtures. As alterações locais alheias à tarefa permaneceram fora do pacote.

Implantação `dpl_7WQD2Qf1wiybWyztNacrdfvQ6UVR`, READY e promovida, confirmada no domínio principal `https://cfo-alunos.vercel.app`. Build remoto aprovado.

No navegador autenticado, em **Coordenação → Escalas PDF → Publicar nova escala → Superior e Comando do Socorro**, o PDF original foi selecionado e processado pelo botão **Ler arquivo e conferir**. Resultado: **28 de 28 posições**, referência DOP 0126/2026, vigência 21–27/10/2026 e os 28 nomes, datas, locais e classificações correspondentes à transcrição visual. Nenhum erro de console. Os valores dos telefones são mascarados pela ferramenta de leitura do DOM; sua comparação integral foi feita na extração local do original, e a captura confirma os exemplos visíveis na interface.

A prévia ficou aberta, com a conferência desmarcada e **Publicar 28 responsáveis** desabilitado. Nenhuma publicação de escala, upload persistente, reprocessamento ou alteração no banco foi acionada. A Coordenação pode revisar e publicar pelo fluxo normal.

Evidência: `docs/evidencias/escala-dop-0126-previa-2026-10-21.png`.
