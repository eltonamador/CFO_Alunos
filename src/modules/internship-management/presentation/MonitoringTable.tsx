"use client";

import { useMemo, useState } from "react";
import type { MonitoringRow } from "../domain/monitoring";
import { formatMinutes } from "../domain/workload";

function hours(value: number) {
  return formatMinutes(Math.round(value));
}
function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function scenario(row: MonitoringRow) {
  if (row.forecastStatus === "concluded") return "Mínimo cumprido";
  if (row.forecastStatus === "insufficient") return "Amostra insuficiente";
  if (row.forecastStatus === "no_pace") return "Sem ritmo recente";
  return `${row.scenarioEarliestDate} a ${row.scenarioLatestDate}`;
}

export function MonitoringTable({ rows, endsOn }: { rows: MonitoringRow[]; endsOn: string }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("todos");
  const [sort, setSort] = useState("numero");
  const visible = useMemo(() => rows.filter((row) => {
    if (search.trim() && !normalize(`${row.studentNumber} ${row.warName}`).includes(normalize(search.trim())))
      return false;
    if (filter === "pendencias") return row.pendingAssignments > 0;
    if (filter === "sem_escala") return row.futureAssignments === 0 && row.missingRequiredMinutes > 0;
    if (filter === "carga") return row.observedWeeklyMinutes !== null &&
      row.neededWeeklyMinutes > row.observedWeeklyMinutes;
    if (filter === "descanso") return row.shortRests > 0 || row.overlappingServices > 0 || row.minimumRestMinutes === 1440;
    if (filter === "fds") return row.weekendStreak >= 3;
    if (filter === "prazo") return row.forecastStatus === "estimated" &&
      Boolean(row.scenarioLatestDate && row.scenarioLatestDate > endsOn);
    return true;
  }).sort((a, b) => {
    if (sort === "necessidade") return b.neededWeeklyMinutes - a.neededWeeklyMinutes;
    if (sort === "fds") return b.weekendMinutes - a.weekendMinutes;
    if (sort === "homologadas") return a.officialMinutes - b.officialMinutes;
    return (a.studentNumber ?? Infinity) - (b.studentNumber ?? Infinity);
  }), [rows, search, filter, sort, endsOn]);
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <div>
        <h2 className="text-xl font-semibold">Cadetes</h2>
        <p className="text-sm text-muted-foreground">Horas oficiais, compromisso publicado e descanso conhecido.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="text-sm">Buscar cadete
          <input className="mt-1 h-11 w-full rounded-lg border bg-background px-3" type="search"
            value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label className="text-sm">Filtrar
          <select className="mt-1 h-11 w-full rounded-lg border bg-background px-3" value={filter}
            onChange={(event) => setFilter(event.target.value)}>
            <option value="todos">Todos</option>
            <option value="pendencias">Homologação pendente</option>
            <option value="sem_escala">Sem próximo estágio publicado</option>
            <option value="carga">Ritmo atual abaixo do necessário</option>
            <option value="descanso">Descanso no piso ou conflito</option>
            <option value="fds">Três fins de semana seguidos</option>
            <option value="prazo">Cenário ultrapassa o prazo</option>
          </select>
        </label>
        <label className="text-sm">Ordenar
          <select className="mt-1 h-11 w-full rounded-lg border bg-background px-3" value={sort}
            onChange={(event) => setSort(event.target.value)}>
            <option value="numero">Número</option>
            <option value="necessidade">Maior necessidade semanal</option>
            <option value="homologadas">Menos horas homologadas</option>
            <option value="fds">Mais horas em fim de semana</option>
          </select>
        </label>
      </div>
      <p role="status" className="text-xs text-muted-foreground">{visible.length} cadetes encontrados.</p>
      <div className="overflow-x-auto">
        <table className="min-w-[1100px] w-full text-left text-sm">
          <thead className="border-b text-xs text-muted-foreground">
            <tr>
              <th className="p-2">Cadete</th><th className="p-2">Homologadas</th>
              <th className="p-2">Pendentes</th><th className="p-2">Futuras</th>
              <th className="p-2">Faltam 250 h / meta</th><th className="p-2">Observado / necessário por semana</th>
              <th className="p-2">Cenário de término</th><th className="p-2">Fins de semana</th>
              <th className="p-2">Descanso mínimo / 24 h exatas</th><th className="p-2">Detalhes</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visible.map((row) => (
              <tr key={row.studentId}>
                <td className="p-2 font-semibold">{String(row.studentNumber ?? "").padStart(2, "0")} · {row.warName}</td>
                <td className="p-2 tabular-nums">{hours(row.officialMinutes)}</td>
                <td className="p-2 tabular-nums">{hours(row.pendingMinutes)}{row.pendingAssignments > 0 ? ` · ${row.pendingAssignments} ficha(s)` : ""}</td>
                <td className="p-2 tabular-nums">{hours(row.futureMinutes)}</td>
                <td className="p-2 tabular-nums">{hours(row.missingRequiredMinutes)} / {hours(row.missingTargetMinutes)}</td>
                <td className="p-2 tabular-nums">{row.observedWeeklyMinutes === null ? "amostra insuficiente" : hours(row.observedWeeklyMinutes)} / {hours(row.neededWeeklyMinutes)}</td>
                <td className="p-2">{scenario(row)}</td>
                <td className="p-2 tabular-nums">{row.weekendCount} · {hours(row.weekendMinutes)} · seq. {row.weekendStreak}{row.unknownDutyDays ? ` · ${row.unknownDutyDays} dia(s) sem horário` : ""}</td>
                <td className="p-2 tabular-nums">{row.minimumRestMinutes === null ? "—" : hours(row.minimumRestMinutes)}
                  {` / ${row.exact24HourRests}`}
                  {row.shortRests > 0 || row.overlappingServices > 0 || row.maximumExactRestIn28Days > 3 ? " · conferir" : ""}
                </td>
                <td className="p-2"><a className="text-primary underline" href={`/coordenacao/estagio/agenda?cadete=${row.studentId}`}>Escala</a>
                  <span className="px-1">·</span>
                  <a className="text-primary underline" href={`/coordenacao/estagio?cadete=${row.studentId}#fichas`}>Fichas</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && <p className="text-sm text-muted-foreground">Nenhum cadete corresponde ao filtro.</p>}
    </section>
  );
}
