import { describe, expect, it } from "vitest";
import {
  evaluationBodySchema,
  evaluationDetailsSchema,
  parseEvaluationForm,
} from "./evaluationValidation";
import { evaluationCriteria, evaluationTechnicalCriteria } from "./evaluation";
import { roundInternalAverage } from "./scoring";

function body(code: "usb" | "ar" | "guarda_vida" = "usb") {
  return {
    evaluatorName: "Capitão Exemplo",
    evaluatorUnit: "1º GBM",
    serviceCode: code,
    ratings: Object.fromEntries(evaluationCriteria.map((c) => [c.key, "esperado"])),
    details: {
      formVersion: 3,
      observedFact: "Fato concreto observado",
      evaluatorFunction: "comandante",
      evaluatorFunctionOther: "",
      vehiclePrefix: "",
      occurrenceCount: 0,
      activities: [],
      technicalRatings: Object.fromEntries(
        evaluationTechnicalCriteria[code].map((c) => [c.key, "esperado"]),
      ),
      positiveNote: "",
      feedbackGiven: "sim",
      coordinationNotified: false,
    },
    guidance: "Orientação ao cadete",
    incident: false,
    incidentNote: "",
    confirmed: true,
  };
}
describe("ficha v3 e compatibilidade histórica", () => {
  it.each(["usb", "ar", "guarda_vida"] as const)(
    "aceita I comum e técnico em %s, com fundamentação",
    (code) => {
      const x = body(code);
      x.ratings.seguranca = "insuficiente";
      x.details.technicalRatings[evaluationTechnicalCriteria[code][0].key] = "insuficiente";
      expect(evaluationBodySchema.safeParse(x).success).toBe(true);
    },
  );
  it.each(["reforco", "insuficiente"])(
    "exige fato e orientação separados para %s em qualquer bloco",
    (concept) => {
      for (const technical of [false, true]) {
        const x = body();
        if (technical) x.details.technicalRatings.usb_cuidado = concept;
        else x.ratings.equipe = concept;
        expect(evaluationBodySchema.safeParse({ ...x, guidance: " " }).success).toBe(false);
        expect(
          evaluationBodySchema.safeParse({ ...x, details: { ...x.details, observedFact: " " } })
            .success,
        ).toBe(false);
        expect(evaluationBodySchema.safeParse(x).success).toBe(true);
      }
    },
  );
  it("preserva leitura e transcrição da v2 sem inventar fato ou permitir I retroativo", () => {
    const x = body();
    const { observedFact: _fact, ...legacy } = x.details;
    const old = { ...x, details: { ...legacy, formVersion: 2 } };
    expect(evaluationBodySchema.safeParse(old).success).toBe(true);
    expect(evaluationDetailsSchema.safeParse(old.details).success).toBe(true);
    expect(
      evaluationBodySchema.safeParse({ ...old, ratings: { ...x.ratings, tecnica: "insuficiente" } })
        .success,
    ).toBe(false);
    expect(
      evaluationDetailsSchema.safeParse({
        ...old.details,
        technicalRatings: { usb_abordagem: "insuficiente", usb_cuidado: "esperado" },
      }).success,
    ).toBe(false);
  });
  it("N é resposta explícita; vazio, critério extra e modalidade trocada são rejeitados", () => {
    const x = body();
    expect(
      evaluationBodySchema.safeParse({
        ...x,
        ratings: { ...x.ratings, seguranca: "nao_observado" },
      }).success,
    ).toBe(true);
    for (const value of ["", null, "I"])
      expect(
        evaluationBodySchema.safeParse({ ...x, ratings: { ...x.ratings, seguranca: value } })
          .success,
      ).toBe(false);
    expect(
      evaluationBodySchema.safeParse({ ...x, ratings: { ...x.ratings, extra: "esperado" } })
        .success,
    ).toBe(false);
    expect(evaluationBodySchema.safeParse({ ...x, serviceCode: "ar" }).success).toBe(false);
  });
  it("mantém versão e texto ao ler o formulário", () => {
    const x = body();
    const f = new FormData();
    for (const [k, v] of Object.entries(x.ratings)) f.set(k, v);
    for (const [k, v] of Object.entries(x.details.technicalRatings)) f.set(k, v);
    for (const k of ["evaluatorName", "evaluatorUnit", "serviceCode", "guidance"] as const)
      f.set(k, x[k]);
    for (const k of ["observedFact", "evaluatorFunction", "feedbackGiven"] as const)
      f.set(k, x.details[k]);
    f.set("confirmed", "on");
    f.set("formVersion", "3");
    const result = parseEvaluationForm(f);
    expect(result.success).toBe(true);
    if (result.success)
      expect(result.data.details).toMatchObject({
        formVersion: 3,
        observedFact: x.details.observedFact,
      });
  });
  it("arredonda médias sem exceções inclusive no limite de meio centésimo", () => {
    expect(roundInternalAverage(8.665)).toBe(8.67);
    expect(roundInternalAverage(9.145)).toBe(9.15);
    expect(roundInternalAverage(8.333333)).toBe(8.33);
    expect(roundInternalAverage(0)).toBe(0);
  });
});
