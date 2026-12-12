import Link from "next/link";
import { requireRole } from "@/components/app/RoleGuard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MobilizationOrder } from "@/modules/readiness/presentation/MobilizationOrder";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prévia da Prontidão — Coordenação" };

export default async function ProntidaoPreviaPage() {
  await requireRole("coordenacao");
  const { data: plan } = await createSupabaseServerClient()
    .from("readiness_call_plans")
    .select("id, title, activation_label, presentation_label, uniform, materials, instructions")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!plan) return <p>Nenhum plano de chamada cadastrado.</p>;

  return (
    <div className="space-y-4">
      <p className="text-sm">
        <Link href="/coordenacao/prontidao" className="font-semibold underline">
          ← Voltar ao painel
        </Link>{" "}
        · Prévia exatamente como o cadete verá após a ativação.
      </p>
      <MobilizationOrder
        preview
        plan={{
          planId: plan.id,
          title: plan.title,
          activationLabel: plan.activation_label,
          presentationLabel: plan.presentation_label,
          uniform: plan.uniform,
          materials: plan.materials,
          instructions: plan.instructions,
          acknowledgedAt: null,
        }}
      />
    </div>
  );
}
