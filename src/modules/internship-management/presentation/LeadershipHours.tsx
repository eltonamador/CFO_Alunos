import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatMinutes } from "../domain/workload";

export async function LeadershipHours({
  programId,
  studentId,
}: {
  programId: string;
  studentId: string;
}) {
  const { data, error } = await createSupabaseServerClient().rpc("internship_leadership_workload", {
    p_program_id: programId,
  });
  if (error)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        O detalhamento de Liderança está temporariamente indisponível.
      </p>
    );
  const row = data?.find((item) => item.student_id === studentId);
  return (
    <section aria-label="Horas de Liderança" className="space-y-2 rounded-lg border p-4 text-sm">
      <h2 className="font-semibold">Liderança — Apoio ao CFSD T5</h2>
      <p>
        Homologadas: {formatMinutes(Number(row?.approved_minutes ?? 0))} · Realizadas:{" "}
        {formatMinutes(Number(row?.performed_minutes ?? 0))} · Reservadas:{" "}
        {formatMinutes(Number(row?.reserved_minutes ?? 0))}
      </p>
      <p className="text-muted-foreground">
        Subtotal já incluído no total do estágio. O crédito depende do atesto de execução e da
        homologação da Coordenação.
      </p>
    </section>
  );
}
