import { Conteneur } from "../ui/Conteneur";
import { Icone } from "../ui/Icones";
import { Visuel } from "../ui/Visuel";
import { avantages } from "@/lib/contenu";

// Bloc image pleine largeur à gauche, titre à droite ; trois cartes blanches dessous.
export function Avantages() {
  return (
    <section className="relative bg-brume pb-14 md:pb-[120px]">
      {/* Bande blanche derrière l'image : la zone grise ne démarre que 107 px plus bas (desktop). */}
      <div className="absolute inset-x-0 top-0 hidden h-[107px] bg-white lg:block" aria-hidden="true" />
      <div className="relative grid lg:grid-cols-2">
        <div className="relative lg:h-[356px]">
          <Visuel legende="Visuel du projet" ratio="578/356" className="w-full lg:h-full lg:w-[578px]" />
          <div className="visuel-vide absolute left-[72px] top-[197px] hidden h-[212px] w-[411px] border bg-white lg:block" />
        </div>
        <div className="flex flex-col justify-center px-4 py-10 md:px-8 lg:min-h-[356px] lg:pl-4 lg:pr-[72px] lg:py-0">
          <h2 className="text-h2">Des coûts maîtrisés. Une rentabilité accrue.</h2>
          <p className="mt-3 max-w-[620px]">Gagnez du temps sur le dessin et le chiffrage, puis présentez rapidement un projet complet. Gardez la main sur les coûts jusqu’à l’exécution.</p>
        </div>
      </div>
      <Conteneur className="mt-10 grid gap-8 md:grid-cols-3 lg:mt-[129px]">
        {avantages.map((a) => (
          <article key={a.titre} className="bg-white p-8 text-center lg:p-12">
            <div className="flex justify-center"><Icone nom={a.icone} taille={72} /></div>
            <h3 className="mt-4 text-[1.5rem] font-black leading-snug">{a.titre}</h3>
            <p className="mt-5 border-l-4 border-primaire pl-4 text-left leading-6">{a.texte}</p>
          </article>
        ))}
      </Conteneur>
    </section>
  );
}
