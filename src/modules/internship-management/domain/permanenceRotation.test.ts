import { describe, expect, it } from "vitest";
import { rankRotationCandidates, type RotationAssignment } from "./rotation";
import {
  permanenceMonthCounts,
  rankPermanenceMonthCandidates,
  permanenceRotationNotice,
  type PermanenceRotationDuty,
} from "./permanenceRotation";

const cadets = ["a", "b", "c"].map((id, i) => ({
  id,
  war_name: id.toUpperCase(),
  student_number: i + 1,
}));
const start = "2026-10-19T06:00:00-03:00";
const end = "2026-10-20T06:00:00-03:00";
const duty = (studentId: string, role: string, date = "2026-10-01"): PermanenceRotationDuty => ({
  studentId,
  role,
  date,
  startsAt: `${date}T06:00:00-03:00`,
  status: "confirmada",
});
function candidates(
  assignments: RotationAssignment[] = [],
  blocked: Record<string, string[]> = {},
) {
  return rankRotationCandidates({
    cadets,
    assignments,
    commitments: [],
    startsAt: start,
    endsAt: end,
    timezone: "America/Belem",
    blocked,
  });
}
const credit = (studentId: string, hours: number): RotationAssignment => ({
  studentId,
  startsAt: "2026-09-01T06:00:00-03:00",
  endsAt: "2026-09-02T06:00:00-03:00",
  plannedMinutes: hours * 60,
  approvedMinutes: hours * 60,
  active: false,
});

