import type { WeeklyChoice, WeeklyContext } from "../domain/weeklyPlanning";

export function ModalityCoverageSummary({
  context,
  plan,
}: {
  context: WeeklyContext;
  plan: WeeklyChoice[];
}) {
  if (!context.coverageNeeds?.length) return null;
  return (
    <section
      className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm"
      aria-label="Prioridade de cobertura por modalidade"
    >
      <p className="font-semibold">Primeira avaliação válida por modalidade</p>
      {(["guarda_vida", "ar"] as const).map((modality) => {
        const needs = context.coverageNeeds!.filter((n) => n.activityCode === modality);
        if (!needs.length) return null;
        const matches = (code: string) =>
          modality === "guarda_vida"
            ? code === "GUARDA-VIDA"
            : code !== "GUARDA-VIDA" && code.includes("-AR-");
        const proposed = needs.filter((n) =>
          plan.some(
            (choice) =>
              !choice.error &&
              choice.studentId === n.studentId &&
              matches(choice.slot.templateCode),
          ),
        );
        const reserved = needs.filter((n) =>
          context.assignments.some(
            (a) =>
              a.active &&
              a.studentId === n.studentId &&
              a.activityCode === modality &&
              Date.parse(a.endsAt) > Date.parse(context.coverageAsOf ?? ""),
          ),
        );
        const uncovered = needs.filter((n) => !proposed.includes(n) && !reserved.includes(n));
        const names = uncovered
          .map((n) => context.cadets.find((c) => c.id === n.studentId))
          .filter((c) => !!c)
          .sort((a, b) => (a.student_number ?? 0) - (b.student_number ?? 0))
          .map((c) => `${String(c.student_number).padStart(2, "0")} · ${c.war_name}`)
          .join("; ");
        return (
          <div key={modality}>
            <p>
              <strong>{modality === "ar" ? "AR" : "Praia"}:</strong> {needs.length} cadete(s) na
              fila · {proposed.length} contemplado(s) nesta prévia · {reserved.length} com serviço
              já reservado.
            </p>
            {uncovered.length > 0 && (
              <p>
                Ainda sem oportunidade prevista: {names}. Confira os postos disponíveis e os
                bloqueios; permanecerão na fila das próximas gerações.
              </p>
            )}
          </div>
        );
      })}
      <p>
        A reserva representa uma oportunidade; a nota depende da avaliação. A fila é atualizada ao
        gerar novamente.
      </p>
    </section>
  );
}
