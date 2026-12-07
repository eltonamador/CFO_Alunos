import type ExcelJS from "exceljs";
import type { InternshipAbmLeadershipRow } from "./internship-report-data";
import { formatReportDateTime } from "./internship-report-data";

/** Aba curricular: nunca acrescenta plantões à agenda operacional ou ao PDF da escala. */
export function appendAbmLeadershipSheet(
  book: ExcelJS.Workbook,
  rows: InternshipAbmLeadershipRow[],
) {
  if (!rows.length) return;
  const sheet = book.addWorksheet("Liderança CFSD - ABM");
  sheet.addRow([
    "Nº",
    "Cadete",
    "Função no documento",
    "Início ABM",
    "Término ABM",
    "Crédito proposto (h)",
    "Homologadas (h), incluídas no total",
    "Supervisor",
    "Atesto",
    "Fonte ABM",
  ]);
  for (const row of rows)
    sheet.addRow([
      row.student_number,
      row.war_name,
      row.source_function,
      formatReportDateTime(row.starts_at),
      formatReportDateTime(row.ends_at),
      row.credit_minutes / 60,
      row.approved_minutes === null ? null : row.approved_minutes / 60,
      row.supervisor_name,
      row.paper_reference,
      row.source_matches
        ? row.duty_assignment_id
        : row.duty_assignment_id + " — fonte alterada, conferir",
    ]);
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).height = 44;
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 10 } };
  sheet.columns.forEach((column) => {
    column.width = 27;
    column.alignment = { wrapText: true, vertical: "top" };
  });
}
