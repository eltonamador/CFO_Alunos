import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { formatMinutes } from "@/modules/internship-management/domain/workload";
import type { MonitoringRow, MonitoringSnapshot } from "@/modules/internship-management/domain/monitoring";

function minutes(value: number) { return formatMinutes(Math.round(value)); }
function scenario(row: MonitoringRow) {
  if (row.forecastStatus === "concluded") return "Mínimo cumprido";
  if (row.forecastStatus === "insufficient") return "Amostra insuficiente";
  if (row.forecastStatus === "no_pace") return "Sem ritmo recente";
  return `${row.scenarioEarliestDate} a ${row.scenarioLatestDate}`;
}

export async function buildMonitoringWorkbook(snapshot: MonitoringSnapshot) {
  const book = new ExcelJS.Workbook();
  book.creator = "CFO Alunos";
  book.created = new Date(snapshot.asOf);
  const summary = book.addWorksheet("Resumo", { views: [{ state: "frozen", ySplit: 2 }] });
  summary.addRow(["Prazo, carga e descanso — CFO 2026.1"]);
  summary.addRow(["Retrato", snapshot.asOf, "Fuso", snapshot.timezone]);
  summary.addRow(["Programa", snapshot.programName]);
  summary.addRow(["Início", snapshot.startsOn, "Prazo", snapshot.endsOn]);
  summary.addRow(["Mínimo por cadete (min)", snapshot.requiredMinutes, "Meta (min)", snapshot.targetMinutes]);
  summary.addRow(["Cadetes", snapshot.rows.length, "Mínimo cumprido", snapshot.totals.concludedCount]);
  summary.addRow(["Homologadas (min)", snapshot.totals.officialMinutes, "Restantes (min)", snapshot.totals.remainingMinutes]);
  summary.addRow(["Encerradas pendentes (min)", snapshot.totals.pendingMinutes, "Futuras publicadas (min)", snapshot.totals.futureMinutes]);
  summary.addRow(["Necessário por semana (min)", Math.round(snapshot.totals.neededWeeklyMinutes)]);
  summary.addRow(["Último serviço publicado", snapshot.lastPublishedEndsAt ?? "Nenhum"]);
  summary.addRow(["Critério", "Somente minutos homologados reduzem o saldo curricular."]);
  summary.addRow(["Cenário", "Faixa a 75%–125% do ritmo recente; exige 14 dias de observação e 3 plantões homologados."]);
  summary.addRow(["Limite", "Folga calculada apenas com serviços de horário conhecido; QTS/obrigações externas não comprovados."]);
  summary.getColumn(1).width = 32;
  summary.getColumn(2).width = 86;
  summary.getColumn(3).width = 20;
  summary.getColumn(4).width = 26;
  summary.getRow(1).font = { bold: true, size: 15 };

  const sheet = book.addWorksheet("Cadetes", {
    views: [{ state: "frozen", ySplit: 1 }],
    pageSetup: { fitToPage: true, fitToWidth: 1, orientation: "landscape" },
  });
  sheet.columns = [
    { header: "Nº", key: "number", width: 6 },
    { header: "Cadete", key: "name", width: 23 },
    { header: "Homologadas (min)", key: "official", width: 20 },
    { header: "Pendentes (min)", key: "pending", width: 18 },
    { header: "Futuras (min)", key: "future", width: 18 },
    { header: "Faltam 250 h (min)", key: "missing", width: 21 },
    { header: "Faltam meta (min)", key: "target", width: 20 },
    { header: "Necessário/sem. (min)", key: "needed", width: 23 },
    { header: "Cenário de término", key: "scenario", width: 31 },
    { header: "Fins de semana", key: "weekends", width: 17 },
    { header: "Min. em FDS", key: "weekendMinutes", width: 17 },
    { header: "Sequência FDS", key: "streak", width: 17 },
    { header: "Menor descanso (min)", key: "rest", width: 22 },
    { header: "24 h exatas", key: "exact", width: 15 },
    { header: "ABM sem horário (dias)", key: "unknown", width: 23 },
    { header: "Permanência (min)", key: "permanence", width: 21 },
  ];
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D3557" } };
  for (const row of snapshot.rows) sheet.addRow({
    number: row.studentNumber, name: row.warName, official: row.officialMinutes,
    pending: row.pendingMinutes, future: row.futureMinutes, missing: row.missingRequiredMinutes,
    target: row.missingTargetMinutes, needed: Math.round(row.neededWeeklyMinutes),
    scenario: scenario(row), weekends: row.weekendCount, weekendMinutes: row.weekendMinutes,
    streak: row.weekendStreak, rest: row.minimumRestMinutes,
    exact: row.exact24HourRests, unknown: row.unknownDutyDays,
    permanence: row.permanenceMinutes,
  });
  sheet.autoFilter = { from: "A1", to: "P1" };
  return book.xlsx.writeBuffer();
}

