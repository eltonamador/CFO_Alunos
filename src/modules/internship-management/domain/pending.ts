import { isCfsdActivity } from "./cfsd";

export type PendingEvaluation = {
  assignment_id: string;
  version: number;
  status: string;
  expires_at: string | null;
};
/** A dispensa homologada sem crédito encerra a obrigação de avaliação; preserva seu histórico. */
export function isDispensedWithoutCredit(record?: {
  validation_status?: string | null;
  attendance_status?: string | null;
  approved_minutes?: number | null;
} | null) {
  return record?.validation_status === "homologado" &&
    record.attendance_status === "dispensa" && record.approved_minutes === 0;
}

export function internshipPending(
  row: {
    assignment_id: string | null;
    ends_at: string;
    shift_status: string;
    assignment_status: string | null;
    validation_status: string | null;
    attendance_status?: string | null;
    approved_minutes?: number | null;
    activity_code?: string;
  },
  evaluations: PendingEvaluation[],
  now: number,
) {
  if (row.shift_status !== "publicado" || row.assignment_status !== "prevista") return [];
  if (isDispensedWithoutCredit(row)) return [];
  if (isCfsdActivity(row.activity_code)) return Date.parse(row.ends_at) <= now && row.validation_status !== "homologado"
    ? [{ key: "homologar_lideranca", label: "Conferir atesto e homologar Liderança", action: "horas" as const }] : [];
  const latest = evaluations
    .filter((e) => e.assignment_id === row.assignment_id)
    .sort((a, b) => b.version - a.version)[0];
  const ended = Date.parse(row.ends_at) <= now;
  const tasks: { key: string; label: string; action: "avaliacao" | "horas" }[] = [];
  if (latest?.status === "respondida")
    tasks.push({
      key: "revisar",
      label: ended && row.validation_status !== "homologado"
        ? "Conferir avaliação e homologar horas"
        : "Revisar avaliação recebida",
      action: "avaliacao",
    });
  else if (latest?.status === "devolvida")
    tasks.push({ key: "corrigir", label: "Solicitar nova avaliação", action: "avaliacao" });
  else if (
    latest?.status === "aguardando" &&
    latest.expires_at &&
    Date.parse(latest.expires_at) <= now
  )
    tasks.push({ key: "renovar", label: "Renovar link expirado", action: "avaliacao" });
  else if (ended && latest?.status === "aguardando")
    tasks.push({ key: "aguardar", label: "Aguardar resposta do oficial", action: "avaliacao" });
  else if (ended && (!latest || latest.status === "revogada"))
    tasks.push({
      key: "solicitar",
      label: "Solicitar avaliação ou registrar papel",
      action: "avaliacao",
    });
  if (ended && row.validation_status !== "homologado" && latest?.status !== "respondida")
    tasks.push({ key: "homologar", label: "Conferir ficha e homologar horas", action: "horas" });
  return tasks;
}
