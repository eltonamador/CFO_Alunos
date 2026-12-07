import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NavLink } from "./NavLink";

vi.mock("next/navigation", () => ({ usePathname: () => "/coordenacao/estagio" }));

function Navigation({ count }: { count: number }) {
  const props = {
    href: "/coordenacao/acompanhamento",
    label: "Acompanhamento",
    icon: <svg aria-hidden />,
    badge: count,
  };
  return <><NavLink {...props} /><NavLink {...props} variant="bottom" /></>;
}

describe("avisos da navegação após uma atualização", () => {
  it("mantém a mesma contagem no menu de desktop e celular", () => {
    render(<Navigation count={12} />);
    expect(screen.getAllByLabelText("12 não lidos")).toHaveLength(2);
    expect(screen.getAllByText("9+")).toHaveLength(2);
  });

  it("remove os avisos dos dois menus quando as pendências são concluídas", () => {
    const { rerender } = render(<Navigation count={2} />);
    expect(screen.getAllByLabelText("2 não lidos")).toHaveLength(2);
    rerender(<Navigation count={0} />);
    expect(screen.queryByLabelText("2 não lidos")).not.toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });
});
