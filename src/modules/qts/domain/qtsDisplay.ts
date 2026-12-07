import type { QtsActivity } from "./qts";

function normalized(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Atividades administrativas continuam disponíveis no PDF original. */
export function isQtsLesson(activity: Pick<QtsActivity, "activity" | "isBreak">) {
  return (
    !activity.isBreak &&
    !/^(APRESENTACAO|INTERVALO|ALMOCO|DESCANSO|DESLOCAMENTO|FORMATURA|HASTEAMENTO|ARRIAMENTO|ADC\b|MANUTENCAO|ORGANIZACAO|VISTO\b)/.test(
      normalized(activity.activity),
    )
  );
}

const disciplineLabels: [RegExp, string][] = [
  [/^ORDEM UNIDA E INSTRUCAO MILITAR/, "OU / Instr. Militar"],
  [/^SALVAMENTO AQUATICO/, "Salv. Aquático"],
  [/^SALVAMENTO VEICULAR/, "Salv. Veicular"],
  [/^SALVAMENTO EM ALTURA/, "Salv. em Altura"],
  [/^SALVAMENTO TERRESTRE/, "Salv. Terrestre"],
  [/^TREINAMENTO FISICO MILITAR/, "TFM"],
  [/^COMBATE A INCENDIOS URBANOS/, "Comb. Incêndios Urbanos"],
  [/^COMBATE A INCENDIOS FLORESTAIS/, "Comb. Incêndios Florestais"],
  [/^ATENDIMENTO PRE\s*-\s*HOSPITALAR/, "APH"],
  [/^DIREITO ADMINISTRATIVO DISCIPLINAR MILITAR/, "Dir. Adm. Disciplinar Militar"],
  [/^DIREITO ADMINISTRATIVO/, "Dir. Administrativo"],
  [/^LEGISLACAO BOMBEIRO MILITAR/, "Legislação BM"],
  [/^HIDRAULICA APLICADA A ATIVIDADE BOMBEIRO MILITAR/, "Hidráulica Aplicada"],
  [/^SISTEMA DE SEGURANCA PUBLICA (?:E )?ADMINISTRACAO MILITAR/, "Seg. Pública / Adm. Militar"],
  [/^SEGURANCA CONTRA INCENDIO E PANICO/, "Seg. Incêndio e Pânico"],
  [/^DEFESA PESSOAL,? CONTENCAO E IMOBILIZACAO/, "Defesa Pessoal / Contenção"],
  [/^ARMAMENTO, MUNICAO E TIRO/, "Armamento / Munição / Tiro"],
  [/^ANATOMIA E FISIOLOGIA/, "Anatomia / Fisiologia"],
  [/^HISTORIA DO BOMBEIRO/, "História BM"],
];

/** Encurta somente a apresentação; o nome completo mantém o vínculo acadêmico. */
export function qtsDisciplineLabel(activity: string) {
  const value = normalized(activity);
  const label = disciplineLabels.find(([pattern]) => pattern.test(value))?.[1];
  if (!label) return activity;
  const phase = value.match(/\b(III|II|I)(?=\s*(?:\(|$))/)?.[1];
  const assessment = activity.match(/\([^)]*(?:prova|avalia[çc][ãa]o)[^)]*\)/i)?.[0];
  return [label, phase, assessment].filter(Boolean).join(" ");
}
