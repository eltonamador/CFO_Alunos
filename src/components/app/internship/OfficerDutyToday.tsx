import {
  belemDate,
  officerDutiesOn,
  OFFICER_SITES,
  type OfficerDuty,
} from "@/modules/internship-management/domain/officerDutyRoster";
import { formatOfficerPhone } from "@/modules/internship-management/domain/officerContact";
import { rosterDays } from "@/modules/internship-management/domain/officerRosterInput";
import {
  loadOfficerRosterForCard,
  type DisplayOfficerRoster,
} from "@/modules/internship-management/infrastructure/officerRosters";
import Link from "next/link";

const descriptions: Record<OfficerDuty["site"], string> = {
  "Superior de Dia": "Superior de Dia",
  "1º GBM": "Chefe / Comandante do Socorro",
  "2º GBM": "Oficial de Dia / Chefe / Comandante do Socorro",
  "5º GBM": "Oficial de Dia / Chefe do Socorro",
};

function shortDate(date: string) {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

function DutyName({ duty }: { duty: OfficerDuty }) {
  const name = duty.officer_name ?? duty.other_responsible;
  const phone = duty.phone ?? duty.other_phone;
  return (
    <span className="block">
      <span className="block font-medium">{name ?? "Sem responsável informado"}</span>
      {phone && (
        <a href={`tel:+${phone}`} className="text-primary underline-offset-2 hover:underline">
          {formatOfficerPhone(phone)}
        </a>
      )}
      {!duty.officer_name && duty.other_responsible && (
        <span className="block text-xs text-muted-foreground">
          Outro responsável escalado; não é oficial
        </span>
      )}
    </span>
  );
}

export function OfficerDutyCard({
  now,
  roster,
  manageHref,
}: {
  now: Date;
  roster: DisplayOfficerRoster;
  manageHref?: string;
}) {
  const today = belemDate(now);
  const duties = roster.featuredDate ? officerDutiesOn(roster.featuredDate, roster.duties) : [];
  const dates = rosterDays(roster.from, roster.to);

  return (
    <section
      aria-labelledby="officer-duty-title"
      className="rounded-xl border bg-card p-4 shadow-card-sm"
    >
      <p className="section-eyebrow">Consulta rápida · {roster.source}</p>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id="officer-duty-title" className="font-display text-xl font-bold">
          Superior e Comando do Socorro
        </h2>
        {manageHref && (
          <Link href={manageHref} className="text-sm font-semibold text-primary underline">
            Cadastrar nova escala
          </Link>
        )}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Superior de Dia · Oficial Chefe do Socorro · Comandante do Socorro. Escala de{" "}
        {shortDate(roster.from)} a {shortDate(roster.to)}/{roster.to.slice(0, 4)}.
      </p>
      {roster.featuredDate && duties.length ? (
        <>
          <p className="mt-3 text-sm font-semibold">
            {roster.featuredDate === today ? "Hoje" : "Próximo dia da escala"} ·{" "}
            {shortDate(roster.featuredDate)}
          </p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {OFFICER_SITES.map((site) => duties.find((duty) => duty.site === site))
              .filter((duty): duty is OfficerDuty => Boolean(duty))
              .map((duty) => (
                <li key={duty.site} className="rounded-lg border bg-background p-3 text-sm">
                  <span className="font-semibold">{duty.site}</span>
                  <p className="mb-1 text-xs text-muted-foreground">{descriptions[duty.site]}</p>
                  <DutyName duty={duty} />
                </li>
              ))}
          </ul>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Não há escala DOP vigente para hoje. Consulte abaixo a última escala recebida.
        </p>
      )}
      <details className="mt-4 border-t pt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-primary">
          Ver a escala completa de {shortDate(roster.from)} a {shortDate(roster.to)}
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th scope="col" className="p-2">
                  Data
                </th>
                {OFFICER_SITES.map((site) => (
                  <th key={site} scope="col" className="p-2">
                    {site}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dates.map((date) => (
                <tr key={date} className="border-b align-top last:border-0">
                  <th scope="row" className="whitespace-nowrap p-2">
                    {shortDate(date)}
                  </th>
                  {OFFICER_SITES.map((site) => {
                    const duty = roster.duties.find(
                      (item) => item.date === date && item.site === site,
                    );
                    return (
                      <td key={site} className="p-2">
                        {duty && <DutyName duty={duty} />}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="mt-3 text-xs text-muted-foreground">
        Previsão da escala {roster.source}. Pode haver substituições; confirme o responsável e o
        telefone no plantão antes de enviar a avaliação.
      </p>
    </section>
  );
}

export async function OfficerDutyToday({
  now = new Date(),
  manageHref,
}: {
  now?: Date;
  manageHref?: string;
}) {
  try {
    const roster = await loadOfficerRosterForCard(belemDate(now));
    return <OfficerDutyCard now={now} roster={roster} manageHref={manageHref} />;
  } catch {
    return (
      <section className="rounded-xl border bg-card p-4 text-sm" role="status">
        Consulta da escala de socorro indisponível no momento.
      </section>
    );
  }
}
