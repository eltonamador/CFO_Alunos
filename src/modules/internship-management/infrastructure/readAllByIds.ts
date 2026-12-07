import { readAll } from "./readAll";

/** Bound filter URLs as well as result pages as the agenda grows. */
export async function readAllByIds<T>(
  ids: readonly string[],
  page: (
    ids: string[],
    from: number,
    to: number,
  ) => PromiseLike<{
    data: T[] | null;
    error: unknown;
  }>,
): Promise<T[]> {
  const uniqueIds = [...new Set(ids)];
  const rows: T[] = [];
  // Even an OR with the same UUID list twice remains below 8 KiB.
  for (let offset = 0; offset < uniqueIds.length; offset += 100) {
    const batch = uniqueIds.slice(offset, offset + 100);
    rows.push(...(await readAll((from, to) => page(batch, from, to))));
  }
  return rows;
}
