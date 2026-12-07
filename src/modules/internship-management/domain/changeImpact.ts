import {
  addDays,
  calendarDay,
  rotationRestAvailability,
  serviceOverlapsBirthday,
} from "./rotation";
import { summarizeServiceHistory } from "./rotationFairness";
import { weeklyWindowOverlaps, type WeeklyUnavailability } from "./blackouts";
import { formatMinutes } from "./workload";

const timezone = "America/Belem";
export type ChangeSlot = {
  id: string;
  shiftId: string;
  studentId: string;
  studentName: string;
  startsAt: string;
  endsAt: string;
  site: string;
  activity: string;
  activityCode: string;
  plannedMinutes: number;
  approvedMinutes: number | null;
  confirmation: boolean;
  status: string;
  shiftStatus: string;
  hasExecution: boolean;
};
export type ChangeProposal = {
  assignmentId: string;
  newStudentId?: string;
  otherAssignmentId?: string;
  impedimentUntil?: string;
};
export type ChangeContext = {
  asOf: string;
  programEnd: string;
  abmBufferDays: number;
  cadets: { id: string; name: string; birthMonthDay: string | null }[];
  slots: ChangeSlot[];
  services: { id: string; studentId: string; startsAt: string; endsAt: string; label: string }[];
  dateDuties: { studentId: string; startsOn: string; endsOn: string }[];
  impediments: { studentId: string; startsOn: string; endsOn: string }[];
  blackouts: (WeeklyUnavailability & { studentId: string; blocked_weekdays: number[] })[];
  instructions: { startsAt: string; endsAt: string }[];
  coverageNeeds: { studentId: string; activityCode: string }[];
  pending: { requestId: string; assignmentId: string }[];
};
export type ChangeIssue = {
  severity: "block" | "warning" | "observation";
  code: string;
  message: string;
};
export type ChangeLoad = {
  id: string;
  name: string;
  approved: number;
  confirmed: number;
  reserved: number;
  delta: number;
  before: number;
  after: number;
};
export type ChangeImpact = {
  complete: boolean;
  asOf: string;
  fingerprint?: string;
  kind: "substituicao" | "permuta";
  movements: { name: string; current: string; next: string }[];
  impediment: string | null;
  issues: ChangeIssue[];
  loads: ChangeLoad[];
  cohort: ChangeLoad[];
  rangeBefore: number;
  rangeAfter: number;
  rest: {
    name: string;
    before: ReturnType<typeof summarizeServiceHistory>;
    after: ReturnType<typeof summarizeServiceHistory>;
    restBefore: number | null;
    restAfter: number | null;
    nightsBefore: number;
    nightsAfter: number;
  }[];
  alternatives: { name: string; committed: number }[];
  requiresJustification: boolean;
};

export function servicePeriod(slot: Pick<ChangeSlot, "startsAt" | "endsAt">) {
  const format = (value: string) =>
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: timezone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  return `${format(slot.startsAt)} até ${format(slot.endsAt)}`;
}
export function describeChangeSlot(slot: ChangeSlot) {
  return `${slot.activity} · ${slot.site} · ${servicePeriod(slot)} · ${formatMinutes(slot.plannedMinutes)}`;
}
const active = (s: ChangeSlot) => s.status === "prevista" && s.shiftStatus === "publicado";
const reserved = (s: ChangeSlot) => active(s) && s.approvedMinutes === null;
const overlaps = (
  a: { startsAt: string; endsAt: string },
  b: { startsAt: string; endsAt: string },
) => Date.parse(a.startsAt) < Date.parse(b.endsAt) && Date.parse(a.endsAt) > Date.parse(b.startsAt);
const firstDay = (s: { startsAt: string }) => calendarDay(s.startsAt, timezone);
const lastDay = (s: { endsAt: string }) => calendarDay(Date.parse(s.endsAt) - 1, timezone);
const dateLabel = (day: string) => day.split("-").reverse().join("/");

export function incompleteChangeImpact(asOf = new Date().toISOString()): ChangeImpact {
  return {
    complete: false,
    asOf,
    kind: "substituicao",
    movements: [],
    impediment: null,
    loads: [],
    cohort: [],
    rangeBefore: 0,
    rangeAfter: 0,
    rest: [],
    alternatives: [],
    requiresJustification: false,
    issues: [
      {
        severity: "block",
        code: "incomplete",
        message:
          "Conferência incompleta. Não foi possível consultar todas as fontes; atualize a análise antes de continuar.",
      },
    ],
  };
}

