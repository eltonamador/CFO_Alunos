"use client";
import { useEffect, useRef, useState } from "react";
import type { Database } from "@/lib/supabase/types";
import { formatMinutes } from "../domain/workload";
import { ProgressTrack } from "./InternshipProgress";
import type { ReviewShortcut } from "../infrastructure/reviewShortcuts";
type Row = Database["public"]["Functions"]["internship_coordination_workload"]["Returns"][number];
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function CadetWorkloadList({
  rows,
  initialFilter = "todos",
  selectedId,
  reviewShortcuts = {},
  afterReviewStudentId,
}: {
  rows: Row[];
  initialFilter?: string;
  selectedId?: string;
  reviewShortcuts?: Record<string, ReviewShortcut>;
  afterReviewStudentId?: string;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(initialFilter);
  const nextRowRef = useRef<HTMLTableRowElement>(null);
  const reviewedCadet = rows.find((row) => row.student_id === afterReviewStudentId);
  const pendingCadets = reviewedCadet
    ? [...rows]
        .filter((row) => row.student_id !== reviewedCadet.student_id && reviewShortcuts[row.student_id])
        .sort((a, b) => a.student_number - b.student_number)
    : [];
  const receivedEvaluations = pendingCadets.filter((row) =>
    reviewShortcuts[row.student_id]?.href.endsWith("#avaliacao-recebida"),
  );
  const nextPool = receivedEvaluations.length ? receivedEvaluations : pendingCadets;
  const nextCadet =
    nextPool.find((row) => row.student_number > (reviewedCadet?.student_number ?? Infinity)) ??
    nextPool[0];
  const nextCadetId = nextCadet?.student_id;
  useEffect(() => {
    if (!nextCadetId) return;
    nextRowRef.current?.scrollIntoView?.({ block: "center" });
    nextRowRef.current?.querySelector("a")?.focus({ preventScroll: true });
  }, [nextCadetId]);
  const visible = rows.filter((row) => {
    const query = normalize(search.trim());
    if (
      query &&
      !normalize(
        `${row.student_number} ${String(row.student_number).padStart(2, "0")} ${row.war_name}`,
      ).includes(query)
    )
      return false;
    if (filter === "pendencias")
      return (
        Boolean(reviewShortcuts[row.student_id]) ||
        row.awaiting_homologation > 0 ||
        row.open_occurrences > 0
      );
    if (filter === "concluidos") return row.concluded;
    if (filter === "deficit") return !row.concluded;
    return true;
  });
  return (
    <section id="cadetes" className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <div>
        <h2 className="text-xl font-semibold">Cadetes e horas</h2>
        <p className="text-sm text-muted-foreground">
          Encontre o cadete para conferir o serviço e lançar as horas.
        </p>
      </div>
      {reviewedCadet && (
        <p role="status" className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
          {nextCadet ? (
            <>
              Avaliação liberada e horas homologadas. Próxima conferência:{" "}
              <a
                className="font-semibold text-primary underline"
                aria-label={`Abrir próxima conferência de ${nextCadet.war_name}`}
                href={reviewShortcuts[nextCadet.student_id]!.href}
              >
                {String(nextCadet.student_number).padStart(2, "0")} · {nextCadet.war_name}
              </a>
              .
            </>
          ) : (
            "Avaliação liberada e horas homologadas. Não há outra conferência pendente na lista."
          )}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="flex-1">
          <span className="sr-only">Buscar cadete por nome ou número</span>
          <input
            type="search"
            className="h-12 w-full rounded-lg border bg-background px-4"
            placeholder="Buscar cadete por nome ou número"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          <span className="sr-only">Situação da carga</span>
          <select
            className="h-12 w-full rounded-lg border bg-background px-3 sm:w-auto"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="todos">Todos</option>
            <option value="pendencias">Com pendências</option>
            <option value="deficit">Falta cumprir horas</option>
            <option value="concluidos">Carga concluída</option>
          </select>
        </label>
      </div>
      <p role="status" className="text-xs text-muted-foreground">
        {visible.length} {visible.length === 1 ? "cadete encontrado" : "cadetes encontrados"} ·
        apenas horas homologadas contam para a conclusão.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-xs text-muted-foreground">
            <tr>
              <th className="py-3">Cadete</th>
              <th className="px-2 py-3 text-right">Cumpridas</th>
              <th className="px-2 py-3 text-right">Faltam</th>
              <th className="py-3">
                <span className="sr-only">Ficha</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visible.map((row) => (
              <tr
                key={row.student_id}
                ref={nextCadet?.student_id === row.student_id ? nextRowRef : undefined}
                className={
                  selectedId === row.student_id || nextCadet?.student_id === row.student_id
                    ? "bg-primary/10"
                    : ""
                }
              >
                <td className="py-3 pr-2">
                  <a
                    className="font-semibold hover:text-primary"
                    href={
                      reviewShortcuts[row.student_id]?.href ??
                      `/coordenacao/estagio?cadete=${row.student_id}#fichas`
                    }
                  >
                    {String(row.student_number).padStart(2, "0")} · {row.war_name}
                  </a>
                  {(reviewShortcuts[row.student_id] ||
                    row.awaiting_homologation > 0 ||
                    row.open_occurrences > 0) && (
                    <span className="block text-xs text-amber-700">Conferência pendente</span>
                  )}
                  {reviewShortcuts[row.student_id] && (
                    <a
                      className="mt-1 block text-xs text-muted-foreground underline"
                      href={`/coordenacao/estagio?cadete=${row.student_id}#fichas`}
                    >
                      Ver todas as fichas
                    </a>
                  )}
                </td>
                <td className="px-2 py-3 text-right tabular-nums">
                  {formatMinutes(Number(row.validated_minutes))}
                  <div className="ml-auto mt-1 w-28">
                    <ProgressTrack
                      label={`Horas homologadas de ${row.war_name}`}
                      percent={Math.min(
                        100,
                        (Number(row.validated_minutes) / Number(row.required_minutes)) * 100,
                      )}
                    />
                  </div>
                  <span className="block text-xs text-muted-foreground">
                    {Math.round(
                      (Number(row.validated_minutes) / Number(row.required_minutes)) * 100,
                    )}
                    % do mínimo · {formatMinutes(Number(row.planned_minutes))} previstas
                  </span>
                </td>
                <td className="px-2 py-3 text-right tabular-nums">
                  {row.concluded
                    ? "Concluído"
                    : formatMinutes(Number(row.missing_required_minutes))}
                </td>
                <td className="py-3 text-right">
                  <a
                    aria-label={`${reviewShortcuts[row.student_id]?.label ?? "Abrir ficha"} de ${row.war_name}`}
                    className="inline-flex min-h-11 items-center px-2 font-medium text-primary"
                    href={
                      reviewShortcuts[row.student_id]?.href ??
                      `/coordenacao/estagio?cadete=${row.student_id}#fichas`
                    }
                  >
                    {reviewShortcuts[row.student_id]?.label ?? "Abrir"}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p className="py-4 text-center text-sm text-muted-foreground">
          Nenhum cadete encontrado. Ajuste o nome, o número ou o filtro.
        </p>
      )}
    </section>
  );
}
