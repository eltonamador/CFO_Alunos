import Link from "next/link";
import { requireRole } from "@/components/app/RoleGuard";
import { OfficerRosterForm } from "@/modules/internship-management/presentation/OfficerRosterForm";
import { BeachOfficerSection } from "@/modules/internship-management/presentation/BeachOfficerSection";
import { belemDate } from "@/modules/internship-management/domain/officerDutyRoster";
import {
  listBeachOfficers,
  listOfficerRosterDocuments,
  listOfficerRosters,
} from "@/modules/internship-management/infrastructure/officerRosters";

export const metadata = { title: "Superior e Comando do Socorro — Coordenação" };
export const dynamic = "force-dynamic";

export default async function OfficerRostersPage({
  searchParams,
}: {
  searchParams?: { praia?: string };
}) {
  await requireRole("coordenacao");
  const [rosters, documents, beachOfficers] = await Promise.all([
    listOfficerRosters(),
    listOfficerRosterDocuments(),
    listBeachOfficers(belemDate(new Date(Date.now() - 7 * 86_400_000))),
  ]);
  return (
    <main className="mx-auto max-w-5xl space-y-6">
      <header>
        <Link href="/coordenacao/estagio" className="text-sm font-semibold text-primary underline">
          Voltar ao Estágio
        </Link>
        <p className="section-eyebrow mt-3">Escala externa DOP</p>
        <h1 className="font-display text-3xl font-bold">Superior e Comando do Socorro</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Superior de Dia, Oficial Chefe do Socorro e Comandante do Socorro nos 1º, 2º e 5º GBMs.
          Esta previsão é independente da escala de estágio dos cadetes e da escala da Academia.
        </p>
      </header>
      <OfficerRosterForm documents={documents} />
      {/* Oculto enquanto a migração da escala de praia não estiver aplicada. */}
      <BeachOfficerSection duties={beachOfficers} result={searchParams?.praia} />
      <section className="rounded-xl border bg-card p-4">
        <h2 className="font-display text-xl font-bold">Publicações anteriores</h2>
        {rosters.length ? (
          <ul className="mt-3 space-y-2 text-sm">
            {rosters.map((roster) => (
              <li key={roster.id} className="rounded-md border p-3">
                <strong>{roster.source_reference}</strong> · {roster.period_start} a{" "}
                {roster.period_end}
                {roster.source_document_id && " · PDF vinculado"}
                <span className="block text-xs text-muted-foreground">
                  Publicada em{" "}
                  {new Intl.DateTimeFormat("pt-BR", {
                    timeZone: "America/Belem",
                    dateStyle: "short",
                    timeStyle: "short",
                  }).format(new Date(roster.published_at))}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Nenhuma nova escala cadastrada pelo sistema.
          </p>
        )}
      </section>
    </main>
  );
}
