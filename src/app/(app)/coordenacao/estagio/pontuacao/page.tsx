import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireScoreCoordination } from "@/modules/internship-management/presentation/scoringAccess";
import { ScoreWorkspace } from "@/modules/internship-management/presentation/ScoreWorkspace";
import type {
  ScoreWorkspaceData,
  ScoreAutomationPreview,
} from "@/modules/internship-management/domain/scoring";
export const dynamic = "force-dynamic";
export const metadata = { title: "Pontuação interna do estágio" };
export default async function InternshipScores() {
  await requireScoreCoordination();
  const db = createSupabaseServerClient();
  const [{ data, error }, automation] = await Promise.all([
    db.rpc("internship_score_workspace"),
    db.rpc("internship_score_automation_preview"),
  ]);
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <a href="/coordenacao/estagio" className="font-semibold text-primary underline">
        Voltar ao estágio
      </a>
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">Coordenação · Pontuação interna</p>
        <h1 className="font-display text-3xl font-bold">Pontuação interna do estágio</h1>
        <p>Homologação interna automática das conversões compatíveis, com revisão por exceção.</p>
      </header>
      <div className="space-y-2 rounded-lg border bg-muted p-4 text-sm">
        <p>
          Os resultados internos não compõem automaticamente a nota oficial. Acesso exclusivo da
          Coordenação, que poderá apresentar o registro ao cadete quando houver questionamento. As
          notas não são exibidas no portal do aluno.
        </p>
        <p>
          A = 10 · E = 8 · R = 5 · I = 0 na ficha v3. N é excluído da média. Campos vazios
          permanecem pendentes. Nenhum conceito foi acrescentado às avaliações anteriores.
        </p>
        <p>
          Fichas v2 e v3: 6 critérios comuns e 2 técnicos. Mínimo observado: 3 comuns e 1 técnico,
          com todos os campos respondidos. Nota do plantão = comum × 40% + técnica × 60%. Exibição
          com duas casas. Na ficha v3, I vale zero e cada bloco e plantão é arredondado ao final; as
          conversões anteriores mantêm sua versão. As médias são arredondadas ao final, sem alterar
          as notas de origem.
        </p>
        <p>
          Exceção restrita aos 24 históricos identificados: nota interna do registro = média do
          bloco comum (100%), mantendo os dois N técnicos. Não prevista no Anexo IV; o
          aproveitamento oficial depende de formalização.
        </p>
        <p>
          Parâmetros fornecidos pela Coordenação para esta implantação. A norma orienta a aplicação
          prospectiva; sua data de assinatura não foi usada como vigência da pontuação.
        </p>
      </div>
      {error ? (
        <p role="alert">Não foi possível carregar as conversões. Tente novamente.</p>
      ) : (
        <ScoreWorkspace
          data={data as unknown as ScoreWorkspaceData}
          automation={
            automation.error ? null : (automation.data as unknown as ScoreAutomationPreview)
          }
        />
      )}
    </div>
  );
}
