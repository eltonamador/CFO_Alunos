# Escala da Academia 068/2026

`academy-068.tokens.json` preserva texto e coordenadas normalizadas do título e da tabela da página 1 do PDF `ESCALA_068_SUPERIOR_ODA_ABM_20_A_26OUT_2026_REVISADA.pdf`, fornecido pela Coordenação em 21/10/2026. A assinatura e as prescrições não integram esta fixture.

A transcrição esperada dos 19 serviços em `academyImport.test.ts` foi conferida visualmente no PDF, de 20 a 26/10/2026. O leitor anterior retornava zero oficiais porque exigia o título inteiro em um único item de texto. Os testes também fragmentam cada célula em palavras para conferir a recomposição usada após OCR, sem representar uma medição da acurácia do reconhecimento de imagens.

# DOP 0126/2026

`dop-0126.tokens.json` preserva os fragmentos `str`/`hasEOL` das quatro tabelas das páginas 2–4 de `0126_ SUPERIOR DE DIA E OUTRAS ESCALAS.pdf`. Matrículas e telefones foram substituídos por zeros, mantendo o tamanho e a fragmentação; a referência da capa foi incluída como linha própria. Prescrições, assinaturas e demais textos foram omitidos.

`dopPdfBrowser.test.ts` executa o leitor do navegador com esses itens e confere os 28 nomes, a vigência de 21–27/10/2026 e a recomposição dos telefones. O leitor anterior inseria espaços entre todos os itens e retornava zero posições; o leitor corrigido preserva os espaços fornecidos pelo PDF.js, como o extrator do servidor.