export function buildMonitoringPDF(snapshot: MonitoringSnapshot): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 35 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    const widths = [28, 108, 55, 55, 55, 55, 68, 145, 54, 65];
    const headers = ["Nº", "Cadete", "Homolog.", "Pendente", "Futura", "Falta", "Nec./sem.", "Cenário", "FDS", "Desc. min."];
    const drawHeader = () => {
      doc.fontSize(15).font("Helvetica-Bold").text("Prazo, carga e descanso — CFO 2026.1", 35, 32);
      doc.fontSize(8).font("Helvetica").text(
        `Retrato: ${snapshot.asOf} · Fuso: ${snapshot.timezone} · Prazo: ${snapshot.endsOn} · Último serviço: ${snapshot.lastPublishedEndsAt ?? "nenhum"}`,
        35, 57,
      );
      doc.text(`Homologadas: ${minutes(snapshot.totals.officialMinutes)} · Faltam: ${minutes(snapshot.totals.remainingMinutes)} · Pendentes: ${minutes(snapshot.totals.pendingMinutes)} · Futuras: ${minutes(snapshot.totals.futureMinutes)}`, 35, 70);
      let x = 35;
      doc.rect(35, 89, widths.reduce((a, b) => a + b, 0), 20).fill("#1D3557");
      doc.fillColor("white").font("Helvetica-Bold").fontSize(7);
      for (let i = 0; i < headers.length; i++) { doc.text(headers[i]!, x + 2, 95, { width: widths[i]! - 4 }); x += widths[i]!; }
      doc.fillColor("black");
    };
    drawHeader();
    let y = 111;
    for (const [index, row] of snapshot.rows.entries()) {
      if (y > 490) { doc.addPage(); drawHeader(); y = 111; }
      if (index % 2 === 0) doc.rect(35, y, widths.reduce((a, b) => a + b, 0), 20).fill("#F0F4F8");
      const cells = [row.studentNumber ?? "", row.warName, minutes(row.officialMinutes),
        minutes(row.pendingMinutes), minutes(row.futureMinutes), minutes(row.missingRequiredMinutes),
        minutes(row.neededWeeklyMinutes), scenario(row),
        `${row.weekendCount} / ${minutes(row.weekendMinutes)}`,
        row.minimumRestMinutes === null ? "—" : minutes(row.minimumRestMinutes)];
      let x = 35;
      doc.fillColor("#111827").font("Helvetica").fontSize(6.7);
      for (let i = 0; i < cells.length; i++) {
        doc.text(String(cells[i]), x + 2, y + 4, { width: widths[i]! - 4, height: 15, ellipsis: true });
        x += widths[i]!;
      }
      y += 20;
    }
    if (y > 470) { doc.addPage(); y = 40; }
    doc.fontSize(8).text("Somente horas homologadas contam para as 250 h. A faixa de término é um cenário de ritmo recente, sem garantia de escala ou disponibilidade.", 35, y + 10, { width: 760 });
    doc.text("Fins de semana e descanso usam serviços com horários conhecidos. ABM sem horário e QTS exigem conferência separada.", 35, y + 23, { width: 760 });
    doc.end();
  });
}
