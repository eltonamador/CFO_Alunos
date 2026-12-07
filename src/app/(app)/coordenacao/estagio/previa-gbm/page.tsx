import { notFound } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireInternshipManager } from "@/modules/internship-management/presentation/access";
import { loadPreparedGbmReport } from "@/modules/internship-management/infrastructure/preparedGbmReport";
import { preparedGbmLinks } from "@/modules/internship-management/domain/preparedWeek";
import { addDays } from "@/modules/internship-management/domain/rotation";
import { formatReportDate, formatReportDateTime } from "@/lib/reports/internship-report-data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prévia nominal da escala de GBM" };
export default async function PreparedGbmPage({
  searchParams,
}: {
  searchParams: { programa?: string; inicio?: string };
}) {
  await requireInternshipManager();
  const query = z
    .object({ programa: z.string().uuid(), inicio: z.string().date() })
    .safeParse(searchParams);
  if (!query.success) notFound();
  const { programa, inicio: start } = query.data;
  const end = addDays(start, 6);
  const rows = await loadPreparedGbmReport(createSupabaseServerClient(), programa, start, end);
  const extras = rows.filter((r) => r.complementary).length;
  const links = preparedGbmLinks(programa, start);
  return (
    <main className="space-y-4">
      <a href="/coordenacao/estagio?escala=gbm#nova-escala" className="text-primary underline">
        Abrir gerador de GBM
      </a>
      <h1 className="text-2xl font-bold">Prévia nominal da escala de GBM</h1>
      <p>
        {formatReportDate(start)} a {formatReportDate(end)} · Horário de Belém
      </p>
      {rows.length ? (
        <>
          <p>
            {rows.length} plantões · {rows.length - extras} regulares e {extras} complementares
          </p>
          <div className="flex gap-4">
            <a className="text-primary underline" href={links.pdf}>
              Visualizar PDF da prévia
            </a>
            <a className="text-primary underline" href={links.pdf + "&download=1"}>
              Baixar PDF da prévia
            </a>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Plantões preparados pela Coordenação</caption>
              <thead>
                <tr>
                  {["Cadete", "GBM", "Viatura", "Início", "Término", "Plantão"].map((h) => (
                    <th scope="col" className="px-2 py-2" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={[r.startsAt, r.site, r.activity].join("/")} className="border-t">
                    {[
                      r.cadet,
                      r.site,
                      r.activity,
                      formatReportDateTime(r.startsAt),
                      formatReportDateTime(r.endsAt),
                      r.complementary ? "Complementar" : "Regular",
                    ].map((s, i) => (
                      <td className="whitespace-nowrap px-2 py-2" key={i}>
                        {s}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p>Nenhum plantão preparado para este período.</p>
      )}
    </main>
  );
}
