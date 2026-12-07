import type { PreparedGbmRow } from "@/modules/internship-management/infrastructure/preparedGbmReport";
import { formatMinutes } from "@/modules/internship-management/domain/workload";
import { formatReportDate, formatReportDateTime } from "./internship-report-data";
import { __internals } from "./pdf-builders";

export async function buildPreparedGbmPdf(rows: PreparedGbmRow[], start: string, end: string) {
  const extras = rows.filter((r) => r.complementary).length;
  const opts = {
    title: "PRÉVIA DA COORDENAÇÃO · ESCALA DE ESTÁGIO GBM",
    subtitle: `${formatReportDate(start)} a ${formatReportDate(end)} · ${rows.length} plantões · ${rows.length - extras} regulares e ${extras} complementares · Horário de Belém`,
    footerNote: "Prévia para conferência. A publicação da escala é feita no CFO Alunos.",
  };
  const doc = __internals.createDoc();
  __internals.renderTable(
    doc,
    opts,
    ["Cadete", "GBM", "Viatura", "Início", "Término", "Duração", "Plantão"],
    rows.map((r) => [
      r.cadet,
      r.site,
      r.activity,
      formatReportDateTime(r.startsAt),
      formatReportDateTime(r.endsAt),
      formatMinutes(r.minutes),
      r.complementary ? "Complementar" : "Regular",
    ]),
    [0.19, 0.11, 0.09, 0.18, 0.18, 0.09, 0.16],
  );
  return __internals.overlayReportChrome(await __internals.pdfToBuffer(doc), opts);
}
