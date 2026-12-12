import { notFound } from "next/navigation";
import { requireRole } from "@/components/app/RoleGuard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  MobilizationOrder,
  type ReadinessStudentView,
} from "@/modules/readiness/presentation/MobilizationOrder";

export const dynamic = "force-dynamic";
// Sem metadata própria: com o plano desativado, nem o título da aba revela o módulo.

export default async function AlunoProntidaoPage() {
  await requireRole("aluno");
  const { data } = await createSupabaseServerClient().rpc("readiness_student_view");
  // Sem plano ativo, a rota é indistinguível de uma página inexistente.
  if (!data) notFound();
  return <MobilizationOrder plan={data as unknown as ReadinessStudentView} />;
}
