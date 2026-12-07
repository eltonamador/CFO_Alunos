// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

const m = vi.hoisted(() => ({
  session: vi.fn(),
  actual: vi.fn(),
  prepared: vi.fn(),
  build: vi.fn(),
  issue: vi.fn(),
  archive: vi.fn(),
  table: vi.fn(),
}));
vi.mock("@/modules/identity/presentation/session", () => ({ getSession: m.session }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: () => ({ from: m.table }) }));
vi.mock("@/lib/reports/internship-operational-scale", () => ({
  loadOperationalInternshipScale: m.actual,
}));
vi.mock("@/modules/internship-management/infrastructure/preparedGbmReport", () => ({
  loadPreparedGbmReport: m.prepared,
}));
vi.mock("@/lib/reports/internship-prepared-gbm-pdf", () => ({ buildPreparedGbmPdf: m.build }));
vi.mock("@/lib/reports/internship-scale-revisions", () => ({
  issueVersionedScale: m.issue,
  archivedPdfResponse: m.archive,
}));
const id = "11111111-1111-4111-8111-111111111111";
const url = "https://example.test/api/estagio/escala?servico=gbm&inicio=2026-12-07&fim=2026-12-13";
const published = {
  programId: id,
  service: "gbm",
  periodStart: "2026-12-07",
  periodEnd: "2026-12-13",
  rows: [],
};
function tables(hasArchive: boolean) {
  const builder = {
    select: () => builder,
    is: () => builder,
    eq: () => builder,
    maybeSingle: async () => ({ data: hasArchive ? { id } : null }),
    limit: async () => ({ data: hasArchive ? [{ id }] : [] }),
  };
  m.table.mockReturnValue(builder);
}
beforeEach(() => {
  vi.resetAllMocks();
  m.session.mockResolvedValue({ active: true, role: "aluno", canManageInternship: true });
  m.actual.mockResolvedValue(published);
  m.prepared.mockResolvedValue([{ cadet: "CADETE" }]);
  m.build.mockResolvedValue(Buffer.from("%PDF-test"));
  m.issue.mockResolvedValue({ archive: {}, referenceCode: "01" });
  m.archive.mockReturnValue(new Response("official"));
  tables(false);
});
it("exibe ou baixa a prévia pedida pelo escalante sem emitir número", async () => {
  const res = await GET(new NextRequest(url + "&previa=1&programa=" + id + "&download=1"));
  expect(res.status).toBe(200);
  expect(res.headers.get("content-disposition")).toContain('attachment; filename="previa-');
  expect(res.headers.get("x-scale-status")).toBe("previa");
  expect(m.actual).not.toHaveBeenCalled();
  expect(m.issue).not.toHaveBeenCalled();
});
it("o link habitual e o filtro de GBM encontram os postos antes da publicação", async () => {
  const res = await GET(new NextRequest(url + "&gbm=" + id));
  expect(res.headers.get("content-type")).toBe("application/pdf");
  expect(m.prepared).toHaveBeenCalledWith(expect.anything(), id, "2026-12-07", "2026-12-13", id);
  expect(m.issue).not.toHaveBeenCalled();
});
it.each(["publicado", "arquivado"])(
  "prioriza o documento oficial %s no link habitual",
  async (mode) => {
    if (mode === "arquivado") tables(true);
    else m.actual.mockResolvedValue({ ...published, rows: [{}] });
    const res = await GET(new NextRequest(url));
    expect(await res.text()).toBe("official");
    expect(m.prepared).not.toHaveBeenCalled();
  },
);
it.each([null, { active: true, role: "aluno", canManageInternship: false }])(
  "protege a consulta nominal",
  async (profile) => {
    m.session.mockResolvedValue(profile);
    expect((await GET(new NextRequest(url + "&previa=1&programa=" + id))).status).toBe(
      profile ? 403 : 401,
    );
    expect(m.prepared).not.toHaveBeenCalled();
  },
);
it("recorte sem serviços e sem prévia continua vazio", async () => {
  m.prepared.mockResolvedValue([]);
  expect((await GET(new NextRequest(url))).status).toBe(404);
  expect(m.issue).not.toHaveBeenCalled();
});
