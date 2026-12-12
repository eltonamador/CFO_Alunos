import Link from "next/link";
import { headers } from "next/headers";
import { Eye, Radio, Users } from "lucide-react";
import { requireRole } from "@/components/app/RoleGuard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatTime, percent } from "@/modules/readiness/domain/time";
import {
  ActivationToggle,
  AutoRefresh,
  CopyLinkButton,
  PresenceToggle,
} from "@/modules/readiness/presentation/ReadinessControls";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prontidão — Coordenação" };

function Stat({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: string }) {
  return (
    <div className={`rounded-lg border-l-8 bg-card p-4 shadow-sm ${tone}`}>
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <p className="font-display text-4xl font-black">{value}</p>
      <p className="text-sm text-muted-foreground">{detail}</p>
    </div>
  );
}

export default async function CoordenacaoProntidaoPage() {
  await requireRole("coordenacao");
  const supabase = createSupabaseServerClient();
  const { data: plan } = await supabase
    .from("readiness_call_plans")
    .select("id, title, is_active, activated_at, deactivated_at")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!plan) return <p>Nenhum plano de chamada cadastrado.</p>;

  const [{ data: students }, { data: acks }, { data: presences }] = await Promise.all([
    supabase
      .from("students")
      .select("id, war_name, student_number")
      .eq("situation", "matriculado")
      .eq("course_status", "matriculado")
      .is("deleted_at", null)
      .order("student_number"),
    supabase.from("readiness_acknowledgements").select("student_id, acknowledged_at").eq("plan_id", plan.id),
    supabase.from("readiness_presences").select("student_id, presented_at").eq("plan_id", plan.id),
  ]);

  const ackBy = new Map((acks ?? []).map((a) => [a.student_id as string, a.acknowledged_at as string]));
  const presentBy = new Map((presences ?? []).map((p) => [p.student_id as string, p.presented_at as string]));
  const roster = (students ?? []).map((s) => ({
    id: s.id as string,
    name: `${String(s.student_number ?? "").padStart(2, "0")} ${s.war_name}`,
    ackAt: ackBy.get(s.id) ?? null,
    presentAt: presentBy.get(s.id) ?? null,
  }));
  // Confirmados primeiro, por ordem de confirmação; depois pendentes por número.
  roster.sort((a, b) =>
    a.ackAt && b.ackAt ? a.ackAt.localeCompare(b.ackAt) : a.ackAt ? -1 : b.ackAt ? 1 : 0,
  );
  const total = roster.length;
  const confirmed = roster.filter((r) => r.ackAt).length;
  const present = roster.filter((r) => r.presentAt).length;

  const host = headers().get("x-forwarded-host") ?? headers().get("host") ?? "";
  const link = `https://${host}/aluno/prontidao`;

  return (
    <div className="space-y-6">
      {plan.is_active && <AutoRefresh />}
      <header className="overflow-hidden rounded-lg bg-[#1f2616] text-stone-100 shadow-lg">
        <div className="h-2 bg-[repeating-linear-gradient(-45deg,#f97316_0_12px,#111_12px_24px)]" aria-hidden />
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.35em] text-orange-400">Prontidão · Plano de chamada</p>
            <h1 className="font-display text-3xl font-black uppercase">{plan.title}</h1>
            <p className="flex items-center gap-2 text-sm">
              <Radio className={`h-4 w-4 ${plan.is_active ? "animate-pulse text-red-400" : "text-stone-500"}`} aria-hidden />
              {plan.is_active ? (
                <span className="font-bold text-red-300">ATIVO desde {formatTime(plan.activated_at)} — visível aos cadetes</span>
              ) : (
                <span className="font-bold text-stone-300">DESATIVADO — oculto aos cadetes (menu e link)</span>
              )}
            </p>
          </div>
          <ActivationToggle planId={plan.id} active={plan.is_active} />
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <CopyLinkButton url={link} />
        <Link
          href="/coordenacao/prontidao/previa"
          className="inline-flex items-center gap-2 rounded-md border border-stone-400 px-4 py-2 text-sm font-semibold hover:bg-muted"
        >
          <Eye className="h-4 w-4" aria-hidden /> Prévia da tela do cadete
        </Link>
        <code className="break-all text-xs text-muted-foreground">{link}</code>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Efetivo" value={String(total)} detail="cadetes ativos" tone="border-stone-500" />
        <Stat
          label="Ciência"
          value={`${percent(confirmed, total)}%`}
          detail={`${confirmed} confirmados · ${total - confirmed} pendentes`}
          tone="border-orange-500"
        />
        <Stat
          label="Apresentação"
          value={`${percent(present, total)}%`}
          detail={`${present} apresentados na ABM`}
          tone="border-emerald-600"
        />
      </div>

      <section className="overflow-x-auto rounded-lg border bg-card">
        <h2 className="flex items-center gap-2 border-b px-4 py-3 font-display text-xl font-bold uppercase">
          <Users className="h-5 w-5" aria-hidden /> Relação nominal
          {plan.is_active && <span className="text-xs font-normal normal-case text-muted-foreground">(atualiza a cada 5 s)</span>}
        </h2>
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="p-3">Cadete</th>
              <th className="p-3">Ciência</th>
              <th className="p-3">Apresentação presencial</th>
            </tr>
          </thead>
          <tbody>
            {roster.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-3 font-semibold">{r.name}</td>
                <td className="p-3">
                  {r.ackAt ? (
                    <span className="rounded bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100">
                      CONFIRMOU · {formatTime(r.ackAt)}
                    </span>
                  ) : (
                    <span className="rounded bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800 dark:bg-amber-900 dark:text-amber-100">
                      PENDENTE
                    </span>
                  )}
                </td>
                <td className="p-3">
                  <PresenceToggle planId={plan.id} studentId={r.id} presentedAt={r.presentAt} name={r.name} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
