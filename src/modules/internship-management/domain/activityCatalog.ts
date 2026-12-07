export const trainingAxes = [
  { value: "aph", label: "Atendimento Pré-Hospitalar" },
  { value: "salvamento", label: "Salvamento" },
  { value: "integrado", label: "Integrado" },
  { value: "lideranca", label: "Liderança" },
] as const;

export type TrainingAxis = (typeof trainingAxes)[number]["value"];

export type InternshipActivity = {
  id: string;
  program_id: string;
  code: string;
  name: string;
  description: string;
  training_axis: string;
  default_minutes: number;
  requires_operation_plan: boolean;
  active: boolean;
};

export const cfsdActivityDefaults = {
  name: "Apoio ao CFSD",
  description:
    "Acompanhamento dos alunos da turma T5, correspondente ao CFSD 2026.3. " +
    "Na escala da Semana Zero de 26 a 30/10/2026, as 20 participações incluem Dia ao 1º Ano " +
    "e Apoio ao Dia, com 12h de Liderança por participação, conforme decisão da Coordenação. " +
    "O enquadramento depende do vínculo com esse apoio ao CFSD; não altera outros serviços ABM.",
  training_axis: "lideranca" as const,
  default_minutes: 720,
  requires_operation_plan: true,
};

export function canManageActivityCatalog(
  profile: { role: string; active: boolean } | null | undefined,
): boolean {
  return profile?.active === true && profile.role === "coordenacao";
}

export function activityCode(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60)
    .replace(/_+$/g, "");
}
