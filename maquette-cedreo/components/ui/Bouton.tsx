import type { ReactNode } from "react";

// Boutons à angles droits, 42 px de haut : plein (magenta) ou contour (blanc).
const variantes = {
  plein: "bg-accent border-accent text-white hover:bg-accent-fonce hover:border-accent-fonce",
  contour: "bg-transparent border-white text-white hover:bg-white hover:text-encre",
};

export function Bouton({ href = "#", variante = "plein", children, className = "" }: {
  href?: string; variante?: keyof typeof variantes; children: ReactNode; className?: string;
}) {
  return (
    <a href={href} className={`inline-flex h-[42px] items-center border px-5 text-base transition-colors ${variantes[variante]} ${className}`}>
      {children}
    </a>
  );
}
