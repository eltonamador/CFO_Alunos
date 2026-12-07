import Image from "next/image";
import { LockKeyhole } from "lucide-react";
import { ThemeToggle } from "@/components/app/ThemeToggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-6xl flex-col justify-center px-4 py-5 sm:px-8 sm:py-10 lg:px-12">
      <header className="mb-5 flex items-center justify-between gap-4 sm:mb-7">
        <div className="flex items-center gap-3">
          <Image src="/brasao-abm-256.png" width={42} height={42} alt="ABM" priority />
          <div className="leading-tight">
            <p className="text-sm font-semibold">Academia de Bombeiro Militar</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Corpo de Bombeiros Militar do Amapá
            </p>
          </div>
        </div>
        <ThemeToggle showLabel={false} />
      </header>

      <div className="overflow-hidden rounded-xl border bg-card shadow-card-md md:grid md:grid-cols-[1fr_1.06fr]">
        <section className="academy-panel relative isolate flex items-center gap-4 overflow-hidden px-5 py-6 text-white sm:px-8 md:min-h-[31rem] md:flex-col md:items-start md:justify-between md:gap-12 md:p-10 lg:p-12">
          <div className="academy-pennant">
            <Image
              src="/brasao-efo-256.png"
              alt="Brasão da Escola de Formação de Oficiais"
              width={140}
              height={140}
              priority
              className="h-14 w-14 object-contain sm:h-16 sm:w-16 md:h-28 md:w-28"
            />
          </div>
          <div className="relative">
            <h1 className="font-display text-[2.4rem] font-semibold leading-none md:text-7xl">
              CFO Alunos
            </h1>
            <p className="mt-1.5 text-sm text-white/80 md:mt-4 md:text-lg">
              Escola de Formação de Oficiais
            </p>
          </div>
        </section>
        <div className="flex items-center px-5 py-7 sm:p-8 md:p-10 lg:p-12">
          <div className="mx-auto w-full max-w-sm">{children}</div>
        </div>
      </div>
      <footer className="mt-4 flex items-center justify-between gap-4 px-1 text-xs font-medium text-muted-foreground sm:mt-6">
        <span className="flex items-center gap-1.5">
          <LockKeyhole size={14} aria-hidden /> Acesso restrito
        </span>
        <span>Turma CFO 2026.1</span>
      </footer>
    </main>
  );
}
