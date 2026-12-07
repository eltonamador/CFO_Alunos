"use client";
import { sortScoreRecords, type RecordScoreOrder } from "./scoreSorting";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import {
  evaluationCriteria,
  evaluationTechnicalCriteria,
  evaluationDate,
} from "../domain/evaluation";
import {
  internalRecordScore,
  scoreDisplay,
  scoreState,
  scoreApplicabilityLabels,
  type ScoreBlock,
  type ScoreConversion,
  type ScorePreview,
  type ScoreResult,
  type ScoreAutomationPreview,
  type ScoreWorkspaceData,
} from "../domain/scoring";
import {
  simulateScores,
  processScores,
  reviewScore,
  recalculateScore,
  reviewInternalScore,
} from "./scoringActions";

import { ScoreAveragesPanel } from "./ScoreAveragesPanel";
import { ScoreAutomationPanel } from "./ScoreAutomationPanel";
import { HistoricalScorePanel } from "./HistoricalScorePanel";

const titles: Record<string, string> = Object.fromEntries(
  [...evaluationCriteria, ...Object.values(evaluationTechnicalCriteria).flat()].map((c) => [
    c.key,
    c.title,
  ]),
);
const answers: Record<string, string> = {
  acima: "A · Acima do esperado",
  esperado: "E · Atende ao esperado",
  reforco: "R · Necessita de reforço",
  insuficiente: "I · Insuficiente",
  nao_observado: "N · Não observado",
};
const field = "mt-1 block min-h-11 w-full rounded-md border bg-background p-2";
function Block({ title, block }: { title: string; block: ScoreBlock }) {
  return (
    <section className="space-y-2">
      <h4 className="font-semibold">{title}</h4>
      <p>
        {block.observed}/{block.applicable} observados ·{" "}
        {block.coverage === null ? "—" : `${Math.round(block.coverage * 100)}%`} ·{" "}
        {block.notObserved} N · {block.missing} vazios
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th className="p-2">Critério da ficha</th>
              <th className="p-2">Resposta original</th>
              <th className="p-2">Pontos</th>
            </tr>
          </thead>
          <tbody>
            {block.criteria.map((c) => (
              <tr key={c.key} className="border-t">
                <td className="p-2">{titles[c.key] ?? c.key}</td>
                <td className="p-2">
                  {c.state === "vazio"
                    ? "Vazio"
                    : (answers[String(c.answer)] ?? JSON.stringify(c.answer))}
                </td>
                <td className="p-2">{scoreDisplay(c.points)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {block.extraKeys.length > 0 ? (
        <p role="status">Campos não reconhecidos: {block.extraKeys.join(", ")}</p>
      ) : null}
    </section>
  );
}
function Memory({ result }: { result: ScoreResult }) {
  return (
    <div className="space-y-4">
      <p>
        Comum: <strong>{scoreDisplay(result.commonScore)}</strong> · Técnica:{" "}
        <strong>{scoreDisplay(result.technicalScore)}</strong> · Plantão:{" "}
        <strong>{scoreDisplay(result.shiftScore)}</strong>
      </p>
      {result.historicalException ? (
        <div className="space-y-1 rounded border border-amber-600 p-3 text-sm">
          <p className="font-semibold">{result.historicalException.label}</p>
          <p>
            Nota interna do registro: <strong>{scoreDisplay(result.recordScore ?? null)}</strong> ·
            Bloco comum com peso de 100%.
          </p>
          <p>
            Os dois critérios técnicos permanecem N. A regra regular de 40%/60% não produz nota
            válida neste caso.
          </p>
          <p>
            Exceção autorizada para este histórico, não prevista no Anexo IV. O aproveitamento
            oficial depende de formalização.
          </p>
        </div>
      ) : null}
      {result.reasons.length > 0 ? (
        <ul className="list-disc pl-5 text-amber-900 dark:text-amber-200">
          {result.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : null}
      <Block title="Bloco comum" block={result.common} />
      <Block title="Bloco técnico" block={result.technical} />
      <p className="text-xs text-muted-foreground">
        Ficha v{result.formVersion ?? "não identificada"} · Cálculo {result.calculationVersion} ·
        Sem efeito acadêmico automático
      </p>
    </div>
  );
}
function ReviewForm({ row }: { row: ScoreConversion }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  const last = row.reviews[0];
  async function run(form: FormData, recalculate = false, simple = false) {
    setMessage("");
    setBusy(true);
    try {
      const response = await (recalculate
        ? recalculateScore(form)
        : simple
          ? reviewInternalScore(form)
          : reviewScore(form));
      if ("error" in response) {
        setMessage(response.error);
        return;
      }
      setMessage("Registro salvo no histórico.");
      router.refresh();
    } catch {
      setMessage("Não foi possível concluir. Atualize a página e tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  if (row.superseded) return null;
  return (
    <details className="space-y-4 rounded border p-3">
      <summary className="cursor-pointer font-semibold">Revisão por exceção</summary>
      <p className="text-sm">
        Registre o questionamento ou a correção e a providência adotada. O histórico e os conceitos
        originais são preservados.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(new FormData(e.currentTarget), false, true);
        }}
        className="space-y-3"
      >
        <input type="hidden" name="id" value={row.id} />
        <input type="hidden" name="expected" value={last?.sequence ?? 0} />
        <label className="block text-sm">
          Providência
          <select
            name="decision"
            className={field}
            defaultValue={last?.decision === "desfeita" ? "restaurada" : "pendente"}
          >
            {last?.decision === "desfeita" ? (
              <option value="restaurada">Restaurar conversão / revalidar se compatível</option>
            ) : (
              <>
                <option value="pendente">Colocar em revisão</option>
                <option
                  value="conferida"
                  disabled={row.result.status !== "calculada" || row.sourceChanged}
                >
                  Revalidar internamente
                </option>
                <option value="desfeita">Revogar somente a conversão</option>
              </>
            )}
          </select>
        </label>
        <label className="block text-sm">
          Motivo ou questionamento
          <textarea name="reason" className={field} required minLength={5} maxLength={2000} />
        </label>
        <Button type="submit" disabled={busy}>
          {busy ? "Salvando…" : "Registrar revisão"}
        </Button>
      </form>
      <details>
        <summary className="cursor-pointer text-sm font-semibold">
          Alterar enquadramento ou fundamento
        </summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run(f);
          }}
          className="grid gap-3 rounded-md border p-3 sm:grid-cols-2"
        >
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="expected" value={last?.sequence ?? 0} />
          <label className="text-sm">
            Decisão
            <select name="decision" className={field} defaultValue="pendente">
              <option value="pendente">Registrar pendência / correção de enquadramento</option>
              <option
                value="conferida"
                disabled={
                  row.result.status !== "calculada" ||
                  row.sourceChanged ||
                  last?.decision === "desfeita"
                }
              >
                Conferir internamente
              </option>
              <option value="desfeita">Desfazer somente a conversão</option>
              <option value="restaurada">Restaurar conversão desfeita</option>
            </select>
          </label>
          <label className="text-sm">
            Aplicação
            <select
              name="applicability"
              className={field}
              defaultValue={last?.applicability ?? row.initialApplicability}
            >
              {Object.entries(scoreApplicabilityLabels)
                .filter(([v]) => !row.result.historicalException || v === "historica")
                .map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
            </select>
          </label>
          <label className="text-sm">
            Vigência comprovada (somente se regra vigente)
            {row.result.historicalException ? (
              <input type="hidden" name="effectiveFrom" value="" />
            ) : null}
            <input
              type="date"
              name="effectiveFrom"
              disabled={Boolean(row.result.historicalException)}
              className={field}
              defaultValue={last?.effective_from?.slice(0, 10) ?? ""}
            />
          </label>
          <label className="text-sm">
            Ato ou fundamento da aplicação
            <input
              name="evidence"
              className={field}
              required
              minLength={5}
              maxLength={2000}
              defaultValue={last?.evidence ?? row.batchReason}
            />
          </label>
          <label className="text-sm sm:col-span-2">
            Motivo da conferência ou correção
            <textarea name="reason" className={field} required minLength={5} maxLength={2000} />
          </label>
          <Button type="submit" disabled={busy}>
            {busy ? "Salvando…" : "Registrar decisão"}
          </Button>
        </form>
      </details>
      {row.sourceChanged ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run(f, true);
          }}
          className="space-y-2 rounded-md border border-amber-600 p-3"
        >
          <input type="hidden" name="id" value={row.id} />
          <p>
            A origem mudou. O recálculo cria outra revisão e preserva este resultado e suas
            decisões.
          </p>
          <label className="text-sm">
            Justificativa do recálculo
            <textarea name="reason" className={field} required minLength={5} maxLength={2000} />
          </label>
          <Button type="submit" disabled={busy}>
            Recalcular em nova revisão
          </Button>
        </form>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
    </details>
  );
}
export function ScoreWorkspace({
  data,
  automation,
}: {
  data: ScoreWorkspaceData;
  automation: ScoreAutomationPreview | null;
}) {
  const { rows } = data;
  const [preview, setPreview] = useState<ScorePreview>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("todas");
  const [order, setOrder] = useState<RecordScoreOrder>("current");
  const router = useRouter();
  const current = rows.filter((r) => !r.superseded);
  const visible = sortScoreRecords(
    rows.filter(
      (r) =>
        (filter === "historico" || !r.superseded) &&
        (filter !== "pendentes" || scoreState(r).includes("Pendente")) &&
        `${r.source.context.war_name} ${r.source.context.student_number} ${r.source.context.activity_name}`
          .toLocaleLowerCase("pt-BR")
          .includes(search.toLocaleLowerCase("pt-BR")),
    ),
    order,
  );
  async function simulate() {
    setBusy(true);
    setMessage("");
    setPreview(undefined);
    try {
      const r = await simulateScores();
      if ("error" in r) setMessage(r.error);
      else setPreview(r.preview);
    } catch {
      setMessage("Não foi possível simular. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  async function process(form: FormData) {
    setBusy(true);
    setMessage("");
    try {
      const r = await processScores(form);
      if ("error" in r) {
        setMessage(r.error);
        setPreview(undefined);
      } else {
        setMessage(
          r.summary.repeated
            ? "Lote já processado; nenhum registro duplicado."
            : `${r.summary.inserted} registros internos: ${r.summary.calculated} notas de plantão calculadas e ${r.summary.pending} pendências.`,
        );
        setPreview(undefined);
        router.refresh();
      }
    } catch {
      setMessage("Não foi possível confirmar o resultado. Simule novamente antes de repetir.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <ScoreAveragesPanel data={data.averages} calculatedAt={data.calculatedAt} />
      <ScoreAutomationPanel state={automation} />
      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer font-semibold">
          Simulações e conversões anteriores
        </summary>
        <section className="space-y-3 rounded-lg border bg-card p-4">
          <h2 className="text-xl font-semibold">Converter avaliações anteriores</h2>
          <p className="text-sm">
            Simule para conferir as avaliações ainda não processadas. Convites sem resposta são
            excluídos. Conversões existentes, inclusive desfeitas, não são sobrescritas.
          </p>
          <Button disabled={busy} onClick={() => void simulate()}>
            {busy ? "Aguarde…" : "Simular conversão"}
          </Button>
          {preview ? (
            <div className="space-y-3">
              <p role="status">
                Simulação: {preview.rows.length} avaliações ·{" "}
                {preview.rows.filter((r) => r.result.status === "calculada").length} calculáveis ·{" "}
                {preview.rows.filter((r) => r.result.status === "pendente").length} pendentes ·{" "}
                {preview.ignoredInvites} convites sem resposta excluídos.
              </p>
              <details>
                <summary className="cursor-pointer font-semibold">
                  Conferir a memória da simulação
                </summary>
                <div className="mt-3 space-y-3">
                  {preview.rows.map((r) => (
                    <details key={r.evaluationId} className="rounded border p-3">
                      <summary className="cursor-pointer">
                        {r.source.context.student_number} · {r.source.context.war_name} ·{" "}
                        {r.source.context.activity_name} ·{" "}
                        {evaluationDate(r.source.context.starts_at)} ·{" "}
                        {scoreDisplay(r.result.shiftScore)}
                      </summary>
                      <div className="mt-3">
                        <Memory result={r.result} />
                      </div>
                    </details>
                  ))}
                </div>
              </details>
              {preview.rows.length > 0 ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void process(new FormData(e.currentTarget));
                  }}
                  className="space-y-3"
                >
                  <input type="hidden" name="hash" value={preview.previewHash} />
                  <label className="block text-sm">
                    Aplicação deste lote
                    <select name="applicability" className={field} defaultValue="historica">
                      <option value="historica">
                        Referência histórica interna — regra não vigorava nas avaliações
                      </option>
                      <option value="nao_confirmada">Pendente de confirmação da aplicação</option>
                    </select>
                  </label>
                  <label className="block text-sm">
                    Fundamento do processamento
                    <textarea
                      name="reason"
                      className={field}
                      required
                      minLength={5}
                      maxLength={2000}
                      defaultValue="Coordenação autorizou aplicar os parâmetros do Pacote 1 às avaliações anteriores; a pontuação não vigorava quando foram preenchidas. Conversão histórica interna, sujeita a conferência, sem inclusão automática na nota oficial."
                    />
                  </label>
                  <Button type="submit" disabled={busy}>
                    Processar esta simulação
                  </Button>
                </form>
              ) : null}
            </div>
          ) : null}
          {message ? <p role="status">{message}</p> : null}
        </section>
        <HistoricalScorePanel />
      </details>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Resultados internos</h2>
        <p>
          {current.length} avaliações registradas ·{" "}
          {
            current.filter(
              (r) =>
                r.result.status === "calculada" &&
                !r.sourceChanged &&
                r.reviews[0]?.decision !== "desfeita",
            ).length
          }{" "}
          com nota interna · {current.filter((r) => scoreState(r).startsWith("Homologada")).length}{" "}
          homologadas internamente ·{" "}
          {current.filter((r) => scoreState(r).includes("Pendente")).length} pendentes ·{" "}
          {
            current.filter(
              (r) => (r.reviews[0]?.applicability ?? r.initialApplicability) === "historica",
            ).length
          }{" "}
          referências históricas ·{" "}
          {
            current.filter(
              (r) =>
                r.result.historicalException &&
                !r.sourceChanged &&
                r.reviews[0]?.decision !== "desfeita",
            ).length
          }{" "}
          exceções pelo bloco comum
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm">
            Buscar cadete ou modalidade
            <input className={field} value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label className="text-sm">
            Exibir
            <select className={field} value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="todas">Revisões atuais</option>
              <option value="pendentes">Pendências</option>
              <option value="historico">Todas as revisões</option>
            </select>
          </label>
          <label className="text-sm">
            Ordenar notas individuais
            <select
              className={field}
              value={order}
              onChange={(e) => setOrder(e.target.value as RecordScoreOrder)}
            >
              <option value="current">Ordem original dos registros</option>
              <option value="ascending">Menor nota primeiro</option>
              <option value="descending">Maior nota primeiro</option>
            </select>
          </label>
        </div>
        {order !== "current" ? (
          <p className="text-sm text-muted-foreground" role="status">
            Ordenação pela nota interna do registro. Registros sem nota ficam ao final; a situação
            de cada avaliação permanece indicada.
          </p>
        ) : null}
        <div className="space-y-3">
          {visible.map((row) => (
            <details key={row.id} className="rounded-lg border bg-card p-4">
              <summary className="cursor-pointer space-y-1">
                <span className="font-semibold">
                  {String(row.source.context.student_number).padStart(2, "0")} ·{" "}
                  {row.source.context.war_name} · {row.source.context.activity_name}
                </span>
                <span className="block text-sm">
                  {evaluationDate(row.source.context.starts_at)} · Nota interna do registro:{" "}
                  {scoreDisplay(internalRecordScore(row.result))} · {scoreState(row)}
                </span>
                {row.result.historicalException ? (
                  <span className="block text-sm font-medium">
                    {row.result.historicalException.label}
                  </span>
                ) : null}
                <span className="block text-sm text-muted-foreground">
                  {
                    scoreApplicabilityLabels[
                      row.reviews[0]?.applicability ?? row.initialApplicability
                    ]
                  }{" "}
                  · Revisão {row.revision}
                </span>
              </summary>
              <div className="mt-4 space-y-4">
                <a
                  className="font-semibold text-primary underline"
                  href={`/coordenacao/estagio/avaliacao/${row.assignmentId}`}
                >
                  Abrir avaliação de origem
                </a>
                <p className="text-sm">
                  Avaliador: {row.source.evaluator_name ?? "Não informado"} · Resposta:{" "}
                  {row.source.submitted_at ? evaluationDate(row.source.submitted_at) : "Sem data"}
                </p>
                <Memory result={row.result} />
                <div className="break-all text-xs text-muted-foreground">
                  Avaliação: {row.evaluationId} · Conversão: {row.id} · Lote: {row.batchId}
                  <br />
                  Criada em {evaluationDate(row.createdAt)} · Autor: {row.createdBy}
                </div>
                <p className="text-sm">Fundamento inicial: {row.batchReason}</p>
                <ReviewForm row={row} />
                <details>
                  <summary className="cursor-pointer font-semibold">
                    Histórico de conferências e correções ({row.reviews.length})
                  </summary>
                  <div className="mt-3 space-y-3">
                    {row.reviews.map((r) => (
                      <article key={r.id} className="rounded border p-3 text-sm">
                        <p>
                          {evaluationDate(r.created_at)} · {r.decision} ·{" "}
                          {scoreApplicabilityLabels[r.applicability]}
                        </p>
                        <p>
                          {r.origin === "automatica"
                            ? "Automação autorizada pela Coordenação"
                            : "Decisão da Coordenação"}
                        </p>
                        <p>{r.reason}</p>
                        <p>Fundamento: {r.evidence}</p>
                        {r.effective_from ? (
                          <p>Vigência comprovada: {evaluationDate(r.effective_from)}</p>
                        ) : null}
                        <p className="break-all text-xs">
                          {r.origin === "automatica" ? "Autorizada por" : "Autor"}: {r.created_by}
                        </p>
                      </article>
                    ))}
                  </div>
                </details>
              </div>
            </details>
          ))}
        </div>
        {!visible.length ? <p>Nenhuma conversão neste filtro.</p> : null}
      </section>
    </div>
  );
}
