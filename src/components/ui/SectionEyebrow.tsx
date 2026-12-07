import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Contexto secundário de uma seção.
 * Uso: <SectionEyebrow>Identificação</SectionEyebrow>
 */
export function SectionEyebrow({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn(
        "section-eyebrow",
        className,
      )}
      {...props}
    />
  );
}
