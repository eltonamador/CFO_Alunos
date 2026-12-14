/** Contratos versionados de cálculo, separados das avaliações pedagógicas. */
import type { EvaluationContext } from "./evaluation";

export type ScoreApplicability = "historica" | "vigente" | "nao_confirmada";
export type ScoreBlock = {
  criteria: { key: string; answer: unknown; points: number | null; state: string }[];
  applicable: number;
  observed: number;
  missing: number;
  notObserved: number;
  unknown: number;
  extraKeys: string[];
  coverage: number | null;
  sum: number;
  valid: boolean;
  score: number | null;
};
export type ScoreResult = {
  calculationVersion: string;
  formVersion: string | null;
  modality: string;
  common: ScoreBlock;
  technical: ScoreBlock;
  commonScore: number | null;
  technicalScore: number | null;
  shiftScore: number | null;
  recordScore?: number;
  historicalException?: {
    label: string;
    weights: { common: 1; technical: 0 };
    standardRuleReasons: string[];
    officialFormalizationRequired: true;
    basis: string;
  };
  status: "calculada" | "pendente";
  reasons: string[];
  academicEffect: false;
};
export type ScoreSource = {
  id: string;
  assignment_id: string;
  student_id: string;
  version: number;
  context: EvaluationContext;
  submitted_at: string | null;
  source: string;
  evaluator_name: string | null;
  evaluator_unit: string | null;
  created_by: string;
};
export type ScorePreview = {
  previewHash: string;
  ignoredInvites: number;
  rows: { evaluationId: string; source: ScoreSource; sourceHash: string; result: ScoreResult }[];
};
export type HistoricalScorePreview = {
  previewHash: string;
  scopeCount: number;
  completed: number;
  blocked: { conversionId: string; reason: string }[];
  rows: (ScorePreview["rows"][number] & { conversionId: string })[];
};
export function internalRecordScore(result: ScoreResult) {
  return result.recordScore ?? result.shiftScore;
}
export type ScoreReview = {
  id: string;
  sequence: number;
  decision: "conferida" | "pendente" | "desfeita" | "restaurada";
  applicability: ScoreApplicability;
  effective_from: string | null;
  evidence: string;
  reason: string;
  created_at: string;
  created_by: string;
  origin?: "manual" | "automatica";
};
export type ScoreConversion = {
  id: string;
  evaluationId: string;
  assignmentId: string;
  studentId: string;
  revision: number;
  supersedesId: string | null;
  superseded: boolean;
  sourceChanged: boolean;
  batchId: string;
  createdAt: string;
  createdBy: string;
  source: ScoreSource;
  result: ScoreResult;
  reviews: ScoreReview[];
  initialApplicability: ScoreApplicability;
  batchReason: string;
};
export const scoreApplicabilityLabels: Record<ScoreApplicability, string> = {
  historica: "Referência histórica interna",
  vigente: "Regra vigente comprovada",
  nao_confirmada: "Aplicação ainda não confirmada",
};
export function scoreState(row: ScoreConversion) {
  if (row.superseded) return "Substituída por nova revisão";
  const review = row.reviews[0];
  if (review?.decision === "desfeita") return "Conversão desfeita";
  if (row.sourceChanged) return "Pendente: origem alterada";
  if (row.result.status === "pendente" || review?.decision === "pendente") return "Pendente";
  if (review?.decision === "conferida" || review?.decision === "restaurada")
    return review.origin === "automatica"
      ? "Homologada automaticamente (interna)"
      : "Homologada internamente";
  return "Aguardando conferência";
}
export function scoreDisplay(value: number | null) {
  return value === null
    ? "—"
    : value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export type ScoreAutomationPreview = {
  policy: { created_at: string; created_by: string; reason: string } | null;
  previewHash: string;
  eligible: number;
  preservedDecisions: number;
  pending: number;
  queued: number;
};

export const scoreModalityLabels = { usb: "USB", ar: "AR", guarda_vida: "Praia" } as const;
export type ScoreModality = keyof typeof scoreModalityLabels;
export type ScoreAverage = {
  average: number | null;
  unroundedAverage?: number | null;
  sum: number | null;
  count: number;
  excludedCount: number;
  historicalCount: number;
  historicalCommonCount: number;
  members: {
    conversionId: string;
    evaluationId: string;
    assignmentId: string;
    revision: number;
    startsAt: string | null;
    score: number;
    reviewId: string;
    reviewSequence: number;
    applicability: ScoreApplicability;
    historicalCommon: boolean;
    modality?: ScoreModality;
  }[];
};
export type ScoreAverages = {
  version: "media-interna-modalidade-v1" | "media-interna-modalidade-v2";
  includedCount: number;
  excludedCount: number;
  historicalCommonCount: number;
  groupsWithScores: number;
  possibleGroups: number;
  missing: ScoreMissingAverage[];
  students: {
    studentId: string;
    studentNumber: string | null;
    warName: string | null;
    modalities: Record<ScoreModality, ScoreAverage>;
    overall: ScoreAverage;
  }[];
  excluded: {
    conversionId: string;
    studentId: string;
    studentNumber: string | null;
    warName: string | null;
    modality: string | null;
    reason: string;
  }[];
};

// Compara somente os membros já elegíveis da consulta protegida. Uma referência
// histórica regular continua incluída; exclui apenas a exceção de bloco comum.
export function withoutHistoricalCommon(value: ScoreAverage): ScoreAverage {
  const members = value.members.filter((member) => !member.historicalCommon);
  const sum = members.reduce((total, member) => total + member.score, 0);
  return {
    ...value,
    members,
    count: members.length,
    sum: members.length ? sum : null,
    average: members.length ? roundInternalAverage(sum / members.length) : null,
    unroundedAverage: members.length ? sum / members.length : null,
    historicalCount: members.filter((member) => member.applicability === "historica").length,
    historicalCommonCount: 0,
  };
}
export function roundInternalAverage(value: number) {
  return Math.round((value + Number.EPSILON * Math.max(1, value)) * 100) / 100;
}

export function scoreCoverageComparison(data: ScoreAverages) {
  const modalities = Object.keys(scoreModalityLabels) as ScoreModality[];
  const historicalOnly: {
    studentId: string;
    studentNumber: string | null;
    warName: string | null;
    modality: ScoreModality;
    count: number;
  }[] = [];
  let withoutExceptions = 0;
  for (const student of data.students) {
    for (const modality of modalities) {
      const members = student.modalities[modality].members;
      if (members.some((member) => !member.historicalCommon)) {
        withoutExceptions += 1;
      } else if (members.length) {
        historicalOnly.push({
          studentId: student.studentId,
          studentNumber: student.studentNumber,
          warName: student.warName,
          modality,
          count: members.length,
        });
      }
    }
  }
  return { withoutExceptions, historicalOnly };
}
export const missingAverageGuidance = {
  excluded: [
    "Há registros fora da média.",
    "Conferir os motivos abaixo e revisar os registros na pontuação individual.",
  ],
  conversion: [
    "Há avaliação liberada sem nota homologada.",
    "Processar a conversão e conferir eventuais pendências.",
  ],
  release: [
    "Avaliação recebida, aguardando liberação.",
    "Revisar e liberar a ficha válida. A homologação interna compatível é automática.",
  ],
  returned: [
    "Avaliação devolvida para revisão.",
    "Corrigir a pendência da ficha e submetê-la novamente à liberação.",
  ],
  expired: [
    "Convite de avaliação expirado, sem resposta.",
    "Renovar o convite para preenchimento pelo oficial e liberar a ficha válida.",
  ],
  response: [
    "Plantão encerrado; avaliação aguardando o oficial.",
    "Obter o preenchimento pelo oficial e liberar a ficha válida.",
  ],
  evaluation: [
    "Plantão encerrado sem avaliação válida registrada.",
    "Registrar a avaliação do oficial e liberar a ficha válida.",
  ],
  ongoing: [
    "Plantão em andamento, ainda sem nota.",
    "Após o término, obter a avaliação do oficial e liberar a ficha válida.",
  ],
  scheduled: [
    "Plantão programado, ainda sem nota.",
    "Aguardar a realização do serviço, obter a avaliação do oficial e liberar a ficha válida.",
  ],
  inactive: [
    "Há somente registros cancelados ou substituídos nessa modalidade.",
    "Falta uma participação válida com avaliação. Se o serviço ocorreu, conferir e regularizar o registro.",
  ],
  no_service: [
    "Sem participação publicada e ativa nem avaliação nessa modalidade.",
    "Falta uma participação válida com avaliação. Se o serviço ocorreu, conferir seu registro.",
  ],
} as const;
export type ScoreMissingAverage = {
  studentId: string;
  studentNumber: string | null;
  warName: string | null;
  modality: ScoreModality;
  reasonCode: keyof typeof missingAverageGuidance;
  excludedCount: number;
  exclusionReasons: string[];
  assignmentId: string | null;
  startsAt: string | null;
  endsAt: string | null;
};
export type ScoreWorkspaceData = {
  rows: ScoreConversion[];
  averages: ScoreAverages;
  calculatedAt: string;
};

/** Retrato da nota do estágio (Anexo IV) exibido ao aluno após publicação da Coordenação. */
export type ScoreReleasePayload = {
  version: string;
  studentNumber: string | null;
  warName: string | null;
  finalScore: number | null;
  band: { label: string; range: string } | null;
  modalities: {
    code: ScoreModality;
    label: string;
    score: number | null;
    count: number;
    services: {
      evaluationId: string;
      startsAt: string;
      commonScore: number | null;
      technicalScore: number | null;
      score: number;
    }[];
  }[];
  notComputed: {
    evaluationId: string;
    startsAt: string;
    modality: ScoreModality;
    reason: "observacao_minima" | "pendencia";
  }[];
  blockers?: string[];
  calculatedAt: string;
  publishedAt?: string;
  releaseVersion?: number;
};
