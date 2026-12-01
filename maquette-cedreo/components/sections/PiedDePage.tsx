import { Conteneur } from "../ui/Conteneur";
import { Chevron } from "../ui/Icones";
import { marque, piedColonnes } from "@/lib/contenu";

export function PiedDePage() {
  return (
    <footer className="bg-encre py-14 text-white">
      <Conteneur>
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-12">
          <p className="leading-6">Maquette de démonstration d’une page d’accueil de logiciel de conception. <strong>Tout-en-un, de la conception à l’exécution.</strong> Texte fictif.</p>
          <div>
            <p className="leading-6">Ce second paragraphe illustre la colonne de droite du pied de page, avec un lien d’appel.</p>
            <p className="mt-4"><a href="#" className="text-primaire hover:underline">Contactez-nous pour plus d’informations.</a></p>
          </div>
        </div>
        <hr className="my-12 border-white/80" />
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
          {piedColonnes.map((col) => (
            <ul key={col[0]} className="space-y-1">
              {col.map((l) => <li key={l}><a href="#" className="hover:text-primaire hover:underline">{l}</a></li>)}
            </ul>
          ))}
        </div>
        <div className="mt-12 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-24"><span className="flex items-center gap-2">Français <Chevron /></span><span className="hidden lg:inline">Suivez-nous</span></div>
          <p>{marque.pied} <a href="#" className="ml-3 underline">Mentions légales</a> - <a href="#" className="underline">Confidentialité</a></p>
        </div>
      </Conteneur>
    </footer>
  );
}
