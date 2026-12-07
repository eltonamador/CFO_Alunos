import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { buildMonitoringSnapshot } from "@/modules/internship-management/domain/monitoring";
import { buildMonitoringPDF, buildMonitoringWorkbook } from "./internship-monitoring";

const snapshot = buildMonitoringSnapshot({
  asOf: "2026-10-07T12:00:00.000Z", programId: "program-1", programName: "CFO 2026.1",
  startsOn: "2026-09-26", endsOn: "2026-12-13", timezone: "America/Belem",
  cadets: [{ studentId: "a", studentNumber: 1, warName: "TESTE",
    officialMinutes: 720, requiredMinutes: 15000, targetMinutes: 15120 }],
  assignments: [], duties: [],
});

describe("exportação do monitoramento", () => {
  it("usa os mesmos números e parâmetros do retrato na planilha", async () => {
    const bytes = await buildMonitoringWorkbook(snapshot);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes);
    expect(workbook.getWorksheet("Resumo")?.getCell("B7").value).toBe(720);
    expect(workbook.getWorksheet("Resumo")?.getCell("D7").value).toBe(14280);
    expect(workbook.getWorksheet("Cadetes")?.getCell("C2").value).toBe(720);
    expect(workbook.getWorksheet("Cadetes")?.getCell("I2").value).toBe("Amostra insuficiente");
  });

  it("gera um PDF legível para o retrato", async () => {
    const bytes = await buildMonitoringPDF(snapshot);
    expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
    expect(bytes.length).toBeGreaterThan(1000);
  });
});
