import Link from "next/link";
import { buildBorisDemo } from "../domain/borisDemo";

export function BorisDemoHomeCard({ now }: { now: Date }) {
  const future = buildBorisDemo(now).shifts[0]!;
  const start = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Belem",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(future.startsAt));
  return (
    <section className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
      <p className="font-display text-lg font-bold">Meu estágio · simulação de Boris</p>
      <p className="mt-1">
        Próximo plantão fictício: {future.activityName} no {future.siteName}, {start}. Os exemplos
        não entram na escala nem na carga da turma.
      </p>
      <Link href="/aluno/estagio" className="mt-2 inline-block font-semibold underline">
        Ver meus cenários de estágio
      </Link>
    </section>
  );
}
