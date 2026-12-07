import type { RotationCandidate } from "../domain/rotation";
import { formatMinutes } from "../domain/workload";

export function CandidateAvailability({ candidates }: { candidates: RotationCandidate[] }) {
  return (
    <details className="text-xs">
      <summary className="min-h-9 cursor-pointer py-2 font-medium">
        Ver horas e motivos dos bloqueios (
        {candidates.filter((cadet) => cadet.reasons.length).length})
      </summary>
      <p className="mb-2 text-muted-foreground">
        As reservas incluem as outras vagas desta prévia. Um conflito com outro posto pode ser
        resolvido pela opção de troca no seletor de cadetes; os dois destinos serão conferidos.
      </p>
      <ul className="max-h-80 space-y-2 overflow-y-auto">
        {candidates.map((cadet) => (
          <li key={cadet.id} className="rounded border p-2">
            <p className="font-semibold">
              {String(cadet.student_number ?? "").padStart(2, "0")} · {cadet.war_name}
            </p>
            <p>
              Homologadas: {formatMinutes(cadet.approvedMinutes)} · Reservadas:{" "}
              {formatMinutes(cadet.reservedMinutes)} · Comprometidas:{" "}
              {formatMinutes(cadet.committedMinutes)}
            </p>
            <p className={cadet.reasons.length ? "text-destructive" : "text-emerald-700"}>
              {cadet.reasons.length
                ? `Bloqueios: ${cadet.reasons.join("; ")}.`
                : "Disponível para este posto."}
            </p>
            {(cadet.restBeforeMinutes !== null || cadet.restAfterMinutes !== null) && (
              <p>
                Descanso antes:{" "}
                {cadet.restBeforeMinutes === null
                  ? "sem serviço próximo cadastrado"
                  : formatMinutes(cadet.restBeforeMinutes)}
                {" · "}depois:{" "}
                {cadet.restAfterMinutes === null
                  ? "sem serviço próximo cadastrado"
                  : formatMinutes(cadet.restAfterMinutes)}
                .
              </p>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
