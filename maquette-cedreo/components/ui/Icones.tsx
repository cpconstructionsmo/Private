// Icônes filaires dessinées pour la maquette (trait turquoise, 2 px).
import type { ReactElement } from "react";

const chemins: Record<string, ReactElement> = {
  horloge: <><circle cx="32" cy="32" r="24" strokeDasharray="120 30" /><path d="M32 18v15l9 6" /></>,
  tirelire: <><path d="M14 36c0-9 8-16 20-16s18 6 18 14-5 12-10 13v5h-7v-4H27v4h-7v-6c-4-2-6-6-6-10z" /><circle cx="42" cy="32" r="1.5" /></>,
  courbe: <><path d="M10 54V40M22 54V34M34 54V28M46 54V20" strokeWidth="3" /><path d="M10 30l14-10 12 4 18-14" /></>,
  cycle: <><path d="M12 30a20 20 0 0 1 34-12" /><path d="M46 8v10H36" /><path d="M52 34a20 20 0 0 1-34 12" /><path d="M18 56V46h10" /></>,
  calcul: <><rect x="12" y="8" width="40" height="48" rx="3" /><path d="M20 20h10M25 15v10M36 20h10M20 38h10M20 46h10M36 40h10M36 46h10" /></>,
  equipe: <><circle cx="32" cy="22" r="9" /><path d="M10 52c0-6 5-9 10-9M54 52c0-6-5-9-10-9M22 52c0-6 4-10 10-10s10 4 10 10" /></>,
};

export function Icone({ nom, taille = 80 }: { nom: string; taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 64 64" fill="none" stroke="#00ada5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {chemins[nom]}
    </svg>
  );
}

export const Chevron = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 5l5 5 5-5" /></svg>
);
export const Coche = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#00ada5" /><path d="M5 9.2l2.6 2.6L13 6.4" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
);
export const Fleche = () => (
  <svg width="18" height="14" viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M1 7h15M10 1l6 6-6 6" /></svg>
);
export const Lecture = () => (
  <svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="#fff" strokeWidth="1.6" aria-hidden="true"><path d="M10 7l13 8-13 8z" /></svg>
);
