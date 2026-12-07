import ExcelJS from "exceljs";
import { expect, it } from "vitest";
import { buildIndividualExcel, type IndividualReport } from "./internship-individual";
import type { InternshipAbmLeadershipRow } from "./internship-report-data";

it("o relatório individual inclui somente o crédito ABM do próprio cadete, sem repetir plantão", async () => {
  const credit: InternshipAbmLeadershipRow = {
    id: "credit-1",
    duty_assignment_id: "source-1",
    student_id: "cadet-1",
    student_number: 1,
    war_name: "FICTÍCIO A",
    starts_at: "2026-10-26T09:00:00Z",
    ends_at: "2026-10-27T09:00:00Z",
    source_function: "Cadete de Dia ao 1º Ano",
    credit_minutes: 720,
    approved_minutes: 720,
    performed_minutes: 1440,
    validation_status: "homologado",
    supervisor_name: "Cap. Fictício",
    paper_reference: "Atesto fictício",
    source_matches: true,
  };
  const data: IndividualReport = {
    program: {
      id: "program",
      name: "Programa fictício",
      starts_on: "2026-09-26",
      ends_on: "2026-12-13",
      required_minutes: 15000,
      target_minutes: 15120,
    },
    workload: [
      {
        student_id: "cadet-1",
        student_number: 1,
        war_name: "FICTÍCIO A",
        planned_minutes: 720,
        performed_minutes: 1440,
        validated_minutes: 720,
        required_minutes: 15000,
        target_minutes: 15120,
        missing_required_minutes: 14280,
        missing_target_minutes: 14400,
        excess_minutes: 0,
        assigned_shifts: 1,
        awaiting_homologation: 0,
        open_occurrences: 0,
        concluded: false,
      },
    ],
    schedule: [],
    evaluations: [],
    issuedAt: "2026-11-14T12:00:00Z",
    abmLeadership: [
      credit,
      { ...credit, id: "credit-2", student_id: "cadet-2", war_name: "OUTRO CADETE" },
    ],
  };
  const workbook = new ExcelJS.Workbook();
  const bytes = await buildIndividualExcel(data);
  const input = new ArrayBuffer(bytes.length);
  new Uint8Array(input).set(bytes);
  await workbook.xlsx.load(input);
  expect(workbook.getWorksheet("Plantões")?.rowCount).toBe(1);
  const sheet = workbook.getWorksheet("Liderança CFSD - ABM")!;
  expect(sheet.rowCount).toBe(2);
  expect(sheet.getCell("B2").value).toBe("FICTÍCIO A");
  expect(sheet.getCell("G2").value).toBe(12);
});
