import { canManageInternship } from "@/modules/internship-management/domain/access";
import Link from "next/link";
import Image from "next/image";
import {
  Home,
  Users,
  UsersRound,
  AlertTriangle,
  FileText,
  Search,
  GraduationCap,
  ClipboardList,
  Boxes,
  Folder,
  CalendarDays,
  Megaphone,
  ClipboardCheck,
  History,
  Info,
  LogOut,
  Siren,
  Plane,
  type LucideIcon,
} from "lucide-react";
import { logoutWithCleanup as logoutAction } from "@/modules/schedule-repository/presentation/logoutWithCleanup";
import type { SessionProfile } from "@/modules/identity/presentation/session";
import { Button } from "@/components/ui/Button";
import { NavLink } from "@/components/app/NavLink";
import { MobileNavigation } from "@/components/app/MobileNavigation";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { getStudentSigla } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  /** Usado apenas na barra inferior do celular, onde o espaço é apertado. */
  shortLabel?: string;
  shortcut?: boolean;
  icon: LucideIcon;
  exact?: boolean;
  badge?: number;
}

const NAV_BY_ROLE: Record<SessionProfile["role"], NavItem[]> = {
  coordenacao: [
    { href: "/coordenacao", shortcut: true, label: "Início", icon: Home, exact: true },
    { href: "/coordenacao/alunos", shortcut: true, label: "Alunos", icon: Users },
    { href: "/coordenacao/equipe", label: "Equipe", icon: UsersRound },
    {
      href: "/coordenacao/academico",
      label: "Gestão Acadêmica",
      shortLabel: "Acadêmico",
      icon: GraduationCap,
    },
    { href: "/coordenacao/escalas", label: "Escalas PDF", icon: Folder },
    {
      href: "/coordenacao/acompanhamento",
      label: "Acompanhamento",
      shortLabel: "Acomp.",
      icon: ClipboardCheck,
    },
    { href: "/coordenacao/operacional", label: "Operacional", icon: CalendarDays },
    { href: "/coordenacao/estagio", shortcut: true, label: "Estágio", icon: ClipboardList },
    { href: "/coordenacao/prontidao", label: "Prontidão", icon: Siren },
    { href: "/coordenacao/comunicados", label: "Comunicados", icon: Megaphone },
    { href: "/coordenacao/pendencias", label: "Pendências", icon: AlertTriangle },
    { href: "/coordenacao/relatorios", label: "Relatórios", icon: FileText },
    { href: "/coordenacao/historico", label: "Histórico", icon: History },
  ],
  secretaria: [
    { href: "/secretaria", label: "Início", icon: Home, exact: true },
    {
      href: "/secretaria/academico",
      label: "Gestão Acadêmica",
      shortLabel: "Acadêmico",
      icon: GraduationCap,
    },
    { href: "/secretaria/documentos", label: "Documentos", icon: Folder },
    { href: "/secretaria/relatorios", label: "Relatórios", icon: FileText },
  ],
  instrutor: [
    { href: "/instrutor", shortcut: true, label: "Buscar", icon: Search, exact: true },
    {
      href: "/instrutor/academico",
      shortcut: true,
      label: "Disciplinas e diário",
      shortLabel: "Acadêmico",
      icon: GraduationCap,
    },
    { href: "/instrutor/escalas", label: "Escalas PDF", icon: Folder },
    { href: "/instrutor/operacional", shortcut: true, label: "Operacional", icon: CalendarDays },
    { href: "/instrutor/turma", label: "Turma", icon: GraduationCap },
  ],
  aluno: [
    { href: "/aluno", shortcut: true, label: "Início", icon: Home, exact: true },
    {
      href: "/aluno/academico",
      label: "Minhas disciplinas",
      shortLabel: "Acadêmico",
      icon: GraduationCap,
    },
    {
      href: "/aluno/escalas",
      shortcut: true,
      label: "Escalas PDF",
      shortLabel: "Escalas",
      icon: Folder,
    },
    { href: "/aluno/operacional", label: "Operacional", icon: CalendarDays },
    { href: "/aluno/estagio", shortcut: true, label: "Meu Estágio", icon: ClipboardList },
    { href: "/aluno/comunicados", label: "Comunicados", icon: Megaphone },
    {
      href: "/aluno/acompanhamento",
      label: "Acompanhamento",
      shortLabel: "Acomp.",
      icon: ClipboardCheck,
    },
    { href: "/aluno/ficha", label: "Ficha", icon: ClipboardList },
    { href: "/aluno/documentos", label: "Documentos", icon: Folder },
    { href: "/aluno/materiais", label: "Materiais", icon: Boxes },
    { href: "/aluno/guia-transito", label: "Guia de Trânsito", shortLabel: "Trânsito", icon: Plane },
  ],
};

const ROLE_LABEL: Record<SessionProfile["role"], string> = {
  coordenacao: "Coordenação",
  secretaria: "Secretaria",
  instrutor: "Instrutor",
  aluno: "Aluno",
};

const ROLE_INITIALS: Record<SessionProfile["role"], string> = {
  coordenacao: "CO",
  secretaria: "SE",
  instrutor: "IN",
  aluno: "AL",
};

function getUserInitials(session: SessionProfile): string {
  if (session.role === "aluno" && session.warName) {
    return getStudentSigla(session.studentNumber, session.warName);
  }
  return ROLE_INITIALS[session.role];
}

