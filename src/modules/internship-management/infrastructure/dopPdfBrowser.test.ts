import { beforeEach, describe, expect, it, vi } from "vitest";
import pages from "../../../../tests/fixtures/schedules/dop-0126.tokens.json";

const mocks = vi.hoisted(() => ({ getDocument: vi.fn(), cleanup: vi.fn(), destroy: vi.fn() }));
vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: {},
  getDocument: mocks.getDocument,
}));
import { readDopRosterPdf } from "./dopPdfBrowser";

describe("leitura da DOP no navegador", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getDocument.mockReturnValue({
      promise: Promise.resolve({
        numPages: pages.length,
        getPage: async (number: number) => ({
          getTextContent: async () => ({ items: pages[number - 1] }),
          cleanup: mocks.cleanup,
        }),
        destroy: mocks.destroy,
      }),
    });
  });

  it("recompõe a DOP 0126 sem inserir espaços em datas, nomes, matrículas ou telefones", async () => {
    const bytes = new TextEncoder().encode("%PDF-fixture");
    const file = {
      size: bytes.length,
      slice: (start: number, end: number) => ({
        arrayBuffer: async () => bytes.slice(start, end).buffer,
      }),
      arrayBuffer: async () => bytes.buffer,
    } as File;
    const { parsed } = await readDopRosterPdf(file, vi.fn());
    expect(parsed).toMatchObject({
      reference: "DOP 0126/2026",
      periodStart: "2026-10-21",
      periodEnd: "2026-10-27",
      complete: true,
      warnings: [],
    });
    expect(parsed.entries).toHaveLength(28);
    expect(parsed.entries.map((entry) => entry.responsible_name)).toEqual([
      "MAJ BENTES",
      "TEN CEL JAIRO",
      "MAJ GAMA",
      "TEN CEL FERREIRA",
      "MAJ CHARLLYS",
      "TEN CEL HELDER",
      "MAJ VILHENA",
      "CAP NEGREIROS",
      "CAP ANDSON",
      "CAP A. SOUSA",
      "CAP TEIXEIRA",
      "2º TEN MARCEL",
      "CAP LEANDRO DIAS",
      "2º TEN PAULO ROBERTO",
      "1º TEN GILSON",
      "2º TEN PINHO",
      "2º TEN RILSON",
      "2º TEN DENIS",
      "2º TEN NILSON",
      "2º TEN THIAGO",
      "2º TEN RILSON",
      "2º TEN GIANCARLO",
      "1º TEN ISOCLEUMA",
      "1º TEN RONNIE",
      "2º TEN ANNE",
      "2º TEN DOMINIQUE",
      "2º TEN DAIANE",
      "2º TEN ALBERTO",
    ]);
    expect(
      parsed.entries.every((entry) => entry.phone === "5596000000000" && entry.is_officer),
    ).toBe(true);
    expect(mocks.cleanup).toHaveBeenCalledTimes(pages.length);
    expect(mocks.destroy).toHaveBeenCalledOnce();
  });
});
