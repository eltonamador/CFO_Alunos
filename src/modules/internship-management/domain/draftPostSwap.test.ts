import { describe, expect, it } from "vitest";
import { swapDraftPosts } from "./draftPostSwap";
import type { WeeklyContext, WeeklySlot } from "./weeklyPlanning";

const slot = (id: string, hours = 8): WeeklySlot => ({
  id,
  date: "2026-10-11",
  siteId: id,
  siteName: id,
  templateCode: "TEST",
  startsAt: "2026-10-11T10:00:00-03:00",
  endsAt: new Date(Date.parse("2026-10-11T10:00:00-03:00") + hours * 3_600_000).toISOString(),
  blocked: {},
});
function context(slots = [slot("a"), slot("b"), slot("c")]): WeeklyContext {
  return {
    cadets: ["1", "2", "3"].map((id) => ({
      id,
      war_name: `Cadete ${id}`,
      student_number: Number(id),
    })),
    assignments: [],
    commitments: [],
    timezone: "America/Belem",
    slots,
  };
}

describe("troca entre postos da prévia", () => {
  it("troca os dois nomes simultaneamente e mantém os demais mesmo sem candidatos livres", () => {
    const ctx = context();
    const selections = { a: "1", b: "2", c: "3" };
    const snapshot = JSON.stringify({ ctx, selections });
    expect(swapDraftPosts(ctx, selections, "a", "b")).toMatchObject({
      ok: true,
      selections: { a: "2", b: "1", c: "3" },
      gapBeforeMinutes: 0,
      gapAfterMinutes: 0,
    });
    expect(JSON.stringify({ ctx, selections })).toBe(snapshot);
  });
  it("verifica também o destino do cadete que sai, sem alterar a seleção em caso de bloqueio", () => {
    const ctx = context();
    ctx.slots[1]!.blocked = { "1": ["Indisponibilidade cadastrada", "Aniversário do cadete"] };
    const selections = { a: "1", b: "2", c: "3" };
    const result = swapDraftPosts(ctx, selections, "a", "b");
    expect(result).toEqual({
      ok: false,
      reasons: [
        "Cadete 1 · b · 2026-10-11: Indisponibilidade cadastrada",
        "Cadete 1 · b · 2026-10-11: Aniversário do cadete",
      ],
    });
    expect(selections).toEqual({ a: "1", b: "2", c: "3" });
  });
  it("não libera descanso curto depois do novo posto nem ignora outro serviço da prévia", () => {
    const ctx = context([
      slot("a"),
      { ...slot("b"), startsAt: "2026-10-12T10:00:00-03:00", endsAt: "2026-10-12T18:00:00-03:00" },
      { ...slot("c"), startsAt: "2026-10-13T10:00:00-03:00", endsAt: "2026-10-13T18:00:00-03:00" },
    ]);
    const result = swapDraftPosts(ctx, { a: "1", b: "2", c: "1" }, "a", "b");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reasons).toContain(
        "Cadete 1 · b · 2026-10-11: Descanso posterior inferior a 24 horas",
      );
      expect(result.reasons).toContain(
        "Cadete 1 · c · 2026-10-11: Descanso anterior inferior a 24 horas",
      );
    }
  });
  it("verifica descanso anterior e compromissos cadastrados", () => {
    const ctx = context([
      slot("a"),
      { ...slot("b"), startsAt: "2026-10-14T10:00:00-03:00", endsAt: "2026-10-14T18:00:00-03:00" },
    ]);
    ctx.commitments = [
      {
        studentId: "2",
        startsAt: "2026-10-10T10:00:00-03:00",
        endsAt: "2026-10-10T18:00:00-03:00",
      },
    ];
    const result = swapDraftPosts(ctx, { a: "1", b: "2" }, "a", "b");
    expect(result).toMatchObject({
      ok: false,
      reasons: [expect.stringContaining("Descanso anterior inferior a 24 horas")],
    });
  });
  it("mantém o limite de três intervalos de 24h em 28 dias ao trocar postos", () => {
    const first = Date.parse("2026-10-05T06:00:00-03:00");
    const ctx = context([
      { ...slot("a"), startsAt: "2026-10-11T06:00:00-03:00", endsAt: "2026-10-11T18:00:00-03:00" },
      { ...slot("b"), startsAt: "2026-10-15T06:00:00-03:00", endsAt: "2026-10-15T18:00:00-03:00" },
    ]);
    ctx.commitments = Array.from({ length: 4 }, (_, index) => ({
      studentId: "1",
      startsAt: new Date(first + index * 36 * 3_600_000).toISOString(),
      endsAt: new Date(first + (index * 36 + 12) * 3_600_000).toISOString(),
    }));
    const result = swapDraftPosts(ctx, { a: "2", b: "1" }, "a", "b");
    expect(result).toMatchObject({
      ok: false,
      reasons: [
        expect.stringContaining("Limite de três descansos de 24 horas em 28 dias excedido"),
      ],
    });
  });
  it("considera a permanência ABM no descanso obrigatório", () => {
    const ctx = context([
      slot("a"),
      { ...slot("b"), startsAt: "2026-10-14T10:00:00-03:00", endsAt: "2026-10-14T18:00:00-03:00" },
    ]);
    ctx.duties = [
      {
        studentId: "2",
        date: "2026-10-10",
        startsAt: "2026-10-10T10:00:00-03:00",
        endsAt: "2026-10-10T18:00:00-03:00",
      },
    ];
    expect(swapDraftPosts(ctx, { a: "1", b: "2" }, "a", "b")).toMatchObject({
      ok: false,
      reasons: [expect.stringContaining("Descanso anterior inferior a 24 horas")],
    });
  });
  it("mostra o efeito das durações diferentes sobre o equilíbrio sem alterar créditos homologados", () => {
    const ctx = context([slot("ar", 24), slot("praia", 8)]);
    ctx.assignments = [
      {
        studentId: "1",
        startsAt: "2026-09-01T10:00:00-03:00",
        endsAt: "2026-09-02T10:00:00-03:00",
        active: true,
        plannedMinutes: 1440,
        approvedMinutes: 1440,
      },
      {
        studentId: "2",
        startsAt: "2026-09-01T10:00:00-03:00",
        endsAt: "2026-09-04T07:00:00-03:00",
        active: true,
        plannedMinutes: 4140,
        approvedMinutes: 4140,
      },
    ];
    const result = swapDraftPosts(ctx, { ar: "2", praia: "1" }, "ar", "praia");
    expect(result).toMatchObject({
      ok: true,
      gapBeforeMinutes: 61 * 60,
      gapAfterMinutes: 29 * 60,
      workloads: [
        { studentId: "2", beforeMinutes: 93 * 60, afterMinutes: 77 * 60 },
        { studentId: "1", beforeMinutes: 32 * 60, afterMinutes: 48 * 60 },
      ],
    });
    expect(ctx.assignments.map((item) => item.approvedMinutes)).toEqual([1440, 4140]);
  });
  it("permite trocar postos válidos sem preencher uma vaga pendente de outra pessoa", () => {
    expect(swapDraftPosts(context(), { a: "1", b: "2", c: "" }, "a", "b")).toMatchObject({
      ok: true,
      selections: { a: "2", b: "1", c: "" },
    });
  });
  it.each([
    ["a", "a"],
    ["a", "unknown"],
    ["a", "c"],
  ])("recusa par inválido %s/%s", (from, to) => {
    expect(swapDraftPosts(context(), { a: "1", b: "2", c: "" }, from, to).ok).toBe(false);
  });
});
