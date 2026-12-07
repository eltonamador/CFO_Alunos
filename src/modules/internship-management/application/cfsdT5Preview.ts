import {
  CFSD_T5_CLASS,
  CFSD_T5_WEEK_ZERO_POLICY,
  cfsdLeadershipPreviewMinutes,
  normalizeCfsdName,
} from "../domain/cfsdCredit";
import { minutesBetween } from "../domain/workload";

export const cfsdT5Source = {
  filename: "Escala cadetes apoio a semana Zero T5 CFSD.pdf",
  page: 1,
  policy: CFSD_T5_WEEK_ZERO_POLICY,
  supportedClass: CFSD_T5_CLASS,
  startsOn: "2026-10-26",
  endsOn: "2026-10-30",
} as const;

const day = "Cadete de Dia ao 1º Ano";
const support = "Apoio ao Dia ao 1º Ano";
const cfsd = "Apoio ao CFSD 2026.3";
// Transcrição para prévia somente. Não é semente, importador ou comando de gravação.
const sourceRows: readonly [number, string, string, number][] = [
  [26, "FREDSON", day, 6],
  [26, "J. BORGES", support, 6],
  [26, "GABRIEL", cfsd, 18],
  [26, "FERNANDES", cfsd, 18],
  [27, "ARIADNE", day, 6],
  [27, "SALES", support, 6],
  [27, "PABLO", cfsd, 18],
  [27, "CRISTINE", cfsd, 18],
  [28, "M. NASCIMENTO", day, 6],
  [28, "J. BORGES", support, 6],
  [28, "GLEITON", cfsd, 18],
  [28, "CAMPOS", cfsd, 18],
  [29, "JOAO", day, 6],
  [29, "SAMILO", support, 6],
  [29, "ARIADNE", cfsd, 18],
  [29, "SERRA DIAS", cfsd, 18],
  [30, "DIAS JUNIOR", day, 6],
  [30, "JULIANA", support, 6],
  [30, "P. AMARAL", cfsd, 18],
  [30, "V. MARTINS", cfsd, 18],
];
export const cfsdT5SourceRows = sourceRows.map(([date, name, dutyFunction, hour], index) => ({
  sourceRow: index + 1,
  name,
  dutyFunction,
  startsAt: "2026-10-" + date + "T" + String(hour).padStart(2, "0") + ":00:00-03:00",
  endsAt: "2026-10-" + (date + 1) + "T06:00:00-03:00",
}));

export type CfsdPreviewCadet = { id: string; name: string; number: number | null; status: string };
export type CfsdPreviewDuty = {
  id: string;
  studentId: string;
  date: string;
  status: string;
  rosterStatus: string;
  roleCode: string;
  start: string | null;
  end: string | null;
};
export type CfsdPreviewInternship = {
  id: string;
  studentId: string;
  status: string;
  shiftStatus: string;
  start: string;
  end: string;
  activityCode: string;
  axis: string;
  execution: { id: string; validationStatus: string; approvedMinutes: number | null } | null;
};
export type CfsdPreviewPdf = {
  id: string;
  studentId: string;
  date: string | null;
  function: string | null;
  status: string;
  documentStatus: string;
};
export type CfsdT5PreviewInput = {
  cadets: readonly CfsdPreviewCadet[];
  duties: readonly CfsdPreviewDuty[];
  internships: readonly CfsdPreviewInternship[];
  pdfAssignments: readonly CfsdPreviewPdf[];
  abmLinks?: readonly {
    id: string;
    studentId: string;
    startsAt: string;
    endsAt: string;
    status: string;
    sourceMatches: boolean;
    record: { validationStatus: string; approvedMinutes: number | null } | null;
  }[];
};
export type CfsdPreviewIssue = {
  kind:
    | "existing_duty"
    | "role_difference"
    | "unknown_hours"
    | "overlap"
    | "rest_under_24h"
    | "existing_leadership";
  referenceId: string;
  message: string;
};

