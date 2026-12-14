import type { NotificationContent } from "@/modules/notifications/domain/types";

/** O agendador roda a cada 5 minutos; antecedência máxima de 7 dias. */
export const SHIFT_REMINDER_MIN_MINUTES = 5;
export const SHIFT_REMINDER_MAX_MINUTES = 7 * 24 * 60;

export type LeadParts = { days: number; hours: number; minutes: number };

export function leadMinutesFromParts({ days, hours, minutes }: LeadParts) {
  return days * 24 * 60 + hours * 60 + minutes;
}

export function leadParts(total: number): LeadParts {
  return {
    days: Math.floor(total / 1440),
    hours: Math.floor((total % 1440) / 60),
    minutes: total % 60,
  };
}

export function formatLead(total: number) {
  const { days, hours, minutes } = leadParts(total);
  const parts = [
    days ? `${days} ${days === 1 ? "dia" : "dias"}` : "",
    hours ? `${hours} ${hours === 1 ? "hora" : "horas"}` : "",
    minutes ? `${minutes} ${minutes === 1 ? "minuto" : "minutos"}` : "",
  ].filter(Boolean);
  return parts.length > 1
    ? `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}`
    : (parts[0] ?? "0 minutos");
}

export type DueShiftReminder = {
  assignment_id: string;
  lead_minutes: number;
  starts_at: string;
  activity_name: string;
  site_name: string;
};

export function shiftReminderContent(due: DueShiftReminder): NotificationContent {
  const start = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Belem",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(due.starts_at));
  return {
    title: `Plantão em ${formatLead(due.lead_minutes)}`,
    body: `${due.activity_name} · ${due.site_name}, início em ${start}. Registre a entrada com GPS no local do serviço.`,
    url: "/aluno/estagio",
    tag: `shift-reminder-${due.assignment_id}-${due.lead_minutes}`,
  };
}
