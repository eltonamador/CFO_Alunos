"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NavLink, isNavLinkActive, type NavLinkProps } from "./NavLink";

export function MobileNavigation({ items }: { items: (NavLinkProps & { shortcut?: boolean })[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const shortcuts = items.length <= 4 ? items : items.filter((item) => item.shortcut);
  const otherItems = items.filter((item) => !shortcuts.includes(item));
  const otherActive = otherItems.some((item) => isNavLinkActive(pathname, item.href, item.exact));
  const count = otherItems.reduce((sum, item) => sum + (item.badge ?? 0), 0);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [open]);

  return (
    <nav
      aria-label="Navegação principal no celular"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto flex h-16 max-w-xl">
        {shortcuts.map((item) => (
          <NavLink key={item.href} {...item} variant="bottom" />
        ))}
        {otherItems.length > 0 && (
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger
              className={`relative flex flex-1 flex-col items-center justify-center gap-1 rounded-none text-xs font-semibold ${otherActive ? "text-primary" : "text-muted-foreground"}`}
            >
              {otherActive && (
                <span aria-hidden className="absolute inset-x-4 top-0 h-0.5 bg-primary" />
              )}
              <span className="relative">
                <Menu className="h-5 w-5" aria-hidden />
                {count > 0 && (
                  <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-brand-red-500 ring-2 ring-card" />
                )}
              </span>
              Menu
              {count > 0 && <span className="sr-only">, {count} avisos</span>}
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45" />
              <Dialog.Content
                aria-describedby={undefined}
                className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[85dvh] max-w-xl overflow-y-auto overscroll-contain rounded-t-2xl border bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-card-lg"
              >
                <div className="mb-3 flex items-center justify-between border-b pb-2">
                  <Dialog.Title className="font-display text-2xl font-semibold">Menu</Dialog.Title>
                  <Dialog.Close
                    aria-label="Fechar menu"
                    className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-muted"
                  >
                    <X size={20} aria-hidden />
                  </Dialog.Close>
                </div>
                <nav aria-label="Outros módulos" className="grid gap-1 sm:grid-cols-2">
                  {otherItems.map((item) => (
                    <NavLink
                      key={item.href}
                      {...item}
                      variant="menu"
                      onClick={() => setOpen(false)}
                    />
                  ))}
                </nav>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        )}
      </div>
    </nav>
  );
}
