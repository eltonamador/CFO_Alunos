import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession, homePathForRole } from "@/modules/identity/presentation/session";
import { canManageActivityCatalog } from "@/modules/internship-management/domain/activityCatalog";
import { loadCfsdT5Preview } from "@/modules/internship-management/infrastructure/cfsdT5Preview";
import { CfsdT5PreviewPanel } from "@/modules/internship-management/presentation/CfsdT5Preview";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prévia CFSD T5 — 20 participações de Liderança" };

export default async function CfsdT5PreviewPage({
  searchParams,
}: {
  searchParams?: { programa?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canManageActivityCatalog(session)) redirect(homePathForRole(session.role));
  const programId = searchParams?.programa;
  if (!programId || !/^[0-9a-f-]{36}$/i.test(programId)) redirect("/coordenacao/estagio/cfsd");
  const preview = await loadCfsdT5Preview(createSupabaseServerClient(), programId, session);
  return (
    <div className="space-y-6">
      <Link
        href={"/coordenacao/estagio/cfsd?programa=" + programId}
        className="text-sm text-primary underline"
      >
        Voltar ao apoio ao CFSD
      </Link>
      <CfsdT5PreviewPanel preview={preview} />
    </div>
  );
}
