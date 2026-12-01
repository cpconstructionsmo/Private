import { Conteneur } from "../ui/Conteneur";
import { Icone } from "../ui/Icones";
import { chiffres } from "@/lib/contenu";

export function Chiffres() {
  return (
    <section className="py-14 md:py-[100px]">
      <Conteneur className="grid gap-12 md:grid-cols-3">
        {chiffres.map((c) => (
          <div key={c.valeur} className="flex flex-col items-center text-center">
            <Icone nom={c.icone} taille={96} />
            <p className="mt-9 text-stat font-normal text-primaire">{c.valeur}</p>
            <p className="text-discret">{c.texte}</p>
          </div>
        ))}
      </Conteneur>
    </section>
  );
}
