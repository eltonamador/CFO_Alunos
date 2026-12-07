import { describe, expect, it, vi } from "vitest";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { isBorisDemoAccount } from "./borisDemoAccess";

function client(data: { is_test: boolean; war_name: string; course_status: string } | null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error: null });
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  return { db: { from } as unknown as ReturnType<typeof createSupabaseServerClient>, from };
}

describe("acesso à simulação", () => {
  it("exige a conta de teste do Boris e consulta somente o próprio ID", async () => {
    const testAccount = client({ is_test: true, war_name: "BORIS", course_status: "outro" });
    expect(await isBorisDemoAccount(testAccount.db, "boris-id")).toBe(true);
    expect(testAccount.from).toHaveBeenCalledWith("students");
    const regular = client({ is_test: false, war_name: "BORIS", course_status: "matriculado" });
    expect(await isBorisDemoAccount(regular.db, "cadet-id")).toBe(false);
    const anotherTest = client({ is_test: true, war_name: "OUTRO", course_status: "outro" });
    expect(await isBorisDemoAccount(anotherTest.db, "another-id")).toBe(false);
    expect(await isBorisDemoAccount(testAccount.db, null)).toBe(false);
  });
});