function getUserDisplayName(session: SessionProfile): string {
  if (session.role === "aluno" && session.warName) {
    const num = session.studentNumber ? String(session.studentNumber).padStart(2, "0") : null;
    return num ? `${session.warName} — ${num}` : session.warName;
  }
  return session.fullName;
}

export function AppShell({
  session,
  unreadAnnouncements = 0,
  pendingFollowUps = 0,
  readinessActive = false,
  children,
}: {
  session: SessionProfile;
  unreadAnnouncements?: number;
  /** FO− aguardando manifestação (aluno) ou decisão (coordenação). */
  pendingFollowUps?: number;
  /** Cadete: plano de chamada ativo. Sem plano ativo, o item não existe no menu. */
  readinessActive?: boolean;
  children: React.ReactNode;
}) {
  const baseNav = [...NAV_BY_ROLE[session.role]];
  if (session.role === "aluno" && readinessActive) {
    baseNav.splice(1, 0, { href: "/aluno/prontidao", shortcut: true, label: "Prontidão", icon: Siren });
  }
  if (session.role === "aluno" && session.canPublishSchedules) {
    baseNav.splice(3, 0, {
      href: "/coordenacao/escalas",
      label: "Publicar escalas",
      shortLabel: "Publicar",
      icon: Folder,
    });
  }
  if (session.role === "aluno" && canManageInternship(session)) {
    baseNav.splice(5, 0, {
      href: "/coordenacao/estagio",
      label: "Administrar estágio",
      shortLabel: "Gestão estágio",
      icon: ClipboardList,
    });
  }
  const nav: NavItem[] = baseNav.map((item) => {
    if (item.href === "/aluno/comunicados" && unreadAnnouncements > 0) {
      return { ...item, badge: unreadAnnouncements };
    }
    if (item.href.endsWith("/acompanhamento") && pendingFollowUps > 0) {
      return { ...item, badge: pendingFollowUps };
    }
    return item;
  });
  const userInitials = getUserInitials(session);
  const userDisplayName = getUserDisplayName(session);

  return (
    <div className="flex min-h-svh bg-background">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-card p-3 focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Pular para o conteúdo
      </a>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-[var(--academy-navy)] text-white lg:flex">
        <Link
          href={`/${session.role}`}
          className="flex min-h-20 shrink-0 items-center gap-2.5 border-b border-white/15 px-4 focus-visible:outline-white"
        >
          <Image src="/brasao-abm-256.png" alt="ABM" width={44} height={44} priority />
          <div>
            <p className="font-display text-2xl font-semibold leading-none">CFO Alunos</p>
            <p className="mt-1 text-xs font-medium text-white/70">Academia de Bombeiro Militar</p>
          </div>
        </Link>

        <nav
          aria-label="Navegação principal"
          className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-3 py-3"
        >
          {nav.map((item) => (
            <NavLink
              key={item.href}
              href={item.href}
              label={item.label}
              exact={item.exact}
              badge={item.badge}
              icon={<item.icon className="h-4 w-4" aria-hidden />}
            />
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/15 px-4 py-3">
          <div className="mb-1 flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/20 font-display text-base font-semibold">
              {userInitials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{userDisplayName}</p>
              <p className="text-xs text-white/70">{ROLE_LABEL[session.role]}</p>
            </div>
            <ThemeToggle
              showLabel={false}
              className="text-white/80 hover:bg-white/10 hover:text-white focus-visible:ring-white"
            />
          </div>
          <div className="flex items-center justify-between gap-1">
            <Link
              href="/sobre"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-sm text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-white"
            >
              <Info size={16} aria-hidden /> Sobre o aplicativo
            </Link>
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="px-2 text-white/80 hover:bg-white/10 hover:text-white focus-visible:ring-white"
              >
                <LogOut size={15} aria-hidden /> Sair
              </Button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 bg-[var(--academy-navy)] pt-[env(safe-area-inset-top)] text-white lg:hidden">
          <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-5">
            <Link
              href={`/${session.role}`}
              className="inline-flex min-h-11 items-center gap-2 focus-visible:outline-white"
            >
              <Image src="/brasao-abm-256.png" alt="ABM" width={32} height={32} />
              <span className="font-display text-xl font-semibold">CFO Alunos</span>
            </Link>
            <div className="flex items-center">
              <Link
                href="/sobre"
                aria-label="Sobre o aplicativo"
                title="Sobre o aplicativo"
                className="flex h-11 w-11 items-center justify-center rounded-md text-white/80 hover:bg-white/10 focus-visible:outline-white"
              >
                <Info size={18} aria-hidden />
              </Link>
              <ThemeToggle
                showLabel={false}
                className="text-white/80 hover:bg-white/10 hover:text-white focus-visible:ring-white"
              />
              <form action={logoutAction}>
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  className="text-white/80 hover:bg-white/10 hover:text-white focus-visible:ring-white"
                >
                  Sair
                </Button>
              </form>
            </div>
          </div>
        </header>

        <main
          id="conteudo"
          tabIndex={-1}
          className="mx-auto w-full max-w-[100rem] flex-1 px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:py-8 xl:px-10"
        >
          {children}
        </main>
      </div>
      <MobileNavigation
        items={nav.map(({ icon: Icon, ...item }) => ({
          ...item,
          icon: <Icon className="h-5 w-5" aria-hidden />,
        }))}
      />
    </div>
  );
}
