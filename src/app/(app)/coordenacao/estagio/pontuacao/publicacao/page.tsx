import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireScoreCoordination } from "@/modules/internship-management/presentation/scoringAccess";
import { InternshipScoreSummary } from "@/modules/internship-management/presentation/InternshipScoreSummary";
import { ScoreReleaseForm } from "@/modules/internship-management/presentation/ScoreReleaseForm";
import type { ScoreReleasePayload } from "@/modules/internship-management/domain/scoring";
export const dynamic = "force-dynamic";
export const metadata = { title: "Nota do estágio ao aluno" };

const date = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Belem", dateStyle: "short" }).format(
    new Date(value),
  );

export default async function ScoreReleasePage({
  searchParams,
}: {
  searchParams?: { cadete?: string };
}) {
  await requireScoreCoordination();
  const db = createSupabaseServerClient();
  const [{ data: students }, { data: releases }] = await Promise.all([
    db
      .from("students")
      .select("id, war_name, student_number")
      .eq("situation", "matriculado")
      .eq("course_status", "matriculado")
      .is("deleted_at", null)
      .order("student_number"),
    db
      .from("internship_score_releases")
      .select("student_id, version, published_at")
      .is("withdrawn_at", null),
  ]);
  const active = new Map((releases ?? []).map((r) => [r.student_id as string, r]));
  const rows = (students ?? []).map((s) => {
    const r = active.get(s.id);
    return {
      id: s.id,
      label: `${String(s.student_number ?? "").padStart(2, "0")} · ${s.war_name}`,
      status: r ? `publicada v${r.version} em ${date(r.published_at as string)}` : "não publicada",
    };
  });
  const selected = rows.find((r) => r.id === searchParams?.cadete);
  const preview = selected
    ? await db.rpc("internship_score_release_preview", { p_student_id: selected.id })
    : null;
  const payload = preview?.data as unknown as ScoreReleasePayload | null;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link href="/coordenacao/estagio/pontuacao" className="font-semibold text-primary underline">
        Voltar à pontuação interna
      </Link>
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">Coordenação · Nota do estágio ao aluno</p>
        <h1 className="font-display text-3xl font-bold">Nota do estágio ao aluno</h1>
        <p>
          Publicação fechada por padrão: o cadete só vê a nota depois de publicada aqui. A nota
          publicada é um retrato; correções posteriores exigem nova publicação.
        </p>
      </header>
      <section className="space-y-2">
        <h2 className="font-semibold">Prévia como aluno</h2>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Link
                href={`?cadete=${r.id}`}
                className={r.id === selected?.id ? "font-semibold" : "text-primary underline"}
              >
                {r.label}
              </Link>{" "}
              <span className="text-muted-foreground">· {r.status}</span>
            </li>
          ))}
        </ul>
      </section>
      {preview?.error && <p role="alert">Não foi possível calcular a prévia. Tente novamente.</p>}
      {payload && (
        <div className="space-y-3">
          {payload.blockers && payload.blockers.length > 0 && (
            <div role="alert" className="rounded-md border border-amber-500 p-3 text-sm">
              <p className="font-semibold">Publicação bloqueada para este cadete:</p>
              <ul className="list-disc pl-5">
                {payload.blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          )}
          <InternshipScoreSummary score={payload} linkToEvaluation={false} />
        </div>
      )}
      <ScoreReleaseForm students={rows} />
    </div>
  );
}