/** Pure, read-only simulation. Pending requests never add reservations or create impediments. */
export function analyzeChange(
  context: ChangeContext,
  proposal: ChangeProposal,
  options: { requestId?: string; allowStartedHealth?: boolean } = {},
): ChangeImpact {
  const result: ChangeImpact = {
    ...incompleteChangeImpact(context.asOf),
    complete: true,
    issues: [],
    kind: proposal.otherAssignmentId ? "permuta" : "substituicao",
  };
  const issue = (severity: ChangeIssue["severity"], code: string, message: string) =>
    result.issues.push({ severity, code, message });
  const first = context.slots.find((s) => s.id === proposal.assignmentId);
  const second = proposal.otherAssignmentId
    ? context.slots.find((s) => s.id === proposal.otherAssignmentId)
    : undefined;
  const incomingId = second?.studentId ?? proposal.newStudentId;
  const incoming = context.cadets.find((c) => c.id === incomingId);
  if (
    !first ||
    !incoming ||
    !context.cadets.some((c) => c.id === first.studentId) ||
    (proposal.otherAssignmentId && !second) ||
    first.studentId === incoming.id ||
    (second && (first.id === second.id || first.shiftId === second.shiftId))
  ) {
    issue(
      "block",
      "invalid",
      "Participações ou cadetes indisponíveis. Selecione cadetes e plantões distintos.",
    );
    return result;
  }
  const outgoing = [first, ...(second ? [second] : [])];
  const removed = new Set(outgoing.map((s) => s.id));
  for (const slot of outgoing) {
    const vacancy =
      !second &&
      slot.status === "cancelada" &&
      ["publicado", "cancelado"].includes(slot.shiftStatus);
    if (
      (!active(slot) && !vacancy) ||
      slot.hasExecution ||
      slot.approvedMinutes !== null ||
      (!options.allowStartedHealth && Date.parse(slot.startsAt) <= Date.parse(context.asOf)) ||
      Date.parse(slot.endsAt) <= Date.parse(context.asOf)
    )
      issue(
        "block",
        "stale",
        `${slot.studentName}: participação alterada, iniciada, encerrada ou com execução. Revise o pedido.`,
      );
    if (
      context.pending.some((p) => p.assignmentId === slot.id && p.requestId !== options.requestId)
    )
      issue(
        "block",
        "pending",
        `${slot.studentName}: este plantão já integra outra solicitação pendente de troca ou cancelamento.`,
      );
  }
  if (
    second &&
    firstDay(first) !== firstDay(second) &&
    (first.activityCode !== second.activityCode || first.plannedMinutes !== second.plannedMinutes)
  )
    issue(
      "block",
      "pair_rule",
      "Entre dias, a permuta exige a mesma modalidade e duração nos dois plantões.",
    );
  if (second && outgoing.some((s) => !["usb", "ar", "guarda_vida"].includes(s.activityCode)))
    issue("block", "pair_modality", "Permuta disponível somente entre GBM e guarda-vida.");

  const additions = [
    { ...first, studentId: incoming.id, studentName: incoming.name },
    ...(second ? [{ ...second, studentId: first.studentId, studentName: first.studentName }] : []),
  ];
  result.movements = second
    ? [
        {
          name: first.studentName,
          current: describeChangeSlot(first),
          next: describeChangeSlot(second),
        },
        {
          name: second.studentName,
          current: describeChangeSlot(second),
          next: describeChangeSlot(first),
        },
      ]
    : [
        {
          name: first.studentName,
          current: describeChangeSlot(first),
          next: "Sai deste plantão. Não recebe outro serviço por este pedido.",
        },
        {
          name: incoming.name,
          current: "Seus outros plantões permanecem como estão.",
          next: `Assume ${describeChangeSlot(first)}`,
        },
      ];
  const remaining = context.services.filter((s) => !removed.has(s.id));
  const afterServices = [
    ...remaining,
    ...additions.map((s) => ({ ...s, label: describeChangeSlot(s) })),
  ];
  const availability = (cadetId: string, slot: ChangeSlot) => {
    const reasons: string[] = [];
    const cadet = context.cadets.find((c) => c.id === cadetId);
    if (!cadet)
      return {
        reasons: ["Cadete fora do programa."],
        restBeforeMinutes: null,
        restAfterMinutes: null,
      };
    const from = firstDay(slot),
      to = lastDay(slot);
    if (serviceOverlapsBirthday(cadet.birthMonthDay, slot.startsAt, slot.endsAt, timezone))
      reasons.push("Serviço no aniversário.");
    if (
      context.impediments.some(
        (i) => i.studentId === cadetId && i.startsOn <= to && i.endsOn >= from,
      )
    )
      reasons.push("Impedimento operacional ativo.");
    if (context.instructions.some((i) => overlaps(slot, i)))
      reasons.push("Conflito com instrução obrigatória do QTS.");
    if (
      context.dateDuties.some(
        (d) =>
          d.studentId === cadetId &&
          d.startsOn <= addDays(to, context.abmBufferDays) &&
          d.endsOn >= addDays(from, -context.abmBufferDays),
      )
    )
      reasons.push("Conflito com serviço ABM sem horário e intervalo de proteção.");
    for (const b of context.blackouts.filter((b) => b.studentId === cadetId)) {
      let blocked = weeklyWindowOverlaps(b, slot.startsAt, slot.endsAt);
      for (let day = from; day <= to && !blocked; day = addDays(day, 1))
        blocked =
          day >= b.starts_on &&
          day <= b.ends_on &&
          b.blocked_weekdays.includes(new Date(`${day}T12:00:00Z`).getUTCDay());
      if (blocked) {
        reasons.push("Indisponibilidade cadastrada para a data ou horário.");
        break;
      }
    }
    const rest = rotationRestAvailability(
      remaining.filter((s) => s.studentId === cadetId),
      slot,
    );
    return { ...rest, reasons: [...reasons, ...rest.reasons] };
  };
  for (const slot of additions) {
    const a = availability(slot.studentId, slot);
    a.reasons.forEach((reason) =>
      issue("block", "eligibility", `${slot.studentName} · ${servicePeriod(slot)}: ${reason}`),
    );
    for (const conflict of remaining.filter(
      (s) =>
        s.studentId === slot.studentId &&
        Date.parse(s.startsAt) < Date.parse(slot.endsAt) + 86_400_000 &&
        Date.parse(s.endsAt) > Date.parse(slot.startsAt) - 86_400_000,
    ))
      issue(
        "observation",
        "neighbour",
        `${slot.studentName}: compromisso próximo — ${conflict.label} · ${servicePeriod(conflict)}.`,
      );
  }
  if (proposal.impedimentUntil) {
    const from = firstDay(first),
      until = proposal.impedimentUntil;
    if (second || until < lastDay(first) || until > context.programEnd)
      issue(
        "block",
        "impediment_period",
        "Revise o fim do impedimento: deve cobrir o plantão e respeitar o término do programa. Permutas não criam impedimento.",
      );
    result.impediment = `Se confirmado, ${first.studentName} ficará impedido de novas escalas de ${dateLabel(from)} a ${dateLabel(until)}, inclusive, durante os dias inteiros. Não é prazo do pedido. O bloqueio começa somente após a confirmação; os demais critérios continuam valendo depois desse período.`;
    const affected = remaining.filter(
      (s) => s.studentId === first.studentId && firstDay(s) <= until && lastDay(s) >= from,
    );
    affected.forEach((s) =>
      issue(
        "warning",
        "impediment_services",
        `O impedimento de ${first.studentName} alcança outro serviço publicado: ${s.label} · ${servicePeriod(s)}. Este pedido não cancela esse compromisso.`,
      ),
    );
    context.dateDuties
      .filter((d) => d.studentId === first.studentId && d.startsOn <= until && d.endsOn >= from)
      .forEach((d) =>
        issue(
          "warning",
          "impediment_duty",
          `O impedimento de ${first.studentName} alcança serviço ABM entre ${dateLabel(d.startsOn)} e ${dateLabel(d.endsOn)}, sem horário conhecido. Exige conferência.`,
        ),
      );
  }
  result.cohort = context.cadets.map((c) => {
    const history = context.slots.filter((s) => s.studentId === c.id);
    const approved = history.reduce((n, s) => n + (s.approvedMinutes ?? 0), 0);
    const confirmed = history
      .filter((s) => s.confirmation)
      .reduce((n, s) => n + (s.approvedMinutes ?? 0), 0);
    const reserve = history.filter(reserved).reduce((n, s) => n + s.plannedMinutes, 0);
    const delta =
      additions.filter((s) => s.studentId === c.id).reduce((n, s) => n + s.plannedMinutes, 0) -
      outgoing
        .filter((s) => s.studentId === c.id && reserved(s))
        .reduce((n, s) => n + s.plannedMinutes, 0);
    return {
      id: c.id,
      name: c.name,
      approved,
      confirmed,
      reserved: reserve,
      delta,
      before: approved + reserve,
      after: approved + reserve + delta,
    };
  });
  const ids = new Set([first.studentId, incoming.id]);
  result.loads = result.cohort.filter((c) => ids.has(c.id));
  const spread = (key: "before" | "after") =>
    Math.max(...result.cohort.map((c) => c[key])) - Math.min(...result.cohort.map((c) => c[key]));
  result.rangeBefore = spread("before");
  result.rangeAfter = spread("after");
  for (const loses of result.loads.filter((c) => c.delta < 0))
    for (const gains of result.loads.filter((c) => c.delta > 0)) {
      if (loses.before < gains.before)
        issue(
          "warning",
          "equity",
          `Esta alteração prejudica o equilíbrio de horas: ${loses.name}, com ${formatMinutes(loses.before)} comprometidas, perde ${formatMinutes(-loses.delta)}; ${gains.name}, com ${formatMinutes(gains.before)}, recebe ${formatMinutes(gains.delta)}. Justifique a necessidade da escolha.`,
        );
    }
  if (result.rangeAfter > result.rangeBefore)
    issue(
      "warning",
      "spread",
      `A diferença de carga da turma aumenta de ${formatMinutes(result.rangeBefore)} para ${formatMinutes(result.rangeAfter)}.`,
    );
  for (const need of context.coverageNeeds.filter((n) => ids.has(n.studentId))) {
    const has = (slots: ChangeSlot[]) =>
      slots.some(
        (s) =>
          s.studentId === need.studentId &&
          s.activityCode === need.activityCode &&
          reserved(s) &&
          Date.parse(s.endsAt) > Date.parse(context.asOf),
      );
    const projected = [
      ...context.slots.filter((s) => !removed.has(s.id)),
      ...additions.map((s) => ({ ...s, status: "prevista", shiftStatus: "publicado" })),
    ];
    if (has(context.slots) && !has(projected))
      issue(
        "warning",
        "coverage",
        `${context.cadets.find((c) => c.id === need.studentId)?.name}: perde a última oportunidade reservada de ${need.activityCode === "ar" ? "AR" : "praia"} e ainda precisa de avaliação interna válida nessa modalidade. Reserva não equivale a avaliação.`,
      );
  }
  for (const id of ids) {
    const beforeServices = context.services.filter((s) => s.studentId === id);
    const nextServices = afterServices.filter((s) => s.studentId === id);
    const before = summarizeServiceHistory(beforeServices, timezone),
      after = summarizeServiceHistory(nextServices, timezone);
    const nights = (services: typeof beforeServices) =>
      new Set(
        services.filter((s) => firstDay(s) !== lastDay(s)).map((s) => `${s.startsAt}:${s.endsAt}`),
      ).size;
    const name = context.cadets.find((c) => c.id === id)?.name ?? first.studentName;
    const next = additions.find((s) => s.studentId === id);
    const rest = next ? availability(id, next) : null;
    const nightsBefore = nights(beforeServices),
      nightsAfter = nights(nextServices);
    result.rest.push({
      name,
      before,
      after,
      restBefore: rest?.restBeforeMinutes ?? null,
      restAfter: rest?.restAfterMinutes ?? null,
      nightsBefore,
      nightsAfter,
    });
    if (
      after.weekendStreak > before.weekendStreak ||
      after.weekendMinutes > before.weekendMinutes ||
      nightsAfter > nightsBefore
    )
      issue(
        "observation",
        "wear",
        `${name}: aumento da ocupação em fins de semana ou de plantões com pernoite. Confira a comparação abaixo.`,
      );
    if (after.exact24HourRests > before.exact24HourRests)
      issue(
        "observation",
        "exact_rest",
        `${name}: aumenta o número de descansos exatamente no piso de 24h. O limite obrigatório de três em 28 dias permanece.`,
      );
  }
  if (!second) {
    const chosen = result.cohort.find((c) => c.id === incoming.id)!;
    result.alternatives = result.cohort
      .filter(
        (c) =>
          !ids.has(c.id) &&
          c.before < chosen.before &&
          availability(c.id, first).reasons.length === 0,
      )
      .sort((a, b) => a.before - b.before || a.name.localeCompare(b.name))
      .slice(0, 5)
      .map((c) => ({ name: c.name, committed: c.before }));
  }
  result.requiresJustification = result.issues.some((i) => i.severity === "warning");
  return result;
}
