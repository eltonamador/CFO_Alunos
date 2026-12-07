import type { AttendancePointData } from "./attendance";
import type { EvaluationRatings } from "./evaluation";
import { addDays, calendarDay } from "./rotation";

export type BorisDemoShift = {
  id: string;
  scenario: string;
  activityName: string;
  siteName: string;
  resourceName: string;
  startsAt: string;
  endsAt: string;
  plannedMinutes: number;
  supervisorName: string | null;
  points: AttendancePointData[];
  invitationStatus: "nao_iniciada" | "aguardando" | "respondida" | "devolvida" | "liberada";
  earlyExitReason?: string;
  approvedMinutes?: number;
};

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;
const ZONE = "America/Belem";

function localTime(day: string, time: string): string {
  return new Date(`${day}T${time}-03:00`).toISOString();
}

function point(
  id: string,
  type: "entrada" | "saida",
  recordedAt: string,
  locationStatus: "dentro" | "fora" | "praia_livre",
): AttendancePointData {
  return {
    id,
    point_type: type,
    recorded_at: recordedAt,
    latitude: 0,
    longitude: 0,
    accuracy_m: 12,
    distance_m: locationStatus === "fora" ? 650 : locationStatus === "dentro" ? 25 : null,
    site_radius_m: locationStatus === "praia_livre" ? null : 200,
    location_status: locationStatus,
    supervisor_name: "Oficial demonstrativo",
  };
}

export const borisDemoRatings: EvaluationRatings = {
  pontualidade: "esperado",
  seguranca: "esperado",
  tecnica: "acima",
  equipe: "acima",
  postura: "esperado",
  aprendizagem: "esperado",
};

/** Browser-only examples. Never pass these IDs to a database action. */
export function buildBorisDemo(now: Date): {
  shifts: BorisDemoShift[];
  plannedMinutes: number;
  validatedMinutes: number;
} {
  const today = calendarDay(now.toISOString(), ZONE);
  const futureDay = addDays(today, 2);
  const pendingDay = addDays(today, -4);
  const earlyDay = addDays(today, -9);
  const evaluatedDay = addDays(today, -15);
  const currentStart = new Date(now.getTime() - 2 * HOUR).toISOString();
  const currentEnd = new Date(now.getTime() + 10 * HOUR).toISOString();
  const pendingStart = localTime(pendingDay, "07:45:00");
  const pendingEnd = localTime(pendingDay, "19:45:00");
  const earlyStart = localTime(earlyDay, "18:00:00");
  const earlyEnd = localTime(addDays(earlyDay, 1), "06:00:00");
  const evaluatedStart = localTime(evaluatedDay, "07:45:00");
  const evaluatedEnd = localTime(addDays(evaluatedDay, 1), "07:45:00");
  const shifts: BorisDemoShift[] = [
    {
      id: "demo-boris-futuro",
      scenario: "Plantão futuro",
      activityName: "USB — APH",
      siteName: "1º GBM",
      resourceName: "USB demonstrativa",
      startsAt: localTime(futureDay, "18:00:00"),
      endsAt: localTime(addDays(futureDay, 1), "06:00:00"),
      plannedMinutes: 720,
      supervisorName: null,
      points: [],
      invitationStatus: "nao_iniciada",
    },
    {
      id: "demo-boris-andamento",
      scenario: "Plantão em andamento",
      activityName: "USB — APH",
      siteName: "2º GBM",
      resourceName: "USB demonstrativa",
      startsAt: currentStart,
      endsAt: currentEnd,
      plannedMinutes: 720,
      supervisorName: "Oficial demonstrativo",
      points: [
        point(
          "demo-entrada-atual",
          "entrada",
          new Date(now.getTime() - 90 * MINUTE).toISOString(),
          "dentro",
        ),
      ],
      invitationStatus: "aguardando",
    },
    {
      id: "demo-boris-revisao",
      scenario: "Avaliação recebida · homologação pendente",
      activityName: "USB — APH",
      siteName: "5º GBM",
      resourceName: "USB demonstrativa",
      startsAt: pendingStart,
      endsAt: pendingEnd,
      plannedMinutes: 720,
      supervisorName: "Oficial demonstrativo",
      points: [
        point("demo-entrada-revisao", "entrada", pendingStart, "dentro"),
        point("demo-saida-revisao", "saida", pendingEnd, "fora"),
      ],
      invitationStatus: "respondida",
    },
    {
      id: "demo-boris-saida-antecipada",
      scenario: "Saída antecipada · avaliação devolvida",
      activityName: "USB — APH",
      siteName: "1º GBM",
      resourceName: "USB demonstrativa",
      startsAt: earlyStart,
      endsAt: earlyEnd,
      plannedMinutes: 720,
      supervisorName: "Oficial demonstrativo",
      points: [
        point("demo-entrada-antecipada", "entrada", earlyStart, "dentro"),
        point(
          "demo-saida-antecipada",
          "saida",
          new Date(Date.parse(earlyStart) + 8 * HOUR).toISOString(),
          "dentro",
        ),
      ],
      invitationStatus: "devolvida",
      earlyExitReason: "Saída para instrução na ABM, por orientação da Coordenação.",
      approvedMinutes: 480,
    },
    {
      id: "demo-boris-homologado",
      scenario: "Plantão homologado · avaliação liberada",
      activityName: "AR — Salvamento",
      siteName: "2º GBM",
      resourceName: "AR demonstrativa",
      startsAt: evaluatedStart,
      endsAt: evaluatedEnd,
      plannedMinutes: 1440,
      supervisorName: "Oficial demonstrativo",
      points: [
        point("demo-entrada-homologada", "entrada", evaluatedStart, "dentro"),
        point("demo-saida-homologada", "saida", evaluatedEnd, "dentro"),
      ],
      invitationStatus: "liberada",
      approvedMinutes: 1440,
    },
  ];
  return {
    shifts,
    plannedMinutes: shifts.reduce((sum, shift) => sum + shift.plannedMinutes, 0),
    validatedMinutes: shifts.reduce((sum, shift) => sum + (shift.approvedMinutes ?? 0), 0),
  };
}