describe("rodízio mensal por função", () => {
  it("retoma primeiro quem aguardou a função no mês anterior", () => {
    const ranked = rankPermanenceMonthCandidates({
      candidates: candidates(),
      duties: [duty("a", "Dia ao 1º Ano"), duty("c", "Dia ao 1º Ano")],
      startsAt: "2026-11-01T06:00:00-03:00",
      role: "day",
    });
    expect(ranked[0]!.id).toBe("b");
    expect(ranked.every((c) => c.functionCount === 0)).toBe(true);
  });
  it("separa Dia de Apoio, preserva reservas futuras e ignora cancelados/substituídos", () => {
    const counts = permanenceMonthCounts(
      [
        duty("a", "Dia ao 1º Ano"),
        duty("a", "Apoio 1", "2026-10-30"),
        { ...duty("a", "Apoio 1", "2026-10-10"), status: "cancelada" },
        { ...duty("a", "Dia ao 1º Ano", "2026-10-11"), status: "substituida" },
        duty("a", "Subxerife"),
        duty("a", "Dia ao 1º Ano", "2026-11-01"),
      ],
      "2026-10",
    );
    expect(counts.get("a")).toEqual({ day: 1, support: 1, total: 2 });
  });
  it("conta metades históricas uma vez e atribui o mês pela data local de início", () => {
    const counts = permanenceMonthCounts(
      [
        duty("a", "Aluno de Dia"),
        { ...duty("a", "Aluno de Dia"), startsAt: "2026-10-01T18:00:00-03:00" },
        { ...duty("b", "Apoio 1", "2026-11-01"), startsAt: "2026-11-01T01:00:00Z" },
      ],
      "2026-10",
    );
    expect(counts.get("a")?.day).toBe(1);
    expect(counts.get("b")?.support).toBe(1);
  });
  it("não repete Dia quando há elegível sem essa função, sem impedir seu Apoio", () => {
    const base = candidates([credit("a", 12), credit("b", 24), credit("c", 36)]);
    const duties = [duty("a", "Dia ao 1º Ano")];
    expect(
      rankPermanenceMonthCandidates({ candidates: base, duties, startsAt: start, role: "day" })[0]!
        .id,
    ).toBe("b");
    expect(
      rankPermanenceMonthCandidates({
        candidates: base,
        duties,
        startsAt: start,
        role: "support",
      })[0]!.id,
    ).toBe("b");
    const a = rankPermanenceMonthCandidates({
      candidates: base,
      duties,
      startsAt: start,
      role: "support",
    }).find((c) => c.id === "a")!;
    expect(a.functionCount).toBe(0);
    expect(permanenceRotationNotice(a, [], "support", start)).toBeNull();
  });
  it("em empate no rodízio prioriza homologadas mais reservas, acima de descanso adicional", () => {
    const base = candidates([credit("a", 12), credit("b", 24)]).map((c) => ({
      ...c,
      reservedMinutes: c.id === "a" ? 24 * 60 : 0,
      committedMinutes: c.id === "a" ? 36 * 60 : c.committedMinutes,
      restBeforeMinutes: c.id === "a" ? 10000 : 1440,
    }));
    const ranked = rankPermanenceMonthCandidates({
      candidates: base.filter((c) => c.id !== "c"),
      duties: [],
      startsAt: start,
      role: "day",
    });
    expect(ranked[0]!.id).toBe("b");
  });
  it("explica indisponibilidade sem liberar um cadete bloqueado para fechar a equipe", () => {
    const base = candidates([], {
      b: ["Descanso anterior inferior a 24 horas"],
      c: ["Conflito com QTS"],
    });
    const ranked = rankPermanenceMonthCandidates({
      candidates: base,
      duties: [duty("a", "Dia ao 1º Ano")],
      startsAt: start,
      role: "day",
    });
    expect(ranked[0]!.id).toBe("a");
    expect(permanenceRotationNotice(ranked[0], ranked, "day", start)).toMatch(
      /indisponíveis.*Descanso anterior.*QTS/,
    );
    expect(ranked.find((c) => c.id === "b")!.reasons).toContain(
      "Descanso anterior inferior a 24 horas",
    );
  });
  it("identifica repetição por escolha manual quando há alternativa elegível", () => {
    const ranked = rankPermanenceMonthCandidates({
      candidates: candidates(),
      duties: [duty("a", "Apoio 1")],
      startsAt: start,
      role: "support",
    });
    expect(
      permanenceRotationNotice(
        ranked.find((c) => c.id === "a"),
        ranked,
        "support",
        start,
      ),
    ).toMatch(/escolha manual/);
  });
  it("distribui 30 Dias e 30 Apoios antes das duas exceções do dia 31", () => {
    const allCadets = Array.from({ length: 30 }, (_, i) => ({
      id: String(i),
      war_name: String(i),
      student_number: i + 1,
    }));
    const duties: PermanenceRotationDuty[] = [];
    const notices: string[] = [];
    for (let day = 1; day <= 31; day++) {
      const date = `2026-10-${String(day).padStart(2, "0")}`;
      const from = `${date}T06:00:00-03:00`;
      const base = rankRotationCandidates({
        cadets: allCadets,
        assignments: [],
        commitments: [],
        startsAt: from,
        endsAt: `${date}T18:00:00-03:00`,
        timezone: "America/Belem",
        blocked: {},
      });
      const selected: string[] = [];
      for (const role of ["day", "support"] as const) {
        const ranked = rankPermanenceMonthCandidates({
          candidates: base,
          duties,
          startsAt: from,
          role,
          excludedStudentIds: selected,
        });
        const candidate = ranked.find((c) => !c.reasons.length)!;
        const notice = permanenceRotationNotice(candidate, ranked, role, from);
        if (notice) notices.push(notice);
        selected.push(candidate.id);
        duties.push(duty(candidate.id, role === "day" ? "Dia ao 1º Ano" : "Apoio 1", date));
      }
      if (day === 30)
        expect([...permanenceMonthCounts(duties, "2026-10").values()]).toHaveLength(30);
      if (day === 30)
        expect(
          [...permanenceMonthCounts(duties, "2026-10").values()].every(
            (c) => c.day === 1 && c.support === 1,
          ),
        ).toBe(true);
    }
    expect(notices).toHaveLength(2);
    expect(notices.every((n) => n.includes("31 dias"))).toBe(true);
  });
  it("recalcula a fila após reservas da própria proposta e não altera o histórico recebido", () => {
    const duties = [duty("a", "Dia ao 1º Ano", "2026-10-25")];
    const before = JSON.stringify(duties);
    const ranked = rankPermanenceMonthCandidates({
      candidates: candidates(),
      duties,
      startsAt: start,
      role: "day",
    });
    expect(ranked[0]!.id).toBe("b");
    expect(JSON.stringify(duties)).toBe(before);
  });
});
