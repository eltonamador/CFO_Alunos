import Link from "next/link";
import { ArrowRight, CalendarDays, Siren } from "lucide-react";
import type { DutyOverview, DutyRosterEntry } from "@/modules/schedule-repository/domain/roster";
import { sortCadetDuties } from "@/modules/schedule-repository/domain/dutyOrder";
import { SaveOfflineRoster } from "./OfflineRosterSession";

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    weekday: "long",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function DayCard({
  title,
  date,
  entries,
  firstGroup,
}: {
  title: string;
  date: string;
  entries: DutyRosterEntry[];
  firstGroup: DutyRosterEntry["kind"];
}) {
  const groups: DutyRosterEntry["kind"][] =
    firstGroup === "officer" ? ["officer", "cadet"] : ["cadet", "officer"];
  return (
    <div className="min-w-0 bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border pb-2">
        <h3 className="font-display text-2xl font-semibold">{title}</h3>
        <time dateTime={date} className="text-sm font-medium tabular-nums text-muted-foreground">
          {dateLabel(date)}
        </time>
      </div>
      {entries.length ? (
        <div className="mt-3 space-y-4">
          {groups.map((kind) => {
            const group = entries.filter((entry) => entry.kind === kind);
            if (!group.length) return null;
            const orderedGroup = kind === "cadet" ? sortCadetDuties(group) : group;
            return (
              <div key={kind}>
                <h4 className="font-sans text-sm font-semibold text-muted-foreground">
                  {kind === "cadet" ? "Cadetes" : "Oficiais e coordenação"}
                </h4>
                <ul className="mt-1 divide-y divide-border">
                  {orderedGroup.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2 text-sm"
                    >
                      <span className="break-words text-base font-semibold">{entry.person}</span>
                      {entry.mine && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                          Você
                        </span>
                      )}
                      <span className="w-full text-sm tabular-nums text-muted-foreground xl:ml-auto xl:w-auto">
                        {entry.duty}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Nenhuma atribuição publicada para este dia.
        </p>
      )}
    </div>
  );
}

export function TodayTomorrowDuty({
  overview,
  schedulesHref,
}: {
  overview: DutyOverview;
  schedulesHref?: string;
}) {
  const today = overview.entries.filter((entry) => entry.date === overview.today);
  const tomorrow = overview.entries.filter((entry) => entry.date === overview.tomorrow);
  const mine = overview.entries.filter((entry) => entry.mine);

  return (
    <section className="space-y-3" aria-labelledby="today-tomorrow-duty-title">
      {overview.userId && overview.updatedAt && !overview.unavailable && (
        <SaveOfflineRoster
          snapshot={{
            version: 1,
            userId: overview.userId,
            savedAt: overview.updatedAt,
            start: overview.today,
            end: overview.tomorrow,
            entries: overview.entries,
          }}
        />
      )}
      {mine.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border-2 border-amber-500 bg-amber-50 p-4 text-amber-950 shadow-card-sm dark:bg-amber-950/30 dark:text-amber-100"
        >
          <div className="flex items-start gap-3">
            <Siren className="mt-0.5 h-6 w-6 shrink-0" aria-hidden />
            <div>
              <p className="font-display text-lg font-bold">
                Você está de serviço{" "}
                {mine.some((entry) => entry.date === overview.today) ? "hoje" : "amanhã"}
              </p>
              <ul className="mt-1 space-y-1 text-sm">
                {mine.map((entry) => (
                  <li key={entry.id}>
                    {entry.date === overview.today ? "Hoje" : "Amanhã"}: {entry.duty}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
      <div className="overflow-hidden rounded-xl border bg-card shadow-card-sm">
        <div className="flex flex-wrap items-center justify-between gap-x-4 bg-[var(--academy-navy)] px-4 py-2 text-white sm:px-5">
          <h2 id="today-tomorrow-duty-title" className="py-1 font-display text-2xl font-semibold">
            Quem está de serviço
          </h2>
          <div className="flex flex-wrap gap-x-4">
            <Link
              href="/escalas/calendario"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-white/90 hover:underline focus-visible:outline-white"
            >
              <CalendarDays size={16} aria-hidden /> Calendário
            </Link>
            {schedulesHref && (
              <Link
                href={schedulesHref}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-white/90 hover:underline focus-visible:outline-white"
              >
                Ver escalas <ArrowRight size={16} aria-hidden />
              </Link>
            )}
          </div>
        </div>
        {overview.unavailable ? (
          <p className="p-4 text-sm text-muted-foreground">
            Não foi possível carregar as escalas agora. Consulte o repositório de PDFs.
          </p>
        ) : (
          <div className="grid gap-px bg-border md:grid-cols-2">
            <DayCard
              title="Hoje"
              date={overview.today}
              entries={today}
              firstGroup={overview.firstGroup}
            />
            <DayCard
              title="Amanhã"
              date={overview.tomorrow}
              entries={tomorrow}
              firstGroup={overview.firstGroup}
            />
          </div>
        )}
      </div>
    </section>
  );
}
