import type { ReactNode } from "react";

// Largeur de page : 1440 px max, gouttière de 72 px en grand écran, 16 px sur mobile.
export function Conteneur({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-page px-4 md:px-8 lg:px-gouttiere ${className}`}>{children}</div>;
}

export function Section({ children, fond = "blanc", className = "", id }: {
  children: ReactNode; fond?: "blanc" | "brume"; className?: string; id?: string;
}) {
  return (
    <section id={id} className={`py-14 md:py-section ${fond === "brume" ? "bg-brume" : "bg-white"} ${className}`}>
      <Conteneur>{children}</Conteneur>
    </section>
  );
}

export const LienTexte = ({ href = "#", children }: { href?: string; children: ReactNode }) => (
  <a href={href} className="text-primaire transition-colors hover:text-encre hover:underline">{children}</a>
);
