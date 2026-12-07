import { z } from "zod";
import { activityCode, trainingAxes } from "../domain/activityCatalog";

const axis = z.enum(
  trainingAxes.map((item) => item.value) as ["aph", "salvamento", "integrado", "lideranca"],
);
const expectedSchema = z
  .object({
    id: z.string().uuid(),
    program_id: z.string().uuid(),
    code: z.string().regex(/^[a-z0-9_]+$/),
    name: z.string(),
    description: z.string(),
    training_axis: z.string(),
    default_minutes: z.number().int().positive(),
    requires_operation_plan: z.boolean(),
    active: z.boolean(),
  })
  .strict();

const schema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]),
  programId: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000),
  trainingAxis: axis,
  hours: z.coerce.number().int().min(0).max(72),
  minutes: z.coerce.number().int().min(0).max(59),
});

export function parseActivityCatalogForm(form: FormData) {
  const parsed = schema.safeParse(
    Object.fromEntries(Object.keys(schema.shape).map((key) => [key, form.get(key) ?? ""])),
  );
  if (!parsed.success) return null;
  const input = parsed.data;
  const minutes = input.hours * 60 + input.minutes;
  if (minutes < 1 || minutes > 4320) return null;
  let expected: z.infer<typeof expectedSchema> | null = null;
  if (input.id) {
    try {
      expected = expectedSchema.parse(JSON.parse(String(form.get("expected"))));
    } catch {
      return null;
    }
    if (expected.id !== input.id || expected.program_id !== input.programId) return null;
  }
  const code = expected?.code ?? activityCode(input.name);
  if (!code) return null;
  return {
    p_id: input.id || null,
    p_program_id: input.programId,
    p_code: code,
    p_name: input.name,
    p_description: input.description,
    p_training_axis: input.trainingAxis,
    p_default_minutes: minutes,
    p_requires_operation_plan: form.get("requiresOperationPlan") === "on",
    p_active: form.get("active") === "on",
    p_expected: expected,
  };
}
