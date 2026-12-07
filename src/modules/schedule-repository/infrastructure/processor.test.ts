import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ admin: vi.fn(), extract: vi.fn(), officers: vi.fn() }));
vi.mock("@/lib/env", () => ({
  env: { SCHEDULE_OCR_PROVIDER: "disabled", SCHEDULE_OCR_LANGUAGE: "por" },
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdminClient: mocks.admin }));
vi.mock("./pdfText", () => ({
  extractSchedulePdfText: mocks.extract,
  ScheduleExtractionError: class extends Error {},
}));
vi.mock("./officerPdf", () => ({ extractOfficerSchedulePdf: mocks.officers }));
import { processScheduleDocumentNow } from "./processor";

describe("processamento de oficiais da Academia", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([0, 1])("mantém somente oficiais mesmo com %i linhas reconhecidas", async (count) => {
    const rpc = vi.fn(async (name: string) => ({
      error: null,
      data:
        name === "schedule_claim_processing_run_for_document"
          ? [
              {
                run_id: "run",
                document_id: "document",
                class_id: "class",
                storage_path: "file.pdf",
                schedule_type_name: "Superior/Oficial de Dia · Academia",
                method: "auto",
                period_start: "2026-10-20",
              },
            ]
          : null,
    }));
    const insert = vi.fn(async () => ({ error: null }));
    const from = vi.fn((table: string) => {
      if (table === "cfo_coordination_members")
        return { select: () => ({ eq: () => ({ not: async () => ({ data: [], error: null }) }) }) };
      if (table === "schedule_officer_assignments") return { insert };
      throw new Error(`Tabela inesperada: ${table}`);
    });
    mocks.admin.mockReturnValue({
      rpc,
      from,
      storage: {
        from: () => ({
          download: async () => ({
            data: { arrayBuffer: async () => new ArrayBuffer(0) },
            error: null,
          }),
        }),
      },
    });
    mocks.extract.mockResolvedValue({
      text: "20/10/2026 CADETE JOSIANE",
      pages: 1,
      extractionMethod: "native_text",
    });
    mocks.officers.mockResolvedValue(
      count ? [{ duty_date: "2026-10-20", display_name: "CAP JOSIANE" }] : [],
    );

    const result = await processScheduleDocumentNow("document");
    expect(result?.status).toBe(count ? "succeeded" : "partial");
    expect(from).not.toHaveBeenCalledWith("students");
    expect(insert).toHaveBeenCalledTimes(count);
    expect(rpc).toHaveBeenLastCalledWith(
      "schedule_complete_processing_run",
      expect.objectContaining({
        p_candidates: [],
        p_metrics: expect.objectContaining({ officerCount: count, candidateCount: 0 }),
      }),
    );
  });
});
