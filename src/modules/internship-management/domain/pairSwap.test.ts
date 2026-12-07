import { describe, expect, it } from "vitest";
import { isPairSwapEligible, isPairSwapPairAllowed } from "./pairSwap";

const now = Date.parse("2026-10-10T12:00:00-03:00");
const future = {
  assignment_id: "participacao",
  student_id: "cadete",
  activity_code: "guarda_vida",
  shift_status: "publicado",
  assignment_status: "prevista",
  starts_at: "2026-10-11T09:00:00-03:00",
  validation_status: null,
  performed_minutes: null,
};

describe("elegibilidade da agenda para permuta", () => {
  it.each(["ar", "usb", "guarda_vida"])("permite serviço futuro %s", (activity_code) => {
    expect(isPairSwapEligible({ ...future, activity_code }, now)).toBe(true);
  });

  it.each([
    { activity_code: "permanencia" },
    { shift_status: "rascunho" },
    { shift_status: "cancelado" },
    { assignment_status: "substituida" },
    { assignment_id: null },
    { student_id: null },
    { starts_at: "2026-10-10T12:00:00-03:00" },
    { starts_at: "2026-10-09T09:00:00-03:00" },
    { validation_status: "pendente" },
    { validation_status: "homologado" },
    { performed_minutes: 0 },
    { performed_minutes: 480 },
  ])("preserva impedimento de estado %j", (change) => {
    expect(isPairSwapEligible({ ...future, ...change }, now)).toBe(false);
  });
});

it("conserva a permuta atual no mesmo dia e limita entre dias à mesma modalidade e duração", () => {
  const first = { assignmentId: "a", studentId: "a", shiftId: "a", shiftDate: "2026-10-17", activityCode: "usb", minutes: 720 };
  const second = { assignmentId: "b", studentId: "b", shiftId: "b", shiftDate: "2026-10-18", activityCode: "usb", minutes: 720 };
  expect(isPairSwapPairAllowed(first, second)).toBe(true);
  expect(isPairSwapPairAllowed(first, { ...second, activityCode: "ar" })).toBe(false);
  expect(isPairSwapPairAllowed(first, { ...second, minutes: 480 })).toBe(false);
  expect(isPairSwapPairAllowed(first, { ...second, shiftDate: first.shiftDate, activityCode: "guarda_vida", minutes: 480 })).toBe(true);
  expect(isPairSwapPairAllowed(first, { ...second, studentId: first.studentId })).toBe(false);
});
