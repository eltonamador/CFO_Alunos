import { describe, expect, it } from "vitest";
import { isQtsLesson, qtsDisciplineLabel } from "./qtsDisplay";

describe("agenda simplificada do QTS", () => {
  it.each([
    "APRESENTAÇÃO",
    "INTERVALO",
    "ALMOÇO",
    "DESLOCAMENTO / INSTRUÇÃO",
    "ARRIAMENTO DO PAVILHÃO NACIONAL",
    "ADC – MANUTENÇÃO / ORGANIZAÇÃO",
    "DESCANSO",
    "FORMATURA",
    "HASTEAMENTO DO PAVILHÃO",
  ])("oculta %s mesmo em QTS antigos", (activity) => {
    expect(isQtsLesson({ activity, isBreak: false })).toBe(false);
  });

  it("mantém aulas, provas e disciplinas ainda sem abreviação", () => {
    for (const activity of [
      "SALVAMENTO AQUÁTICO I",
      "ORDEM UNIDA E INSTRUÇÃO MILITAR I (PROVA PRÁTICA)",
      "NOVA DISCIPLINA",
    ])
      expect(isQtsLesson({ activity, isBreak: false })).toBe(true);
    expect(isQtsLesson({ activity: "TFM I", isBreak: true })).toBe(false);
    expect(qtsDisciplineLabel("NOVA DISCIPLINA")).toBe("NOVA DISCIPLINA");
  });

  it.each([
    ["SALVAMENTO AQUÁTICO I", "Salv. Aquático I"],
    ["SALVAMENTO VEICULAR II", "Salv. Veicular II"],
    ["ORDEM UNIDA E INSTRUÇÃO MILITAR I (PROVA TEÓRICA)", "OU / Instr. Militar I (PROVA TEÓRICA)"],
    ["ORDEM UNIDA E INSTRUÇÃO MILITAR I (PROVA PRÁTICA)", "OU / Instr. Militar I (PROVA PRÁTICA)"],
    ["DIREITO ADMINISTRATIVO", "Dir. Administrativo"],
    ["DIREITO ADMINISTRATIVO DISCIPLINAR MILITAR I", "Dir. Adm. Disciplinar Militar I"],
    ["ATENDIMENTO PRÉ-HOSPITALAR III", "APH III"],
    ["TFM I", "TFM I"],
  ])("abrevia %s preservando fase e avaliação", (source, expected) => {
    expect(qtsDisciplineLabel(source)).toBe(expected);
  });
});
