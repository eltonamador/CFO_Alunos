import { parseDopRosterText, type ParsedDopRoster } from "../domain/dopRosterParser";

export async function readDopRosterPdf(
  file: File,
  progress: (message: string) => void,
): Promise<{ parsed: ParsedDopRoster; pages: number }> {
  if (file.size > 20 * 1024 * 1024) throw new Error("O PDF excede 20 MiB.");
  if (new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()) !== "%PDF-") {
    throw new Error("Selecione um PDF válido para esta escala DOP.");
  }
  if (!Promise.withResolvers)
    Promise.withResolvers = function <T>() {
      let resolve!: (value: T | PromiseLike<T>) => void;
      let reject!: (reason?: unknown) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/schedule-readers/pdf.worker.min.mjs";
  const document = await pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
  }).promise;
  try {
    if (document.numPages > 15) throw new Error("A escala deve ter até 15 páginas.");
    const pages: string[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      progress(`Lendo página ${number} de ${document.numPages}…`);
      const page = await document.getPage(number);
      const content = await page.getTextContent();
      // PDF.js já fornece os espaços reais. Inserir outro entre itens quebra
      // palavras e números fragmentados (ex.: CHARLLYS, 21/10/2026 e telefones).
      // Mantém a mesma composição usada pelo extrator do servidor (unpdf).
      pages.push(
        content.items
          .map((item) => ("str" in item ? `${item.str}${item.hasEOL ? "\n" : ""}` : ""))
          .join(""),
      );
      page.cleanup();
    }
    return { parsed: parseDopRosterText(pages.join("\n")), pages: document.numPages };
  } finally {
    await document.destroy();
  }
}
