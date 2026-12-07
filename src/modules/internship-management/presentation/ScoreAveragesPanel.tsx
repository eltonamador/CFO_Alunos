"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { evaluationDate } from "../domain/evaluation";
import { ScoreCoverageSummary } from "./ScoreCoverageSummary";
import {
  scoreSortLabels,
  sortScoreStudents,
  type ScoreSort,
  type ScoreSortColumn,
} from "./scoreSorting";
import {
  scoreDisplay,
  scoreModalityLabels,
  withoutHistoricalCommon,
  type ScoreAverage,
  type ScoreAverages,
  type ScoreModality,
} from "../domain/scoring";

function SortHeading({
  column,
  sort,
  onSort,
}: {
  column: ScoreSortColumn;
  sort: ScoreSort;
  onSort: (column: ScoreSortColumn) => void;
}) {
  const active = sort.column === column;
  const nextDirection =
    active && sort.direction === "ascending"
      ? "decrescente"
      : active || column === "cadet"
        ? "crescente"
        : "decrescente";
  const Icon = active ? (sort.direction === "ascending" ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th
      scope="col"
      aria-sort={active ? sort.direction : undefined}
      className={`p-3 ${active ? "bg-primary/5" : ""}`}
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        aria-label={`Ordenar por ${scoreSortLabels[column]}, ordem ${nextDirection}`}
        className="flex min-h-11 items-center gap-2 rounded text-left hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {column === "cadet" ? "Cadete" : scoreSortLabels[column]}
        <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
      </button>
      {column === "overall" ? (
        <span className="block text-xs font-normal text-muted-foreground">
          Interna · não é nota final
        </span>
      ) : null}
    </th>
  );
}

