import { describe, expect, it } from "vitest";
import { analyzeChange, type ChangeContext, type ChangeSlot } from "./changeImpact";

const slot = (overrides: Partial<ChangeSlot> = {}): ChangeSlot => ({
  id: "source",
  shiftId: "shift",
  studentId: "low",
  studentName: "MENOR",
  startsAt: "2026-10-23T18:00:00-03:00",
  endsAt: "2026-10-24T06:00:00-03:00",
  site: "2º GBM",
  activity: "USB — APH",
  activityCode: "usb",
  plannedMinutes: 720,
  approvedMinutes: null,
  confirmation: false,
  status: "prevista",
  shiftStatus: "publicado",
  hasExecution: false,
  ...overrides,
});
function context(slots = [slot()]): ChangeContext {
  return {
    asOf: "2026-10-20T12:00:00-03:00",
    programEnd: "2026-12-31",
    abmBufferDays: 1,
    cadets: [
      { id: "low", name: "MENOR", birthMonthDay: null },
      { id: "high", name: "MAIOR", birthMonthDay: null },
      { id: "zero", name: "ZERO", birthMonthDay: null },
      { id: "top", name: "TOPO", birthMonthDay: null },
    ],
    slots,
    services: slots
      .filter((s) => s.status === "prevista" && s.approvedMinutes !== 0)
      .map((s) => ({ ...s, label: s.site })),
    dateDuties: [],
    impediments: [],
    blackouts: [],
    instructions: [],
    coverageNeeds: [],
    pending: [],
  };
}
const proposal = { assignmentId: "source", newStudentId: "high" };
const past = (id: string, studentId: string, minutes: number) =>
  slot({
    id,
    shiftId: id,
    studentId,
    status: "realizada",
    startsAt: "2026-10-01T18:00:00-03:00",
    endsAt: "2026-10-02T06:00:00-03:00",
    approvedMinutes: minutes,
  });

