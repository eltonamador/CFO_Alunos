import { describe, expect, it } from "vitest";
import { rankRotationCandidates, type RotationAssignment } from "./rotation";
import {
  planWeek,
  planWeekWithAlternatives,
  type WeeklyContext,
  type WeeklySlot,
} from "./weeklyPlanning";
import { swapDraftPosts } from "./draftPostSwap";

const cadets = [
  { id: "a", war_name: "A", student_number: 1 },
  { id: "b", war_name: "B", student_number: 2 },
];
const earlier = { startsAt: "2026-10-19T10:00:00-03:00", endsAt: "2026-10-19T18:00:00-03:00" };
const later = { startsAt: "2026-10-20T18:00:00-03:00", endsAt: "2026-10-21T02:00:00-03:00" };
const history = (
  activityCode: string,
  interval = earlier,
  extra: Partial<RotationAssignment> = {},
): RotationAssignment => ({
  studentId: "a",
  ...interval,
  activityCode,
  plannedMinutes: 480,
  approvedMinutes: null,
  active: true,
  ...extra,
});
const rank = (
  targetActivityCode: string,
  assignments: RotationAssignment[],
  proposed = later,
  extra: Partial<Parameters<typeof rankRotationCandidates>[0]> = {},
) =>
  rankRotationCandidates({
    cadets,
    assignments,
    commitments: assignments.filter((a) => a.active),
    ...proposed,
    timezone: "America/Belem",
    blocked: {},
    targetActivityCode,
    ...extra,
  });
const slot = (id: string, templateCode: string, interval: typeof earlier): WeeklySlot => ({
  id,
  templateCode,
  ...interval,
  date: interval.startsAt.slice(0, 10),
  siteId: id,
  siteName: id,
  blocked: {},
});

describe("praia e GBM: regra única de mínimo de 24h", () => {
  it.each([
    ["usb", "guarda_vida"],
    ["ar", "guarda_vida"],
    ["guarda_vida", "usb"],
    ["guarda_vida", "ar"],
  ])("aceita 24h e bloqueia 23h59 entre %s e %s, nos dois sentidos", (target, other) => {
    for (const gap of [1439, 1440, 2879, 2880]) {
      const start = Date.parse(earlier.endsAt) + gap * 60_000;
      const proposed = {
        startsAt: new Date(start).toISOString(),
        endsAt: new Date(start + 8 * 3_600_000).toISOString(),
      };
      const a = rank(target, [history(other)], proposed).find((c) => c.id === "a")!;
      const b = rank(other, [history(target, proposed)], earlier).find((c) => c.id === "a")!;
      expect(a.reasons.length > 0).toBe(gap < 1440);
      expect(b.reasons.length > 0).toBe(gap < 1440);
    }
  });

  it("usa os desempates anteriores sem preferência específica por transição praia/GBM", () => {
    const rows = [history("ar"), history("apoio", earlier, { studentId: "b" })];
    expect(rank("guarda_vida", rows).map((c) => c.id)).toEqual(["a", "b"]);
    expect(
      rank(
        "guarda_vida",
        rows.map((r) => (r.studentId === "b" ? { ...r, plannedMinutes: 960 } : r)),
      ).map((c) => c.id),
    ).toEqual(["a", "b"]);
    const priority = rank("guarda_vida", rows, later, {
      coverageAsOf: "2026-10-16T12:00:00Z",
      coverageNeeds: [{ studentId: "a", activityCode: "guarda_vida" }],
    });
    expect(priority[0]!.id).toBe("a");
    expect(priority[0]!.reasons).toEqual([]);
  });

  it("considera serviços homologados e ignora cancelamentos sem crédito no piso de 24h", () => {
    const tooSoon = { ...later, startsAt: "2026-10-20T17:59:00-03:00" };
    for (const extra of [{ active: false }, { active: false, approvedMinutes: 0 }])
      expect(
        rank("guarda_vida", [history("usb", earlier, extra)], tooSoon).find((c) => c.id === "a")!
          .reasons,
      ).toEqual([]);
    expect(
      rank(
        "guarda_vida",
        [history("usb", earlier, { active: false, approvedMinutes: 480 })],
        tooSoon,
      ).find((c) => c.id === "a")!.reasons,
    ).toContain("Descanso anterior inferior a 24 horas");
  });

  it("aceita escolhas manuais e trocas acima de 24h sem apagar escolhas", () => {
    const ctx: WeeklyContext = {
      cadets,
      assignments: [],
      commitments: [],
      timezone: "America/Belem",
      slots: [slot("gbm", "DU-USB-12", earlier), slot("praia", "GUARDA-VIDA", later)],
    };
    const original = structuredClone(ctx);
    const manual = planWeek(ctx, { praia: "a", gbm: "a" });
    expect(manual.every((c) => c.studentId === "a" && !c.error)).toBe(true);
    const swapped = swapDraftPosts(
      {
        ...ctx,
        assignments: [history("guarda_vida")],
        commitments: [history("guarda_vida")],
        slots: [slot("gbm", "DU-USB-12", later), slot("praia", "GUARDA-VIDA", later)],
      },
      { gbm: "b", praia: "a" },
      "gbm",
      "praia",
    );
    expect(swapped.ok).toBe(true);
    expect(ctx).toEqual(original);
  });

  it("preenche vagas com 28h sem exigir 48h", () => {
    const ctx: WeeklyContext = {
      cadets: [cadets[0]!],
      assignments: [history("usb")],
      commitments: [history("usb")],
      timezone: "America/Belem",
      slots: [slot("praia", "GUARDA-VIDA", later)],
    };
    const result = planWeekWithAlternatives(ctx);
    expect(result.searchStatus).toBe("not-needed");
    expect(result.choices[0]).toMatchObject({ studentId: "a", error: null });
  });

  it("continua recusando sobreposição, indisponibilidade e descanso inferior a 24h", () => {
    const tooSoon = { ...later, startsAt: "2026-10-20T17:59:00-03:00" };
    const ctx: WeeklyContext = {
      cadets: [cadets[0]!],
      assignments: [history("usb")],
      commitments: [history("usb")],
      timezone: "America/Belem",
      slots: [slot("praia", "GUARDA-VIDA", tooSoon)],
    };
    expect(planWeekWithAlternatives(ctx).choices[0]!.studentId).toBe("");
    expect(planWeek(ctx, { praia: "a" })[0]!.error).toContain("24 horas");
    expect(
      rank("guarda_vida", [history("usb")], earlier).find((c) => c.id === "a")!.reasons,
    ).toContain("Serviço no mesmo horário");
    expect(
      rank("guarda_vida", [history("usb")], later, { blocked: { a: ["Indisponível"] } }).find(
        (c) => c.id === "a",
      )!.reasons,
    ).toContain("Indisponível");
  });
});