function AverageCell({ value, overall = false }: { value: ScoreAverage; overall?: boolean }) {
  if (!value.count)
    return (
      <div className="text-sm text-muted-foreground">
        <span aria-label="Sem média">—</span>
        <p>Sem notas homologadas</p>
        {value.excludedCount > 0 ? <p>{value.excludedCount} fora da média</p> : null}
      </div>
    );
  return (
    <details className="min-w-36">
      <summary className="cursor-pointer">
        <strong className="text-lg">{scoreDisplay(value.average)}</strong>
        <span className="block text-xs text-muted-foreground">
          {value.count}{" "}
          {overall
            ? value.count === 1
              ? "serviço"
              : "serviços"
            : value.count === 1
              ? "avaliação"
              : "avaliações"}{" "}
          · ver composição
        </span>
        {value.historicalCommonCount > 0 ? (
          <span className="block text-xs">
            {value.historicalCommonCount} pelo bloco comum histórico
          </span>
        ) : null}
        {value.excludedCount > 0 ? (
          <span className="block text-xs text-amber-900 dark:text-amber-200">
            {value.excludedCount} fora da média
          </span>
        ) : null}
      </summary>
      <div className="mt-3 space-y-2 text-sm">
        {overall ? (
          <p className="font-medium">Média geral parcial interna · não é nota final.</p>
        ) : null}
        <p>
          {value.count} notas com peso igual. Média arredondada para duas casas ao final. Notas de
          origem preservadas conforme sua versão.
        </p>
        <p>{value.historicalCount} referências históricas internas.</p>
        <ul className="space-y-3">
          {value.members.map((m) => (
            <li key={m.conversionId} className="rounded border p-2">
              <p>
                {m.modality ? `${scoreModalityLabels[m.modality]} · ` : ""}
                {m.startsAt ? evaluationDate(m.startsAt) : "Data não informada"} ·{" "}
                <strong>{scoreDisplay(m.score)}</strong>
              </p>
              {m.historicalCommon ? (
                <p>Nota histórica calculada exclusivamente pelo bloco comum.</p>
              ) : null}
              <p className="text-xs">
                Revisão {m.revision} · decisão {m.reviewSequence}
              </p>
              <a
                className="text-primary underline"
                href={`/coordenacao/estagio/avaliacao/${m.assignmentId}`}
              >
                Abrir avaliação de origem
              </a>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

function ModalityAverageCell({ value }: { value: ScoreAverage }) {
  const comparison = withoutHistoricalCommon(value);
  const historicalOnly = value.count > 0 && comparison.count === 0;
  return (
    <div className="space-y-2">
      {historicalOnly ? (
        <p className="rounded border border-amber-500 bg-amber-50 p-2 text-xs font-semibold dark:bg-amber-950/30">
          Depende exclusivamente dos históricos
        </p>
      ) : null}
      <p className="text-xs font-medium">Média interna</p>
      <AverageCell value={value} />
      <div className="border-t pt-2 text-sm">
        <p className="text-xs font-medium">Sem exceções históricas</p>
        <p className="font-semibold">{scoreDisplay(comparison.average)}</p>
        <p className="text-xs text-muted-foreground">
          {comparison.count > 0
            ? `${comparison.count} ${comparison.count === 1 ? "avaliação" : "avaliações"}`
            : historicalOnly
              ? "Sem notas fora da exceção"
              : "Sem notas homologadas"}
        </p>
      </div>
    </div>
  );
}

export function ScoreAveragesPanel({
  data,
  calculatedAt,
}: {
  data: ScoreAverages;
  calculatedAt: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ScoreSort>({ column: "cadet", direction: "ascending" });
  const [refreshing, startTransition] = useTransition();
  const visible = sortScoreStudents(
    data.students.filter((s) =>
      `${s.studentNumber ?? ""} ${s.warName ?? ""}`
        .toLocaleLowerCase("pt-BR")
        .includes(search.trim().toLocaleLowerCase("pt-BR")),
    ),
    sort,
  );
  const modalities = Object.keys(scoreModalityLabels) as ScoreModality[];
  function changeColumn(column: ScoreSortColumn) {
    setSort({ column, direction: column === "cadet" ? "ascending" : "descending" });
  }
  function toggleColumn(column: ScoreSortColumn) {
    setSort((previous) => ({
      column,
      direction:
        previous.column === column
          ? previous.direction === "ascending"
            ? "descending"
            : "ascending"
          : column === "cadet"
            ? "ascending"
            : "descending",
    }));
  }
  const orderDescription = `${scoreSortLabels[sort.column]}: ${sort.direction === "ascending" ? "menor para maior" : "maior para menor"}`;
  return (
    <section
      className="space-y-4 rounded-lg border bg-card p-4"
      aria-labelledby="score-averages-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="score-averages-title" className="text-xl font-semibold">
          Médias internas por cadete e modalidade
        </h2>
        <Button
          type="button"
          disabled={refreshing}
          onClick={() => startTransition(() => router.refresh())}
        >
          {refreshing ? "Atualizando…" : "Atualizar médias"}
        </Button>
      </div>
      <p className="text-sm">
        Média simples das notas internas homologadas em cada modalidade. Cada avaliação tem o mesmo
        peso. Registros revogados, em revisão ou com a origem alterada ficam fora do cálculo.
      </p>
      <p className="rounded-md border p-3 text-sm">
        <strong>Média geral parcial interna:</strong> soma das notas homologadas de USB, AR e praia
        dividida pela quantidade de serviços avaliados. Cada serviço tem peso 1, independentemente
        da modalidade ou duração. Indicador de acompanhamento definido pela Coordenação; não é nota
        final nem gera efeito acadêmico automático.
      </p>
      <p className="text-sm">
        As exceções históricas usam a nota do bloco comum já homologada e são identificadas na
        composição. Cada modalidade mostra também a média sem essas exceções. Referências históricas
        calculadas pelos dois blocos continuam incluídas nesse recorte. A média geral parcial mantém
        todas as notas internas. Consulta exclusiva da Coordenação, sem efeito acadêmico automático.
      </p>
      <p>
        {data.students.length} cadetes com registros · {data.includedCount} notas incluídas ·{" "}
        {data.excludedCount} registros fora das médias
      </p>
      <ScoreCoverageSummary data={data} />
      <div className="rounded-md border bg-muted/30 p-3">
        <div className="grid items-end gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_auto]">
          <label className="block text-sm">
            Filtrar médias por cadete
            <input
              className="mt-1 block min-h-11 w-full rounded-md border bg-background p-2"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            Ordenar médias por
            <select
              className="mt-1 block min-h-11 w-full rounded-md border bg-background p-2"
              value={sort.column}
              onChange={(e) => changeColumn(e.target.value as ScoreSortColumn)}
            >
              {Object.entries(scoreSortLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Sentido da ordenação das médias"
          >
            <Button
              type="button"
              variant={sort.direction === "ascending" ? "default" : "outline"}
              aria-pressed={sort.direction === "ascending"}
              onClick={() => setSort((previous) => ({ ...previous, direction: "ascending" }))}
            >
              <ArrowUp aria-hidden="true" className="h-4 w-4" /> Menor → maior
            </Button>
            <Button
              type="button"
              variant={sort.direction === "descending" ? "default" : "outline"}
              aria-pressed={sort.direction === "descending"}
              onClick={() => setSort((previous) => ({ ...previous, direction: "descending" }))}
            >
              <ArrowDown aria-hidden="true" className="h-4 w-4" /> Maior → menor
            </Button>
          </div>
        </div>
        <p className="mt-2 text-sm" role="status">
          {visible.length} de {data.students.length} cadetes · {orderDescription}.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Clique também no título de uma coluna para inverter a ordem. A ordenação usa a média
          interna homologada; cadetes sem média ficam ao final. Empates seguem o número do cadete.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <caption className="sr-only">
            Médias internas por modalidade e média geral parcial. {orderDescription}. Sem nota
            final.
          </caption>
          <thead>
            <tr>
              <SortHeading column="cadet" sort={sort} onSort={toggleColumn} />
              {modalities.map((m) => (
                <SortHeading key={m} column={m} sort={sort} onSort={toggleColumn} />
              ))}
              <SortHeading column="overall" sort={sort} onSort={toggleColumn} />
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => (
              <tr key={s.studentId} className="border-t align-top">
                <th scope="row" className="p-3 font-semibold">
                  {s.studentNumber?.padStart(2, "0") ?? "—"} ·{" "}
                  {s.warName ?? "Cadete sem nome informado"}
                </th>
                {modalities.map((m) => (
                  <td key={m} className={`p-3 ${sort.column === m ? "bg-primary/5" : ""}`}>
                    <ModalityAverageCell value={s.modalities[m]} />
                  </td>
                ))}
                <td className={`p-3 ${sort.column === "overall" ? "bg-primary/5" : "bg-muted/30"}`}>
                  <AverageCell value={s.overall} overall />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length ? <p>Nenhum cadete neste filtro.</p> : null}
      {data.excluded.length > 0 ? (
        <details>
          <summary className="cursor-pointer font-semibold">
            Registros fora das médias ({data.excludedCount})
          </summary>
          <ul className="mt-2 space-y-2 text-sm">
            {data.excluded.map((e) => (
              <li key={e.conversionId}>
                {e.studentNumber ?? "—"} · {e.warName ?? "Cadete"} ·{" "}
                {scoreModalityLabels[e.modality as ScoreModality] ?? "Modalidade não identificada"}:{" "}
                {e.reason}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Consulta de {evaluationDate(calculatedAt)}. Novas homologações e revisões são consideradas
        ao atualizar esta tela. Ausência de nota não equivale a zero.
      </p>
    </section>
  );
}