describe("análise das substituições e permutas", () => {
  it("alerta transferência de menor para maior mesmo sem mudar os extremos da turma", () => {
    const ctx = context([slot(), past("higher", "high", 6000), past("top", "top", 18000)]);
    const before = JSON.stringify(ctx);
    const result = analyzeChange(ctx, proposal);
    expect(result.rangeBefore).toBe(result.rangeAfter);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: "equity", severity: "warning" }),
    );
    expect(result.loads.find((c) => c.id === "low")).toMatchObject({
      before: 720,
      after: 0,
      delta: -720,
    });
    expect(result.loads.find((c) => c.id === "high")).toMatchObject({
      before: 6000,
      after: 6720,
      delta: 720,
    });
    expect(result.requiresJustification).toBe(true);
    expect(JSON.stringify(ctx)).toBe(before);
    expect(result.movements[0]?.next).toContain("Não recebe outro serviço");
    expect(result.movements[1]?.next).toContain("24/10/2026, 06:00");
  });
  it("conta confirmação e zero homologado sem reservar novamente; pedidos não somam horas", () => {
    const ctx = context([
      slot(),
      slot({ id: "confirmed", approvedMinutes: 720, confirmation: true }),
      slot({ id: "zeroed", approvedMinutes: 0 }),
    ]);
    ctx.pending = [{ requestId: "own", assignmentId: "source" }];
    const result = analyzeChange(ctx, proposal, { requestId: "own" });
    expect(result.loads.find((c) => c.id === "low")).toMatchObject({
      approved: 720,
      confirmed: 720,
      reserved: 720,
      before: 1440,
      after: 720,
    });
    expect(result.issues.some((i) => i.code === "pending")).toBe(false);
  });
  it("não retira horas ao preencher uma vaga cancelada", () => {
    const result = analyzeChange(
      context([slot({ status: "cancelada", shiftStatus: "cancelado" })]),
      proposal,
    );
    expect(result.loads.find((c) => c.id === "low")?.delta).toBe(0);
    expect(result.loads.find((c) => c.id === "high")?.delta).toBe(720);
  });
  it("permuta remove os dois originais antes de conferir e conserva reservas entre dias", () => {
    const second = slot({
      id: "second",
      shiftId: "second-shift",
      studentId: "high",
      studentName: "MAIOR",
      startsAt: "2026-10-25T18:00:00-03:00",
      endsAt: "2026-10-26T06:00:00-03:00",
    });
    const result = analyzeChange(context([slot(), second]), {
      assignmentId: "source",
      otherAssignmentId: "second",
    });
    expect(result.issues.filter((i) => i.severity === "block")).toEqual([]);
    expect(result.loads.map((c) => c.delta)).toEqual([0, 0]);
    expect(result.movements[0]?.next).toContain("25/10/2026");
    expect(result.movements[1]?.next).toContain("23/10/2026");
    expect(result.impediment).toBeNull();
  });
  it("preserva a permuta de jornadas distintas no mesmo dia, mas bloqueia entre dias", () => {
    const other = slot({
      id: "other",
      shiftId: "other-shift",
      studentId: "high",
      studentName: "MAIOR",
      plannedMinutes: 480,
      activityCode: "guarda_vida",
      startsAt: "2026-10-23T10:00:00-03:00",
      endsAt: "2026-10-23T18:00:00-03:00",
    });
    const ctx = context([slot(), other]);
    const p = { assignmentId: "source", otherAssignmentId: "other" };
    expect(analyzeChange(ctx, p).loads.map((c) => c.delta)).toEqual([-240, 240]);
    expect(analyzeChange(ctx, p).issues.some((i) => i.code === "pair_rule")).toBe(false);
    other.startsAt = "2026-10-25T10:00:00-03:00";
    other.endsAt = "2026-10-25T18:00:00-03:00";
    expect(
      analyzeChange(context([slot(), other]), p).issues.some((i) => i.code === "pair_rule"),
    ).toBe(true);
  });
  it("bloqueia descanso anterior e posterior, inclusive com Dia ao 1º Ano", () => {
    const ctx = context();
    ctx.services.push({
      id: "duty",
      studentId: "high",
      startsAt: "2026-10-22T06:00:00-03:00",
      endsAt: "2026-10-23T06:00:00-03:00",
      label: "Dia ao 1º Ano",
    });
    ctx.services.push({
      id: "future",
      studentId: "high",
      startsAt: "2026-10-25T05:59:00-03:00",
      endsAt: "2026-10-25T18:00:00-03:00",
      label: "AR",
    });
    const messages = analyzeChange(ctx, proposal)
      .issues.filter((i) => i.severity === "block")
      .map((i) => i.message)
      .join(" ");
    expect(messages).toContain("Descanso anterior inferior a 24");
    expect(messages).toContain("Descanso posterior inferior a 24");
  });
  it("permite o piso exato de 24h e bloqueia a quarta ocorrência em 28 dias", () => {
    const ctx = context([
      slot({
        startsAt: "2026-10-24T06:00:00-03:00",
        endsAt: "2026-10-25T06:00:00-03:00",
        plannedMinutes: 1440,
      }),
    ]);
    ctx.services.push(
      ...[16, 18, 20, 22].map((day) => ({
        id: `d${day}`,
        studentId: "high",
        startsAt: `2026-10-${day}T06:00:00-03:00`,
        endsAt: `2026-10-${day + 1}T06:00:00-03:00`,
        label: "ABM",
      })),
    );
    expect(
      analyzeChange(ctx, proposal).issues.some((i) => i.message.includes("Limite de três")),
    ).toBe(true);
    ctx.services = ctx.services.filter((s) => s.id !== "d16");
    expect(analyzeChange(ctx, proposal).issues.filter((i) => i.severity === "block")).toEqual([]);
  });
  it.each(["birthday", "qts", "impediment", "blackout", "abm"])(
    "confere bloqueio obrigatório de %s",
    (kind) => {
      const ctx = context();
      if (kind === "birthday") ctx.cadets[1]!.birthMonthDay = "10-24";
      if (kind === "qts")
        ctx.instructions.push({
          startsAt: "2026-10-23T19:00:00-03:00",
          endsAt: "2026-10-23T20:00:00-03:00",
        });
      if (kind === "impediment")
        ctx.impediments.push({ studentId: "high", startsOn: "2026-10-24", endsOn: "2026-10-24" });
      if (kind === "blackout")
        ctx.blackouts.push({
          studentId: "high",
          starts_on: "2026-10-01",
          ends_on: "2026-10-31",
          blocked_weekdays: [6],
        });
      if (kind === "abm")
        ctx.dateDuties.push({ studentId: "high", startsOn: "2026-10-25", endsOn: "2026-10-25" });
      expect(analyzeChange(ctx, proposal).issues.some((i) => i.severity === "block")).toBe(true);
    },
  );
  it("sinaliza perda da última oportunidade de modalidade sem revelar notas", () => {
    const source = slot({ activityCode: "ar" });
    const ctx = context([source]);
    ctx.coverageNeeds = [{ studentId: "low", activityCode: "ar" }];
    expect(analyzeChange(ctx, proposal).issues.some((i) => i.code === "coverage")).toBe(true);
    ctx.slots.push(
      slot({
        id: "other-ar",
        shiftId: "another",
        activityCode: "ar",
        startsAt: "2026-10-28T18:00:00-03:00",
        endsAt: "2026-10-29T06:00:00-03:00",
      }),
    );
    expect(analyzeChange(ctx, proposal).issues.some((i) => i.code === "coverage")).toBe(false);
  });
  it("explica dias inteiros do impedimento e aponta outros compromissos atingidos", () => {
    const ctx = context();
    ctx.services.push({
      id: "other",
      studentId: "low",
      startsAt: "2026-10-24T19:00:00-03:00",
      endsAt: "2026-10-25T07:00:00-03:00",
      label: "Outro GBM",
    });
    const result = analyzeChange(ctx, { ...proposal, impedimentUntil: "2026-10-24" });
    expect(result.impediment).toContain("MENOR");
    expect(result.impediment).toContain("23/10/2026 a 24/10/2026, inclusive");
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: "impediment_services", severity: "warning" }),
    );
    expect(result.issues.some((i) => i.code === "impediment_period")).toBe(false);
    expect(
      analyzeChange(ctx, { ...proposal, impedimentUntil: "2026-10-23" }).issues.some(
        (i) => i.code === "impediment_period",
      ),
    ).toBe(true);
  });
  it("bloqueia participação executada, iniciada ou com outro pedido pendente", () => {
    for (const changed of [
      slot({ hasExecution: true }),
      slot({ status: "substituida" }),
      slot({ startsAt: "2026-10-19T18:00:00-03:00" }),
    ])
      expect(
        analyzeChange(context([changed]), proposal).issues.some((i) => i.code === "stale"),
      ).toBe(true);
    const ctx = context();
    ctx.pending = [{ requestId: "other", assignmentId: "source" }];
    expect(
      analyzeChange(ctx, proposal, { requestId: "own" }).issues.some((i) => i.code === "pending"),
    ).toBe(true);
  });
  it("não sugere alternativa com carga menor mas impedida", () => {
    const ctx = context([slot(), past("hi", "high", 6000)]);
    ctx.impediments.push({ studentId: "zero", startsOn: "2026-10-01", endsOn: "2026-10-31" });
    expect(analyzeChange(ctx, proposal).alternatives.map((c) => c.name)).toEqual(["TOPO"]);
  });
});
