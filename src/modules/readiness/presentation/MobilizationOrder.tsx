import { Clock, MapPin, Package, Shirt, Siren } from "lucide-react";
import { ConfirmAcknowledgeButton } from "./ReadinessControls";

export interface ReadinessStudentView {
  planId: string;
  title: string;
  activationLabel: string;
  presentationLabel: string;
  uniform: string;
  materials: string[];
  instructions: string[];
  acknowledgedAt: string | null;
}

function Item({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 border-l-4 border-orange-500 bg-black/25 px-4 py-3">
      <span className="mt-0.5 text-orange-400">{icon}</span>
      <div>
        <p className="text-[0.7rem] font-bold uppercase tracking-[0.25em] text-stone-400">{label}</p>
        <p className="font-display text-2xl font-bold uppercase leading-tight text-stone-50">{value}</p>
      </div>
    </div>
  );
}

/** Ordem de mobilização. Sem previsão de término, atividades ou opção de recusa. */
export function MobilizationOrder({ plan, preview = false }: { plan: ReadinessStudentView; preview?: boolean }) {
  return (
    <section
      aria-labelledby="ordem-mobilizacao"
      className="mx-auto max-w-2xl overflow-hidden rounded-lg border border-stone-700 bg-[radial-gradient(circle_at_top,#3b4a2a_0%,#1f2616_55%,#141a0e_100%)] text-stone-100 shadow-2xl"
    >
      <div className="h-3 bg-[repeating-linear-gradient(-45deg,#f97316_0_14px,#111_14px_28px)]" aria-hidden />
      <div className="space-y-6 p-5 sm:p-8">
        <header className="space-y-3 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-orange-500 bg-orange-600/20">
            <Siren className="h-9 w-9 animate-pulse text-orange-400" aria-hidden />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.4em] text-orange-400">Prontidão · CBMAP · CFO</p>
          <h1 id="ordem-mobilizacao" className="font-display text-3xl font-black uppercase tracking-wide sm:text-4xl">
            {plan.title}
          </h1>
        </header>

        <div className="grid gap-3">
          <Item icon={<Siren className="h-5 w-5" />} label="Acionamento" value={plan.activationLabel} />
          <Item icon={<Clock className="h-5 w-5" />} label="Apresentação" value={plan.presentationLabel} />
          <Item icon={<Shirt className="h-5 w-5" />} label="Uniforme de apresentação" value={plan.uniform} />
        </div>

        <div className="space-y-3 rounded-md border border-stone-600 bg-black/30 p-4">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.25em] text-orange-400">
            <Package className="h-4 w-4" aria-hidden /> Materiais obrigatórios
          </p>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {plan.materials.map((material) => (
              <li key={material} className="flex gap-2 text-sm font-semibold text-stone-100">
                <span className="text-orange-400" aria-hidden>
                  ▸
                </span>
                {material}
              </li>
            ))}
          </ul>
        </div>

        {plan.instructions.map((instruction) => (
          <p
            key={instruction}
            className="flex items-start gap-2 rounded-md border-2 border-dashed border-orange-500/70 px-4 py-3 text-sm font-bold uppercase tracking-wide text-orange-200"
          >
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {instruction}
          </p>
        ))}

        <ConfirmAcknowledgeButton acknowledgedAt={plan.acknowledgedAt} preview={preview} />
      </div>
      <div className="h-3 bg-[repeating-linear-gradient(-45deg,#f97316_0_14px,#111_14px_28px)]" aria-hidden />
    </section>
  );
}
