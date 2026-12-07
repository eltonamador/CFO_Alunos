import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { readAllByIds } from "./readAllByIds";

const uuid = (value: number) => `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;

describe("consultas da agenda em lotes", () => {
  it("lê os dois lados das passagens sem exceder a URL após 348 participações", async () => {
    const ids = Array.from({ length: 348 }, (_, index) => uuid(index));
    const records = [
      { id: uuid(1000), outgoing_assignment_id: ids[0], incoming_assignment_id: uuid(900) },
      { id: uuid(1001), outgoing_assignment_id: uuid(901), incoming_assignment_id: ids[347] },
      { id: uuid(1002), outgoing_assignment_id: ids[99], incoming_assignment_id: ids[100] },
    ];
    const urls: URL[] = [];
    const fetcher: typeof fetch = async (input) => {
      const url = new URL(String(input));
      urls.push(url);
      if (url.href.length > 8192) {
        return new Response(JSON.stringify({ message: "request too large" }), { status: 400 });
      }
      const filter = url.searchParams.get("or") ?? "";
      const data = records.filter(
        (row) =>
          filter.includes(row.outgoing_assignment_id!) ||
          filter.includes(row.incoming_assignment_id!),
      );
      return new Response(
        JSON.stringify(
          data.map(({ outgoing_assignment_id, incoming_assignment_id }) => ({
            outgoing_assignment_id,
            incoming_assignment_id,
          })),
        ),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    };
    const client = createClient("https://example.supabase.co", "test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: fetcher },
    });
    const query = (batch: string[]) =>
      client
        .from("internship_handovers")
        .select("outgoing_assignment_id,incoming_assignment_id")
        .or(
          `outgoing_assignment_id.in.(${batch.join(",")}),incoming_assignment_id.in.(${batch.join(",")})`,
        );

    expect((await query(ids)).error).not.toBeNull();
    urls.length = 0;
    const result = await readAllByIds(ids, (batch, from, to) =>
      query(batch).order("id").range(from, to),
    );
    const pair = (row: { outgoing_assignment_id?: string; incoming_assignment_id?: string }) =>
      `${row.outgoing_assignment_id}:${row.incoming_assignment_id}`;
    expect(new Set(result.map(pair))).toEqual(new Set(records.map(pair)));
    expect(urls).toHaveLength(4);
    expect(urls.every((url) => url.href.length < 8192)).toBe(true);
    expect(urls.every((url) => url.searchParams.get("order") === "id.asc")).toBe(true);
  });

  it("pagina todos os resultados de cada lote e não repete identificadores de entrada", async () => {
    const ids = Array.from({ length: 101 }, (_, index) => uuid(index));
    const records = Array.from({ length: 250 }, (_, id) => ({ id }));
    const page = vi.fn(async (batch: string[], from: number, to: number) => ({
      data: batch.includes(ids[0]!) ? records.slice(from, to + 1) : [{ id: 250 }],
      error: null,
    }));
    expect(await readAllByIds([...ids, ...ids], page)).toEqual([...records, { id: 250 }]);
    expect(page).toHaveBeenCalledTimes(3);
    expect(page.mock.calls.map(([batch, from, to]) => [batch.length, from, to])).toEqual([
      [100, 0, 199],
      [100, 200, 399],
      [1, 0, 199],
    ]);
  });

  it("não consulta sem identificadores", async () => {
    const page = vi.fn();
    expect(await readAllByIds([], page)).toEqual([]);
    expect(page).not.toHaveBeenCalled();
  });

  it("interrompe quando um lote falha sem apresentar histórico parcial como completo", async () => {
    const page = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ id: 1 }], error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "failed" } });
    await expect(
      readAllByIds(
        Array.from({ length: 101 }, (_, index) => uuid(index)),
        page,
      ),
    ).rejects.toThrow("histórico completo");
  });
});
