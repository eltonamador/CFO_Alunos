// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseActivityCatalogForm } from "./activityCatalog";
import { cfsdActivityDefaults, type InternshipActivity } from "../domain/activityCatalog";

const programId = "11111111-1111-4111-8111-111111111111";
const activity: InternshipActivity = {
  ...cfsdActivityDefaults,
  id: "22222222-2222-4222-8222-222222222222",
  program_id: programId,
  code: "apoio_ao_cfsd",
  active: true,
};
function activityForm(changes: Record<string, string> = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    id: "",
    programId,
    name: "Apoio ao CFSD",
    description: cfsdActivityDefaults.description,
    trainingAxis: "lideranca",
    hours: "12",
    minutes: "0",
    active: "on",
    requiresOperationPlan: "on",
    ...changes,
  }))
    form.set(key, value);
  return form;
}

describe("cadastro de modalidades", () => {
  it("registra o alcance CFSD na vertente Liderança sem gerar horas ou participantes", () => {
    expect(parseActivityCatalogForm(activityForm())).toEqual({
      p_id: null,
      p_program_id: programId,
      p_name: activity.name,
      p_code: activity.code,
      p_description: activity.description,
      p_training_axis: "lideranca",
      p_default_minutes: 720,
      p_requires_operation_plan: true,
      p_active: true,
      p_expected: null,
    });
  });
  it.each([
    ["24", "0", 1440],
    ["0", "1", 1],
    ["72", "0", 4320],
  ])("aceita uma duração sugerida de %sh %smin", (hours, minutes, expected) => {
    expect(parseActivityCatalogForm(activityForm({ hours, minutes }))?.p_default_minutes).toBe(
      expected,
    );
  });
  it.each([
    { hours: "0", minutes: "0" },
    { hours: "72", minutes: "1" },
    { hours: "12.5" },
    { minutes: "60" },
    { trainingAxis: "nao_cadastrada" },
    { name: "" },
    { name: "🔥🔥" },
    { programId: "invalido" },
  ] as Record<string, string>[])("recusa dados fora do contrato: %j", (changes) => {
    expect(parseActivityCatalogForm(activityForm(changes))).toBeNull();
  });
  it("preserva a identificação na edição e envia o estado para conferir concorrência", () => {
    const parsed = parseActivityCatalogForm(
      activityForm({
        id: activity.id,
        expected: JSON.stringify(activity),
        name: "Apoio supervisionado ao CFSD",
        active: "",
      }),
    );
    expect(parsed?.p_code).toBe(activity.code);
    expect(parsed?.p_expected).toEqual(activity);
    expect(parsed?.p_active).toBe(false);
  });
  it("recusa editar uma modalidade com o estado de outro programa ou participante", () => {
    expect(parseActivityCatalogForm(activityForm({ id: activity.id, expected: "{}" }))).toBeNull();
    expect(
      parseActivityCatalogForm(
        activityForm({
          id: activity.id,
          expected: JSON.stringify({ ...activity, program_id: activity.id }),
        }),
      ),
    ).toBeNull();
  });
  it("normaliza os nomes de futuras atividades sem exigir modalidades fixadas no código", () => {
    expect(
      parseActivityCatalogForm(activityForm({ name: "Liderança — Operação Escola" }))?.p_code,
    ).toBe("lideranca_operacao_escola");
  });
});
