"use client";

import { useState } from "react";
import type { MonitoringSnapshot } from "../domain/monitoring";
import { formatMinutes } from "../domain/workload";

type SavedRow = {
  studentId: string;
  officialMinutes: number;
  pendingMinutes: number;
  futureMinutes: number;
  weekendCount: number;
  weekendMinutes: number;
};
type SavedSnapshot = {
  version: 1;
  asOf: string;
  programId: string;
  programName: string;
  endsOn: string;
  rows: SavedRow[];
};

function savedFromCurrent(snapshot: MonitoringSnapshot): SavedSnapshot {
  return {
    version: 1, asOf: snapshot.asOf, programId: snapshot.programId, programName: snapshot.programName,
    endsOn: snapshot.endsOn,
    rows: snapshot.rows.map((row) => ({
      studentId: row.studentId, officialMinutes: row.officialMinutes,
      pendingMinutes: row.pendingMinutes, futureMinutes: row.futureMinutes,
      weekendCount: row.weekendCount, weekendMinutes: row.weekendMinutes,
    })),
  };
}

function parseSaved(value: unknown, current: MonitoringSnapshot): SavedSnapshot {
  if (!value || typeof value !== "object") throw new Error("Arquivo inválido.");
  const item = value as Partial<SavedSnapshot>;
  if (item.version !== 1 || item.programId !== current.programId ||
    item.programName !== current.programName || item.endsOn !== current.endsOn ||
    !item.asOf || !Number.isFinite(Date.parse(item.asOf)) ||
    Date.parse(item.asOf) > Date.parse(current.asOf) || !Array.isArray(item.rows) ||
    item.rows.length !== current.rows.length)
    throw new Error("O retrato deve ser anterior e pertencer ao mesmo programa.");
  const ids = new Set(current.rows.map((row) => row.studentId));
  const seen = new Set<string>();
  for (const row of item.rows) {
    if (!row || typeof row.studentId !== "string" || !ids.has(row.studentId) || seen.has(row.studentId) ||
      ![row.officialMinutes, row.pendingMinutes, row.futureMinutes, row.weekendCount, row.weekendMinutes]
        .every((n) => Number.isSafeInteger(n) && n >= 0))
      throw new Error("O arquivo não contém um retrato válido dos cadetes atuais.");
    seen.add(row.studentId);
  }
  return item as SavedSnapshot;
}

function change(value: number) {
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${formatMinutes(Math.abs(rounded))}`;
}

export function MonitoringComparison({ snapshot }: { snapshot: MonitoringSnapshot }) {
  const [previous, setPrevious] = useState<SavedSnapshot | null>(null);
  const [error, setError] = useState("");
  function download() {
    const blob = new Blob([JSON.stringify(savedFromCurrent(snapshot), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `estagio-retrato-${snapshot.asOf.slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importFile(file: File | undefined) {
    setError("");
    if (!file) return;
    if (file.size > 1_000_000) { setError("Arquivo grande demais para um retrato."); return; }
    try {
      const parsed = parseSaved(JSON.parse(await file.text()), snapshot);
      setPrevious(parsed);
    } catch (cause) {
      setPrevious(null);
      setError(cause instanceof Error ? cause.message : "Arquivo inválido.");
    }
  }
  const previousById = new Map(previous?.rows.map((row) => [row.studentId, row]));
  const officialDifference = previous
    ? snapshot.rows.reduce((sum, row) => sum + row.officialMinutes - previousById.get(row.studentId)!.officialMinutes, 0)
    : 0;
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="text-xl font-semibold">Comparar com uma conferência anterior</h2>
      <p className="text-sm text-muted-foreground">Salve o retrato de hoje e abra-o aqui numa próxima semana. O arquivo contém números por cadete e deve ficar sob guarda da Coordenação. A comparação usa o estado atual do sistema.</p>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <button type="button" className="min-h-11 rounded-lg border px-4 font-semibold text-primary" onClick={download}>
          Salvar retrato de hoje
        </button>
        <label className="font-medium">Abrir retrato anterior
          <input className="mt-1 block max-w-full text-sm" type="file" accept="application/json,.json"
            onChange={(event) => void importFile(event.target.files?.[0])} />
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {previous && <div className="space-y-3">
        <p className="text-sm">Retrato anterior: {new Intl.DateTimeFormat("pt-BR", { timeZone: snapshot.timezone, dateStyle: "short", timeStyle: "short" }).format(new Date(previous.asOf))} · variação de horas homologadas na turma: <strong>{change(officialDifference)}</strong>.</p>
        <div className="max-h-80 overflow-auto rounded-lg border">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="sticky top-0 bg-card text-xs"><tr>
              <th className="p-2">Cadete</th><th className="p-2">Homologadas antes</th>
              <th className="p-2">Agora</th><th className="p-2">Variação</th>
              <th className="p-2">Variação pendente</th><th className="p-2">Variação futura</th>
              <th className="p-2">Fins de semana antes → agora</th>
            </tr></thead>
            <tbody className="divide-y">{snapshot.rows.map((row) => {
              const old = previousById.get(row.studentId)!;
              return <tr key={row.studentId}>
                <td className="p-2">{String(row.studentNumber ?? "").padStart(2, "0")} · {row.warName}</td>
                <td className="p-2">{formatMinutes(old.officialMinutes)}</td>
                <td className="p-2">{formatMinutes(row.officialMinutes)}</td>
                <td className="p-2">{change(row.officialMinutes - old.officialMinutes)}</td>
                <td className="p-2">{change(row.pendingMinutes - old.pendingMinutes)}</td>
                <td className="p-2">{change(row.futureMinutes - old.futureMinutes)}</td>
                <td className="p-2">{old.weekendCount} → {row.weekendCount}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      </div>}
    </section>
  );
}
