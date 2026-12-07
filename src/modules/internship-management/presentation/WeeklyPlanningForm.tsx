"use client";
import { RotationSummary } from "./RotationSummary";
import { ModalityCoverageSummary } from "./ModalityCoverageSummary";
import { CandidateAvailability } from "./CandidateAvailability";
import { GeneralPreviewSummary } from "./GeneralPreviewSummary";
import { planningRangeError, restrictPlanningRange } from "../domain/planningDateRange";
import { swapDraftPosts } from "../domain/draftPostSwap";
import { useMemo, useRef, useState } from "react";
import { ScalePdfLinks } from "./ScalePdfPanel";
import { Button } from "@/components/ui/Button";
import { addDays, calendarDay } from "../domain/rotation";
import { planWeekWithAlternatives, type WeeklyContext } from "../domain/weeklyPlanning";
import { preparedGbmLinks, selectPreparedWeek, type PreparedWeekSlot } from "../domain/preparedWeek";
import { proposedCreditMinutes } from "../domain/planningCredit";
import { formatMinutes, minutesBetween } from "../domain/workload";
import { previewInternshipWeek, publishInternshipWeek } from "./weeklyActions";
import { internshipUniforms, type InternshipUniformCode } from "../domain/uniforms";

const field = "h-11 w-full rounded-md border border-input bg-background px-3";
const generalTemplateCodes = [
  "DU-AR-12",
  "DU-USB-12",
  "SAB-AR-24",
  "SAB-USB-M12",
  "SAB-USB-T12",
  "DOM-AR-24",
  "DOM-USB-D12",
  "DOM-USB-N12",
];
const supplementalPreparedTemplateCodes = ["DOM-AR-24", "DOM-USB-N12"];
type Props = {
  program: { id: string; starts_on: string; ends_on: string };
  sites: { id: string; name: string }[];
  templates: { code: string; name: string; start_weekdays?: number[] }[];
  serviceType?: "gbm" | "praia" | "geral";
  preparedSlots?: PreparedWeekSlot[];
  preparedLoadFailed?: boolean;
  initialPeriod?: "dia" | "semana" | "intervalo";
};
function monday(day: string) {
  const dow = new Date(`${day}T12:00:00Z`).getUTCDay() || 7;
  return addDays(day, 1 - dow);
}
function dateLabel(day: string) {
  return day.split("-").reverse().join("/");
}
function timeLabel(instant: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Belem",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(instant));
}
export function WeeklyPlanningForm({
  program,
  sites,
  templates,
  serviceType = "gbm",
  initialPeriod = "dia",
  preparedSlots = [],
  preparedLoadFailed = false,
}: Props) {
  const today = calendarDay(Date.now(), "America/Belem");
  const nextPrepared = serviceType !== "praia" && preparedSlots.find((row) =>
    row.week_start >= monday(today) && row.week_start <= addDays(monday(today), 7));
  const defaultDate = nextPrepared ? nextPrepared.week_start : serviceType === "geral" ? addDays(monday(today), 7) : today;
  const [date, setDate] = useState(
    defaultDate < program.starts_on
      ? program.starts_on
      : defaultDate > program.ends_on
        ? program.ends_on
        : defaultDate,
  );
  const [period, setPeriod] = useState(nextPrepared || serviceType === "geral" ? "semana" : initialPeriod);
  const [endDate, setEndDate] = useState(() => {
    const end = addDays(monday(date), 6);
    return end > program.ends_on ? program.ends_on : end;
  });
  const [siteIds, setSiteIds] = useState(sites.map((s) => s.id));
  const [codes, setCodes] = useState<string[]>(
    serviceType === "geral"
      ? templates.filter((t) => generalTemplateCodes.includes(t.code)).map((t) => t.code)
      : serviceType === "gbm" && preparedSlots.length
        ? [...new Set(preparedSlots.map((row) => row.template_code))]
        : [],
  );
  const [context, setContext] = useState<WeeklyContext | null>(null);
  const [recordedDays, setRecordedDays] = useState<
    NonNullable<WeeklyContext["recordedLifeguardDays"]>
  >([]);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [preparedPreferences, setPreparedPreferences] = useState<Record<string, string>>({});
  const [swapFeedback, setSwapFeedback] = useState<{
    slotId: string;
    error: boolean;
    text: string;
  } | null>(null);
  const [supervisor, setSupervisor] = useState("");
  const [documents, setDocuments] = useState<Record<string, string>>({});
  const [uniform, setUniform] = useState<InternshipUniformCode>(
    serviceType === "praia" ? "4D" : "3A",
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [published, setPublished] = useState(false);
  const requestId = useRef("");
  const sequence = useRef(0);
  const week = date ? monday(date) : "";
  const prepared = period === "semana" && serviceType === "gbm"
    ? preparedSlots.filter((row) => row.week_start === week)
    : [];
  const preparedLinks = preparedGbmLinks(program.id, prepared[0]?.week_start ?? program.starts_on);
  const complements = prepared.filter((row) => row.complementary).length;
  const preparedCodes = new Set(prepared.map((row) => row.template_code));
  const dateRange = {
    startsOn: period === "semana" ? week : date,
    endsOn:
      period === "dia" ? date : period === "intervalo" ? endDate : week ? addDays(week, 6) : "",
  };
  const rangeError =
    period === "intervalo"
      ? planningRangeError(week, dateRange) ||
        (date < program.starts_on || endDate > program.ends_on
          ? "Escolha datas dentro do período do estágio."
          : null)
      : null;
  const planning = useMemo(
    () =>
      context
        ? planWeekWithAlternatives(context, choices, { preferredSelections: preparedPreferences })
        : null,
    [context, choices, preparedPreferences],
  );
  const plan = planning?.choices ?? [];
  const weekday = date ? new Date(`${date}T12:00:00Z`).getUTCDay() || 7 : 0;
  const shownTemplates = templates.filter((t) =>
    prepared.length
      ? preparedCodes.has(t.code) || supplementalPreparedTemplateCodes.includes(t.code)
      : period !== "dia" || !t.start_weekdays || t.start_weekdays.includes(weekday),
  );
  const selectedCodes = codes.filter((code) => shownTemplates.some((t) => t.code === code));
  const selectedPrepared = prepared.filter(
    (row) => selectedCodes.includes(row.template_code) && siteIds.includes(row.site_id),
  );
  const selectedSupplementalCodes = selectedCodes.filter(
    (code) => supplementalPreparedTemplateCodes.includes(code) && !preparedCodes.has(code),
  );
  const beachDays = [...new Set(plan.map((r) => r.slot.date))];
  function invalidate() {
    setSwapFeedback(null);
    sequence.current++;
    setContext(null);
    setPreparedPreferences({});
    setRecordedDays([]);
    setMessage("");
    setPublished(false);
    setBusy(false);
  }
  const toggle = (values: string[], value: string) =>
    values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
  async function generate() {
    if (rangeError) {
      setMessage(rangeError);
      return;
    }
    setSwapFeedback(null);
    const current = ++sequence.current;
    setBusy(true);
    setMessage("");
    setContext(null);
    setPreparedPreferences({});
    setRecordedDays([]);
    setPublished(false);
    try {
      const result = await previewInternshipWeek({
        programId: program.id,
        weekStart: week,
        siteIds: serviceType !== "praia" ? siteIds : [],
        templateCodes: serviceType !== "praia" ? selectedCodes : [],
        lifeguard: !prepared.length && serviceType !== "gbm",
        ...(period === "intervalo" && { dateRange }),
      });
      if (current !== sequence.current) return;
      if (!result.context) {
        setMessage(result.error);
        return;
      }
      let next = restrictPlanningRange(result.context, dateRange);
      let preparedChoices: Record<string, string> | undefined;
      if (prepared.length) {
        try {
          const saved = selectedPrepared.length
            ? selectPreparedWeek(next, selectedPrepared)
            : { context: { ...next, slots: [] }, choices: {} };
          const added = next.slots.filter(
            (slot) =>
              selectedSupplementalCodes.includes(slot.templateCode) &&
              siteIds.includes(slot.siteId),
          );
          next = { ...saved.context, slots: [...saved.context.slots, ...added] };
          preparedChoices = saved.choices;
        } catch (error) {
          setMessage(error instanceof Error ? error.message : "Falha ao carregar a prévia da Coordenação.");
          return;
        }
      }
      const recorded = next.recordedLifeguardDays ?? [];
      setRecordedDays(recorded);
      if (!next.slots.length) {
        if (serviceType === "geral") {
          setChoices({});
          setPreparedPreferences({});
          setContext(next);
          setMessage(
            period === "intervalo"
              ? "Nenhuma vaga nova neste intervalo. Confira abaixo os compromissos já cadastrados e a carga dos cadetes."
              : "Nenhuma vaga nova nesta semana. Confira abaixo os compromissos já cadastrados e a carga dos cadetes.",
          );
          return;
        }
        setMessage(
          recorded.length
            ? "Já existe uma escala de guarda-vidas para o período escolhido. Consulte abaixo ou escolha outra data para gerar uma nova escala."
            : "Nenhuma vaga nova nessa data. Confira as escalas publicadas ou escolha outra data.",
        );
        return;
      }
      // Only explicit user choices are fixed; automatic suggestions may be rearranged.
      const retainedIds = new Set(next.slots.map((s) => s.id));
      setPreparedPreferences(preparedChoices ?? {});
      setChoices((previous) =>
        preparedChoices
          ? {}
          : Object.fromEntries(Object.entries(previous).filter(([id]) => retainedIds.has(id))),
      );
      setContext(next);
      requestId.current = crypto.randomUUID();
      setDocuments({});
    } catch {
      if (current === sequence.current)
        setMessage("Não foi possível gerar a escala. Tente novamente.");
    } finally {
      if (current === sequence.current) setBusy(false);
    }
  }
  function chooseCadet(slotId: string, value: string) {
    setSwapFeedback(null);
    if (!value.startsWith("swap:")) {
      setChoices((previous) => ({ ...previous, [slotId]: value }));
      return;
    }
    if (!context || busy || published) return;
    const result = swapDraftPosts(
      context,
      Object.fromEntries(plan.map((row) => [row.slot.id, row.studentId])),
      slotId,
      value.slice(5),
    );
    if (!result.ok) {
      setSwapFeedback({
        slotId,
        error: true,
        text: `Troca bloqueada. ${result.reasons.join("; ")}`,
      });
      return;
    }
    setChoices(result.selections);
    const totals = result.workloads
      .map(
        (cadet) =>
          `${cadet.name}: ${formatMinutes(cadet.beforeMinutes)} → ${formatMinutes(cadet.afterMinutes)}`,
      )
      .join(" · ");
    const gap = `Diferença entre os dois: ${formatMinutes(result.gapBeforeMinutes)} → ${formatMinutes(result.gapAfterMinutes)}.`;
    setSwapFeedback({
      slotId,
      error: false,
      text: `Troca aplicada à prévia. ${totals}. ${gap}${result.gapAfterMinutes > result.gapBeforeMinutes ? " Atenção: esta escolha aumenta a diferença de horas; prefira a opção que favoreça quem tem menor carga." : ""}`,
    });
  }
  const complete =
    plan.length > 0 &&
    plan.every((r) => !r.error) &&
    (!supervisor.trim() || supervisor.trim().length >= 3);
  async function publish() {
    if (serviceType === "geral" || !complete || busy || published || rangeError || !context?.planningFingerprint) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await publishInternshipWeek({
        programId: program.id,
        weekStart: week,
        requestId: requestId.current,
        planningFingerprint: context.planningFingerprint,
        ...(period === "intervalo" && { dateRange }),
        lines: plan.map(({ slot, studentId }) => ({
          date: slot.date,
          templateCode: slot.templateCode,
          siteId: slot.siteId,
          studentId,
          supervisorName: supervisor,
          documentReference: documents[slot.date],
          uniformCode: uniform,
        })),
      });
      if (result.error) {
        setMessage(result.error);
        if (result.stale) setContext(null);
      }
      else {
        setPublished(true);
        setMessage(`${result.count} plantões publicados. Os cadetes já podem consultar a escala.`);
      }
    } catch {
      setMessage(
        "Não foi possível confirmar. Tente publicar esta mesma prévia novamente; os plantões não serão duplicados.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <fieldset disabled={busy} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Período</span>
            <select
              className={field}
              value={period}
              onChange={(e) => {
                invalidate();
                setPeriod(e.target.value as typeof period);
              }}
            >
              {serviceType !== "geral" && <option value="dia">Um dia</option>}
              <option value="semana">Semana inteira</option>
              <option value="intervalo">Intervalo de datas</option>
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">
              {period === "dia"
                ? "Data do serviço"
                : period === "intervalo"
                  ? "Data inicial"
                  : "Escolha um dia da semana"}
            </span>
            <input
              type="date"
              className={field}
              min={program.starts_on}
              max={program.ends_on}
              value={date}
              onChange={(e) => {
                invalidate();
                const value = e.target.value;
                setDate(value);
                if (value && period === "intervalo") {
                  const end = addDays(monday(value), 6);
                  setEndDate((previous) =>
                    previous < value || previous > end
                      ? end > program.ends_on
                        ? program.ends_on
                        : end
                      : previous,
                  );
                }
              }}
            />
          </label>
          {period === "intervalo" && (
            <label className="space-y-1 text-sm">
              <span className="font-medium">Data final</span>
              <input
                type="date"
                className={field}
                min={date || program.starts_on}
                max={
                  week && addDays(week, 6) < program.ends_on ? addDays(week, 6) : program.ends_on
                }
                value={endDate}
                onChange={(e) => {
                  invalidate();
                  setEndDate(e.target.value);
                }}
              />
            </label>
          )}
        </div>
        {period === "intervalo" && (
          <p className="text-sm text-muted-foreground">
            Escolha início e fim na mesma semana, de segunda-feira a domingo. As datas indicam o
            início de cada plantão; serviços noturnos podem terminar no dia seguinte.
          </p>
        )}
        {period === "intervalo" && !rangeError && (
          <p className="text-sm font-semibold">
            Novos plantões de {dateLabel(dateRange.startsOn)} a {dateLabel(dateRange.endsOn)}.{" "}
            Escalas já publicadas serão preservadas.
          </p>
        )}
        {rangeError && (
          <p role="alert" className="text-sm text-amber-800">
            {rangeError}
          </p>
        )}
        {period === "semana" && week && (
          <p className="text-sm text-muted-foreground">
            De {dateLabel(week)} a {dateLabel(addDays(week, 6))}.
          </p>
        )}
        {serviceType === "geral" && !prepared.length && (
          <p className="text-sm text-muted-foreground">
            GBM e praia serão distribuídos juntos. Os serviços cadastrados do Dia ao 1º Ano serão
            considerados nas folgas. Esta prévia não registra nem publica escalas.
          </p>
        )}
        {preparedLoadFailed && <p role="alert">Não foi possível consultar as prévias da Coordenação. Atualize a página antes de gerar.</p>}
        {prepared.length > 0 && (
          <p className="rounded-md border p-3 text-sm">
            <strong>Prévia preparada da Coordenação</strong> · {prepared.length} plantões de GBM, sendo {prepared.length - complements} regulares e {complements} complementares. Os postos e horários preparados são preservados; AR 24h de domingo e USB noturna de domingo podem ser adicionados pela seleção abaixo, e os cadetes são recalculados conforme os compromissos atuais.
            <span className="mt-2 flex flex-wrap gap-4">
              <a className="font-semibold text-primary underline" href={preparedLinks.list}>Ver escala nominal completa</a>
              <a className="font-semibold text-primary underline" href={preparedLinks.pdf}>Visualizar PDF completo</a>
              <a className="font-semibold text-primary underline" href={preparedLinks.pdf + "&download=1"}>Baixar PDF completo</a>
            </span>
          </p>
        )}
        {serviceType !== "praia" ? (
          <details open={serviceType === "gbm"} className="rounded-md border p-3">
            <summary className="cursor-pointer text-sm font-medium">
              Configurar postos e turnos de GBM · {selectedCodes.length} turnos selecionados
            </summary>
            <fieldset className="mt-3 space-y-2">
              <legend className="mb-2 text-sm font-semibold">Serviços e turnos</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {shownTemplates.map((t) => (
                  <label
                    key={t.code}
                    className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={codes.includes(t.code)}
                      onChange={() => {
                        invalidate();
                        setCodes(toggle(codes, t.code));
                      }}
                    />
                    {t.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <details className="rounded-md border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                GBMs: {siteIds.length === sites.length ? "todos" : `${siteIds.length} selecionados`}
              </summary>
              <div className="mt-3 flex flex-wrap gap-4">
                {sites.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={siteIds.includes(s.id)}
                      onChange={() => {
                        invalidate();
                        setSiteIds(toggle(siteIds, s.id));
                      }}
                    />
                    {s.name}
                  </label>
                ))}
              </div>
            </details>
          </details>
        ) : (
          <p className="text-sm text-muted-foreground">
            Cinco praias, um cadete por local. Os horários cadastrados para a data serão aplicados.
          </p>
        )}
        <Button
          type="button"
          onClick={generate}
          disabled={
            !date ||
            Boolean(rangeError) ||
            preparedLoadFailed ||
          (prepared.length
            ? (!selectedPrepared.length && !selectedSupplementalCodes.length) || !siteIds.length
            : serviceType !== "praia" && (!selectedCodes.length || !siteIds.length)) ||
            (serviceType === "praia" && period === "dia" && weekday < 6)
          }
        >
          {busy
            ? "Distribuindo cadetes…"
            : serviceType === "geral"
              ? "Gerar prévia geral"
              : "Gerar escala"}
        </Button>
        {prepared.length > 0 && !selectedPrepared.length && !selectedSupplementalCodes.length && (
          <p role="status" className="text-sm text-muted-foreground">
            Selecione ao menos um tipo de serviço e um GBM que tenham postos na prévia preparada.
          </p>
        )}
        {serviceType === "praia" && period === "dia" && weekday < 6 && (
          <p className="text-sm text-muted-foreground">Escolha sábado ou domingo para a praia.</p>
        )}
      </fieldset>
      {message && (
        <p role="status" className="rounded-md border p-3 text-sm">
          {message}
        </p>
      )}
      {recordedDays.map((day) => (
        <section
          key={day.date}
          className="space-y-3 rounded-lg border p-4"
          aria-label={`Guarda-vidas ${dateLabel(day.date)}`}
        >
          <h3 className="font-semibold">Guarda-vidas · {dateLabel(day.date)}</h3>
          <p className="text-sm">
            {day.publishedCount > 0
              ? `${day.publishedCount} postos já publicados.`
              : day.draftCount > 0
                ? `${day.draftCount} postos preparados para conferir e publicar.`
                : "Planejamento já registrado. Consulte a agenda para revisar a situação dos postos."}
          </p>
          <a
            className="inline-block text-sm font-semibold text-primary underline"
            href={`/coordenacao/estagio/agenda?inicio=${day.date}&fim=${day.date}&modalidade=guarda_vida&situacao=${day.publishedCount ? "ativos" : day.draftCount ? "rascunhos" : "todos"}`}
          >
            {day.publishedCount ? "Ver escala publicada" : "Conferir planejamento"}
          </a>
          {day.publishedCount > 0 && (
            <ScalePdfLinks start={day.date} end={day.date} service="praia" />
          )}
        </section>
      ))}
      {context && (
        <fieldset disabled={busy || published} className="space-y-4 border-t pt-5">
          {serviceType === "geral" && <GeneralPreviewSummary context={context} plan={plan} />}
          <ModalityCoverageSummary context={context} plan={plan} />
          <div>
            <h3 className="text-lg font-semibold">Confira os {plan.length} plantões</h3>
            <p className="text-sm text-muted-foreground">
              A sugestão reserva primeiro oportunidades de praia e AR para quem está sem avaliação
              válida e sem outro serviço reservado na modalidade. Dentro dessa fila e nas demais
              vagas, prioriza a menor carga de estágio, incluindo reservas publicadas e desta
              geração. Busca combinações para equilibrar as horas, preservando as prioridades e as
              escolhas manuais. Respeita descanso e disponibilidade; fins de semana, tipo e local
              ajudam nos desempates. No seletor de cadetes, escolha uma opção “Trocar com” para
              trocar dois nomes de uma vez. Descanso e disponibilidade serão conferidos nos dois
              destinos.
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            Descanso mínimo obrigatório: 24h entre o término de um serviço e o início do outro,
            incluindo praia e GBM (USB/AR). Permanecem as prioridades de avaliação, o equilíbrio de
            horas e o limite de três descansos exatos de 24h em 28 dias.
          </p>
          {planning?.weekendBalance && (
            <p role="status" className="text-sm text-emerald-700">
              Rodízio ajustado somente nesta prévia, mantendo as horas de cada cadete. Fins de
              semana consecutivos: {planning.weekendBalance.repeatedBefore} →{" "}
              {planning.weekendBalance.repeatedAfter} casos. Na maior sequência:{" "}
              {planning.weekendBalance.longestCountBefore} cadete(s) com{" "}
              {planning.weekendBalance.longestBefore} fins de semana →{" "}
              {planning.weekendBalance.longestCountAfter} com {planning.weekendBalance.longestAfter}
              . Escalas publicadas e escolhas manuais preservadas.
            </p>
          )}
          {planning?.balance && planning.balance.changedSlots > 0 && (
            <p role="status" className="text-sm text-emerald-700">
              A busca de combinações ajustou {planning.balance.changedSlots} postos da sugestão
              inicial. Diferença de horas entre cadetes:{" "}
              {formatMinutes(planning.balance.initialRangeMinutes)}
              {" → "}
              {formatMinutes(planning.balance.resultingRangeMinutes)}. Prioridades de praia e AR
              preservadas.
            </p>
          )}
          {planning && planning.recoveredSlots > 0 && (
            <p role="status" className="text-sm text-emerald-700">
              Sugestões reorganizadas para preencher {planning.recoveredSlots} vaga(s) que ficariam
              vazias. Suas escolhas manuais foram mantidas.
            </p>
          )}
          {planning?.searchStatus === "limited" && (
            <p role="status" className="text-sm text-amber-800">
              Ainda não foi encontrada uma combinação completa. Isso não confirma falta de cadetes.
              Revise as vagas pendentes e suas escolhas manuais
              {serviceType === "geral" ? "." : " antes de publicar."}
            </p>
          )}
          <div className="grid gap-3 lg:grid-cols-2">
            {plan.map((row) => {
              const cadet = row.candidates.find((c) => c.id === row.studentId);
              const noAvailableCadet =
                !row.studentId && row.candidates.every((c) => c.reasons.length > 0);
              const commonReason = row.candidates[0]?.reasons.find((reason) =>
                row.candidates.every((c) => c.reasons.includes(reason)),
              );
              return (
                <article key={row.slot.id} className="space-y-3 rounded-lg border p-4">
                  <div>
                    <p className="font-semibold">
                      {row.slot.siteName} · {dateLabel(row.slot.date)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {templates.find((t) => t.code === row.slot.templateCode)?.name ??
                        "Guarda-vidas"}{" "}
                      · {timeLabel(row.slot.startsAt)}–{timeLabel(row.slot.endsAt)}
                      {calendarDay(row.slot.endsAt, "America/Belem") !== row.slot.date
                        ? " do dia seguinte"
                        : ""}{" "}
                      · {formatMinutes(minutesBetween(row.slot.startsAt, row.slot.endsAt))} operacionais
                      {proposedCreditMinutes(row.slot) !== minutesBetween(row.slot.startsAt, row.slot.endsAt) && (
                        <span> · projeção curricular: {formatMinutes(proposedCreditMinutes(row.slot))}, incluindo mobilização/desmobilização</span>
                      )}
                    </p>
                  </div>
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium">Cadete</span>
                    <select
                      aria-label={`Cadete ${row.slot.siteName} ${row.slot.date} ${row.slot.templateCode}`}
                      className={field}
                      value={row.studentId}
                      onChange={(e) => chooseCadet(row.slot.id, e.target.value)}
                    >
                      <option value="">Selecione</option>
                      {row.candidates.map((c) => (
                        <option
                          key={c.id}
                          value={c.id}
                          disabled={!!c.reasons.length && c.id !== row.studentId}
                        >
                          {String(c.student_number ?? "").padStart(2, "0")} · {c.war_name}
                          {` · ${formatMinutes(c.committedMinutes)} comprometidas`}
                          {c.previewRestException ? " · exceção pontual autorizada" : ""}
                          {c.reasons.length ? ` · ${c.reasons.join("; ")}` : ""}
                        </option>
                      ))}
                      {row.studentId && (
                        <optgroup label="Trocar com outro posto (validar os dois destinos)">
                          {plan
                            .filter(
                              (other) =>
                                other.slot.id !== row.slot.id &&
                                other.studentId &&
                                other.studentId !== row.studentId,
                            )
                            .map((other) => (
                              <option key={other.slot.id} value={`swap:${other.slot.id}`}>
                                Trocar com{" "}
                                {context.cadets.find((c) => c.id === other.studentId)?.war_name}
                                {" · "}
                                {other.slot.siteName} · {dateLabel(other.slot.date)} ·{" "}
                                {timeLabel(other.slot.startsAt)}
                                {" · "}
                                {templates.find((t) => t.code === other.slot.templateCode)?.name ??
                                  "Guarda-vidas"}
                              </option>
                            ))}
                        </optgroup>
                      )}
                    </select>
                  </label>
                  {swapFeedback?.slotId === row.slot.id && (
                    <p
                      role={swapFeedback.error ? "alert" : "status"}
                      className={`text-sm ${swapFeedback.error ? "text-destructive" : "text-amber-800"}`}
                    >
                      {swapFeedback.text}
                    </p>
                  )}
                  <p
                    className={`text-sm ${row.error ? "text-destructive" : row.previewRestException ? "text-amber-800" : "text-emerald-700"}`}
                  >
                    {noAvailableCadet
                      ? (commonReason ??
                        "Vaga pendente nesta combinação. Revise as escolhas manuais, escolha outra data ou retire este plantão.")
                      : (row.error ??
                        row.previewRestException ??
                        "Disponível · intervalos obrigatórios respeitados")}
                  </p>
                  {cadet && <RotationSummary candidate={cadet} />}
                  <CandidateAvailability candidates={row.candidates} />
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground">
                      Ver distribuição ou retirar plantão
                    </summary>
                    {cadet && (
                      <p className="mt-2">
                        Carga de serviços: {formatMinutes(cadet.combinedMinutes)} ·{" "}
                        {cadet.sameActivityShifts} neste tipo · {cadet.sameSiteShifts} neste local.
                      </p>
                    )}
                    <button
                      type="button"
                      className="mt-3 min-h-9 text-destructive underline"
                      onClick={() => {
                        setSwapFeedback(null);
                        setContext({
                          ...context,
                          slots: context.slots.filter((s) =>
                            row.slot.templateCode === "GUARDA-VIDA"
                              ? !(s.templateCode === "GUARDA-VIDA" && s.date === row.slot.date)
                              : s.id !== row.slot.id,
                          ),
                        });
                      }}
                    >
                      {row.slot.templateCode === "GUARDA-VIDA"
                        ? "Retirar as cinco praias deste dia"
                        : "Retirar este plantão"}
                    </button>
                  </details>
                </article>
              );
            })}
          </div>
          {serviceType !== "geral" && (
            <>
              <details className="rounded-md border p-3">
                <summary className="cursor-pointer text-sm font-medium">
                  Dados opcionais e uniforme
                </summary>
                {serviceType === "praia" &&
                  beachDays.map((day) => (
                    <label key={day} className="block space-y-1 text-sm">
                      <span className="font-medium">
                        Documento operacional (opcional) · {dateLabel(day)}
                      </span>
                      <input
                        className={field}
                        value={documents[day] ?? ""}
                        maxLength={200}
                        placeholder="Preencha quando estiver disponível"
                        onChange={(e) => setDocuments({ ...documents, [day]: e.target.value })}
                      />
                    </label>
                  ))}
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>Uniforme</span>
                    <select
                      className={field}
                      value={uniform}
                      onChange={(e) => setUniform(e.target.value as InternshipUniformCode)}
                    >
                      {internshipUniforms.map((u) => (
                        <option key={u.code} value={u.code}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>Oficial responsável pelo serviço (opcional)</span>
                    <input
                      className={field}
                      value={supervisor}
                      maxLength={120}
                      onChange={(e) => setSupervisor(e.target.value)}
                    />
                  </label>
                </div>
              </details>
              {!complete && (
                <p className="text-sm text-amber-700">
                  Revise os campos pendentes antes de publicar.
                </p>
              )}
              <Button type="button" disabled={!complete || busy || published || !context?.planningFingerprint} onClick={publish}>
                {busy ? "Publicando…" : "Publicar escala"}
              </Button>
            </>
          )}
          {serviceType === "geral" && (
            <p className="text-sm text-muted-foreground">
              Escolhas e trocas ficam somente nesta prévia. Para conferir os dados mais recentes,
              use “Gerar prévia geral” novamente. A geração e a publicação de cada escala continuam
              nas opções GBM, Praia e Dia ao 1º Ano.
            </p>
          )}
        </fieldset>
      )}
      {published && serviceType !== "geral" && (
        <div className="space-y-3 rounded-lg border p-4">
          <p className="text-sm">
            A escala já aparece no início do aplicativo quando estiver nos próximos 7 dias.
          </p>
          {serviceType === "gbm" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {sites.map((site) => (
                <div key={site.id} className="rounded-lg border p-3">
                  <p className="mb-2 font-semibold">{site.name}</p>
                  <ScalePdfLinks
                    start={dateRange.startsOn}
                    end={dateRange.endsOn}
                    service="gbm"
                    gbm={site}
                  />
                </div>
              ))}
            </div>
          ) : (
            <ScalePdfLinks
              start={dateRange.startsOn}
              end={dateRange.endsOn}
              service={serviceType}
            />
          )}
          <a
            href="/coordenacao/estagio/agenda"
            className="inline-block text-sm font-semibold text-primary underline"
          >
            Ver escala publicada
          </a>
        </div>
      )}
    </div>
  );
}
