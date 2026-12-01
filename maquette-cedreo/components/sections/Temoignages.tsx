import { Section, LienTexte } from "../ui/Conteneur";
import { Visuel } from "../ui/Visuel";
import { temoignages } from "@/lib/contenu";

export function Temoignages() {
  return (
    <>
      <Section>
        <div className="grid gap-10 lg:grid-cols-2">
          <Visuel legende="Portrait client" ratio="1/1" className="max-h-[560px]" />
          <div>
            <h2 className="text-h2">Ils nous font confiance</h2>
            <div className="mt-10 space-y-10 lg:pl-[116px]">
              {temoignages.map((t) => (
                <article key={t.titre}>
                  <p className="text-sm font-bold text-primaire">{t.auteur}</p>
                  <h3 className="mt-1 text-h3">{t.titre}</h3>
                  <p className="mt-4 text-sm leading-6">{t.citation}</p>
                  <p className="mt-3 text-right text-sm"><LienTexte>Lire l’interview complète</LienTexte></p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section>
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="lg:text-right">
            <h2 className="text-h2">Rendus 3D photoréalistes</h2>
            <p className="mt-4 text-sm leading-6">Illustrez vos idées avec des visuels 3D réalistes et découvrez ce que réalisent les utilisateurs.</p>
            <p className="mt-4 text-sm"><LienTexte>Explorer la galerie</LienTexte></p>
          </div>
          <Visuel legende="Galerie de rendus 3D" ratio="16/10" />
        </div>
      </Section>
    </>
  );
}
