import { Section, LienTexte } from "../ui/Conteneur";
import { Visuel } from "../ui/Visuel";
import { publics } from "@/lib/contenu";

export function Publics() {
  return (
    <Section fond="brume">
      <div className="text-center">
        <h2 className="text-h2">Pour les professionnels de la construction et de la rénovation</h2>
        <p className="mx-auto mt-4 max-w-[1100px] text-sm text-discret md:text-base">Un logiciel pour concevoir l’extérieur et l’intérieur de tous vos projets, du neuf à la rénovation.</p>
      </div>
      <div className="mt-12 grid gap-10 md:grid-cols-3">
        {publics.map((p) => (
          <article key={p.titre} className="text-center">
            <Visuel legende={p.titre} ratio="4/3" />
            <h3 className="mt-6 text-[1.5rem] font-black leading-snug">{p.titre}</h3>
            <p className="mt-3 text-sm">{p.texte}</p>
            <p className="mt-4 text-sm"><LienTexte>En savoir plus</LienTexte></p>
          </article>
        ))}
      </div>
    </Section>
  );
}
