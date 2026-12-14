import { describe, expect, it } from "vitest";
import {
  formatLead,
  leadMinutesFromParts,
  leadParts,
  shiftReminderContent,
} from "./shiftReminders";

describe("antecedência do lembrete de plantão", () => {
  it("converte dias, horas e minutos nos dois sentidos", () => {
    expect(leadMinutesFromParts({ days: 1, hours: 2, minutes: 30 })).toBe(1590);
    expect(leadParts(1590)).toEqual({ days: 1, hours: 2, minutes: 30 });
    expect(leadParts(10080)).toEqual({ days: 7, hours: 0, minutes: 0 });
  });
  it.each([
    [5, "5 minutos"],
    [60, "1 hora"],
    [90, "1 hora e 30 minutos"],
    [1441, "1 dia e 1 minuto"],
    [2 * 1440 + 3 * 60 + 15, "2 dias, 3 horas e 15 minutos"],
  ])("%s min → %s", (total, label) => expect(formatLead(total)).toBe(label));
  it("monta o aviso com horário de Belém e um tag único por plantão e antecedência", () => {
    expect(
      shiftReminderContent({
        assignment_id: "a1",
        lead_minutes: 90,
        starts_at: "2026-12-15T10:00:00Z",
        activity_name: "USB",
        site_name: "1º GBM",
      }),
    ).toEqual({
      title: "Plantão em 1 hora e 30 minutos",
      body: "USB · 1º GBM, início em 15/12/2026, 07:00. Registre a entrada com GPS no local do serviço.",
      url: "/aluno/estagio",
      tag: "shift-reminder-a1-90",
    });
  });
});
