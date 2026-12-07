"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export interface NavLinkProps {
  href: string;
  label: string;
  /** Rótulo curto usado só na barra inferior, onde o espaço é apertado. */
  shortLabel?: string;
  icon?: React.ReactNode;
  variant?: "sidebar" | "bottom" | "menu";
  exact?: boolean;
  onClick?: () => void;
  badge?: number;
}

export function isNavLinkActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function UnreadDot({ count }: { count: number }) {
  if (count <= 0) return null;
  const label = count > 9 ? "9+" : String(count);
  return (
    <span
      aria-label={`${count} não lido${count > 1 ? "s" : ""}`}
      className={cn(
        "absolute flex items-center justify-center rounded-full bg-brand-red-700 font-sans font-bold leading-none text-white",
        count > 9
          ? "right-[-6px] top-[-4px] h-4 min-w-[1rem] px-1 text-[9px]"
          : "right-[-5px] top-[-4px] h-4 w-4 text-[9px]",
      )}
    >
      {label}
    </span>
  );
}

export function NavLink({
  href,
  label,
  shortLabel,
  icon,
  variant = "sidebar",
  exact,
  badge = 0,
  onClick,
}: NavLinkProps) {
  const pathname = usePathname();
  const active = isNavLinkActive(pathname, href, exact);

  if (variant === "bottom") {
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        aria-label={badge > 0 ? `${label}, ${badge} avisos` : label}
        className={cn(
          "relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-xs font-semibold transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          active
            ? "text-primary"
            : "text-muted-foreground hover:bg-secondary hover:text-foreground",
        )}
      >
        {active && <span aria-hidden className="absolute inset-x-4 top-0 h-0.5 bg-primary" />}
        <span className="relative">
          {icon}
          <UnreadDot count={badge} />
        </span>
        <span className="w-full truncate text-center">{shortLabel ?? label}</span>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={cn(
        "group relative flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        variant === "menu"
          ? active
            ? "bg-primary/10 font-semibold text-primary"
            : "text-foreground hover:bg-secondary"
          : active
            ? "bg-white/10 font-semibold text-white"
            : "text-white/80 hover:bg-white/10 hover:text-white",
        variant === "sidebar" && "focus-visible:outline-white",
      )}
    >
      {active && variant === "sidebar" && (
        <span
          aria-hidden
          className="absolute inset-y-3 left-0 w-[3px] rounded-r bg-[var(--academy-gold)]"
        />
      )}
      {icon && (
        <span className="relative shrink-0">
          {icon}
          <UnreadDot count={badge} />
        </span>
      )}
      <span>{label}</span>
    </Link>
  );
}
