import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MobileNavigation } from "./MobileNavigation";

vi.mock("next/navigation", () => ({ usePathname: () => "/coordenacao/estagio/agenda" }));

const shortcuts = [
  { href: "/aluno", label: "Início", shortcut: true, exact: true },
  { href: "/aluno/escalas", label: "Escalas", shortcut: true },
  { href: "/aluno/estagio", label: "Meu Estágio", shortcut: true },
];
const extra = { href: "/aluno/comunicados", label: "Comunicados", badge: 3 };

afterEach(() => vi.unstubAllGlobals());

describe("navegação no celular", () => {
  it("mostra diretamente todos os destinos que cabem na barra", () => {
    render(<MobileNavigation items={[...shortcuts, extra]} />);
    expect(screen.getAllByRole("link")).toHaveLength(4);
    expect(screen.getByRole("link", { name: /Comunicados/ })).toHaveAttribute("href", extra.href);
    expect(screen.queryByRole("button", { name: /Menu/ })).not.toBeInTheDocument();
  });

  it("mantém avisos e destinos delegados acessíveis no menu", () => {
    vi.stubGlobal("matchMedia", () => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const delegated = { href: "/coordenacao/estagio", label: "Administrar estágio" };
    render(<MobileNavigation items={[...shortcuts, extra, delegated]} />);
    expect(screen.getAllByRole("link")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: /Menu.*3 avisos/ }));
    const menu = within(screen.getByRole("dialog", { name: "Menu" }));
    expect(menu.getByRole("link", { name: /Comunicados/ })).toHaveAttribute("href", extra.href);
    expect(menu.getByRole("link", { name: delegated.label })).toHaveAttribute("aria-current", "page");
    fireEvent.click(menu.getByRole("button", { name: "Fechar menu" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