const sameInterval = (a: string, b: string, c: string, d: string) =>
  Date.parse(a) === Date.parse(c) && Date.parse(b) === Date.parse(d);
const activeDuty = (row: CfsdPreviewDuty) =>
  row.rosterStatus === "publicada" && ["prevista", "confirmada"].includes(row.status);
const activeInternship = (row: CfsdPreviewInternship) =>
  row.shiftStatus === "publicado" && row.status === "prevista";

export function buildCfsdT5Preview(input: CfsdT5PreviewInput) {
  const commitmentKeys = new Set<string>();
  const rows = cfsdT5SourceRows.map((source) => {
    const matches = input.cadets.filter(
      (cadet) => normalizeCfsdName(cadet.name) === normalizeCfsdName(source.name),
    );
    const cadet = matches[0];
    if (matches.length !== 1 || !cadet || cadet.status !== "matriculado")
      throw new Error("Confira a identificação e matrícula de " + source.name + ".");
    const key = cadet.id + ":" + Date.parse(source.startsAt) + ":" + Date.parse(source.endsAt);
    if (commitmentKeys.has(key))
      throw new Error("Participação repetida na prévia: " + source.name + ".");
    commitmentKeys.add(key);
    const creditMinutes = cfsdLeadershipPreviewMinutes({ ...cfsdT5Source, ...source });
    if (creditMinutes === null) throw new Error("Participação fora da autorização de CFSD T5.");
    const issues: CfsdPreviewIssue[] = [];
    const duties = input.duties.filter((duty) => duty.studentId === cadet.id && activeDuty(duty));
    const internships = input.internships.filter(
      (row) => row.studentId === cadet.id && activeInternship(row),
    );
    const sameDuties = duties.filter(
      (duty) =>
        duty.start &&
        duty.end &&
        sameInterval(source.startsAt, source.endsAt, duty.start, duty.end),
    );
    const expectedRole =
      source.dutyFunction === day
        ? "aluno_dia"
        : source.dutyFunction === support
          ? "apoio_1"
          : null;
    for (const duty of sameDuties) {
      issues.push({
        kind: "existing_duty",
        referenceId: duty.id,
        message:
          "Compromisso ABM já cadastrado; conciliar o mesmo serviço sem duplicá-lo. Não concede crédito de Liderança por si só.",
      });
      if (duty.roleCode !== expectedRole)
        issues.push({
          kind: "role_difference",
          referenceId: duty.id,
          message:
            "Função divergente: PDF " +
            source.dutyFunction +
            "; sistema " +
            duty.roleCode +
            ". Preservar a escala existente.",
        });
    }
    const sameLeadership = internships.filter(
      (row) =>
        row.activityCode === "apoio_ao_cfsd" &&
        row.axis === "lideranca" &&
        sameInterval(source.startsAt, source.endsAt, row.start, row.end),
    );
    const sameAbmLinks = (input.abmLinks ?? []).filter(
      (link) =>
        link.studentId === cadet.id &&
        link.status !== "cancelado" &&
        sameInterval(source.startsAt, source.endsAt, link.startsAt, link.endsAt),
    );
    const existingApprovedMinutes =
      sameLeadership.reduce(
        (sum, row) =>
          sum +
          (row.execution?.validationStatus === "homologado"
            ? (row.execution.approvedMinutes ?? 0)
            : 0),
        0,
      ) +
      sameAbmLinks.reduce(
        (sum, link) =>
          sum +
          (link.record?.validationStatus === "homologado" ? (link.record.approvedMinutes ?? 0) : 0),
        0,
      );
    for (const link of sameAbmLinks)
      issues.push({
        kind: "existing_leadership",
        referenceId: link.id,
        message: link.sourceMatches
          ? "Já há conciliação curricular deste serviço ABM. Confira o vínculo vigente; não cadastre outro crédito."
          : "A fonte ABM mudou. As horas anteriores estão preservadas; confira a conciliação antes de qualquer novo crédito.",
      });
    for (const existing of sameLeadership)
      issues.push({
        kind: "existing_leadership",
        referenceId: existing.id,
        message:
          "Participação de Liderança já cadastrada; conferir reserva ou homologação vigente antes de qualquer lançamento.",
      });

    const checkInterval = (id: string, start: string, end: string, label: string) => {
      const gap =
        Math.max(
          Date.parse(source.startsAt) - Date.parse(end),
          Date.parse(start) - Date.parse(source.endsAt),
        ) / 3600000;
      if (gap < 0)
        issues.push({
          kind: "overlap",
          referenceId: id,
          message: "Sobreposição com " + label + ".",
        });
      else if (gap < 24)
        issues.push({
          kind: "rest_under_24h",
          referenceId: id,
          message:
            "Intervalo de " +
            gap +
            "h com " +
            label +
            "; mínimo operacional de 24h. Exige conferência, sem excluir o crédito proposto.",
        });
    };
    for (const duty of duties) {
      if (sameDuties.some((same) => same.id === duty.id)) continue;
      if (duty.start && duty.end) checkInterval(duty.id, duty.start, duty.end, "serviço ABM");
      else if (duty.date >= "2026-10-24" && duty.date <= "2026-11-01")
        issues.push({
          kind: "unknown_hours",
          referenceId: duty.id,
          message: "Serviço ABM próximo sem horários estruturados; conferir a fonte.",
        });
    }
    for (const internship of internships) {
      if (sameLeadership.some((same) => same.id === internship.id)) continue;
      checkInterval(
        internship.id,
        internship.start,
        internship.end,
        internship.activityCode.toUpperCase(),
      );
    }
    for (const pdf of input.pdfAssignments) {
      if (
        pdf.studentId !== cadet.id ||
        pdf.status !== "published" ||
        pdf.documentStatus !== "published"
      )
        continue;
      if (pdf.date === null || (pdf.date >= "2026-10-24" && pdf.date <= "2026-11-01"))
        issues.push({
          kind: "unknown_hours",
          referenceId: pdf.id,
          message:
            "Participação em PDF sem horários estruturados; conferir documento, função e intervalo. Não vincular automaticamente.",
        });
    }
    return {
      ...source,
      studentId: cadet.id,
      studentNumber: cadet.number,
      registeredName: cadet.name,
      operationalMinutes: minutesBetween(source.startsAt, source.endsAt),
      creditMinutes,
      existingApprovedMinutes,
      proposedDifferenceMinutes: creditMinutes - existingApprovedMinutes,
      existingDutyIds: sameDuties.map((duty) => duty.id),
      issues,
    };
  });
  const cadets = [...new Set(rows.map((row) => row.studentId))]
    .map((studentId) => {
      const participations = rows.filter((row) => row.studentId === studentId);
      const first = participations[0]!;
      return {
        studentId,
        name: first.registeredName,
        number: first.studentNumber,
        participations: participations.length,
        creditMinutes: participations.reduce((sum, row) => sum + row.creditMinutes, 0),
      };
    })
    .sort((a, b) => (a.number ?? 999) - (b.number ?? 999));
  return {
    source: cfsdT5Source,
    rows,
    cadets,
    summary: {
      participations: rows.length,
      cadets: cadets.length,
      creditMinutes: rows.reduce((sum, row) => sum + row.creditMinutes, 0),
      existingApprovedMinutes: rows.reduce((sum, row) => sum + row.existingApprovedMinutes, 0),
      alreadyScheduledParticipations: rows.filter((row) => row.existingDutyIds.length > 0).length,
      roleDifferences: rows.filter((row) =>
        row.issues.some((issue) => issue.kind === "role_difference"),
      ).length,
    },
  };
}
export type CfsdT5Preview = ReturnType<typeof buildCfsdT5Preview>;
