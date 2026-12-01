// Emplacement d'image : aucun asset du site d'origine n'est repris.
export function Visuel({ legende, ratio = "16/10", className = "" }: { legende: string; ratio?: string; className?: string }) {
  return (
    <div role="img" aria-label={legende} style={{ aspectRatio: ratio }}
      className={`visuel-vide flex items-center justify-center border border-primaire/20 p-4 text-center text-sm text-discret ${className}`}>
      {legende}
    </div>
  );
}
