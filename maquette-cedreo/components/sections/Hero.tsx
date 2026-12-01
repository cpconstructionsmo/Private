import { Bouton } from "../ui/Bouton";
import { Conteneur } from "../ui/Conteneur";
import { Lecture } from "../ui/Icones";

// Héros : texte à gauche (~55 %), maquette d'écrans à droite ; empilés sur mobile.
export function Hero() {
  return (
    <section className="hero-fond text-white">
      <Conteneur className="grid items-center gap-8 py-10 lg:grid-cols-[1.35fr_1fr] lg:py-0 lg:min-h-[507px]">
        <div>
          <h1 className="text-h1">La solution tout-en-un<br className="hidden md:block" /> de la conception à l’exécution</h1>
          <p className="mt-3 max-w-[733px] text-lead">
            Le logiciel de conception de maisons<br className="hidden md:block" /> pour les professionnels de la construction et de la rénovation.
          </p>
          <Bouton className="mt-9">Demander une démo</Bouton>
        </div>

        {/* Composition de trois fenêtres superposées, sans image tierce. */}
        <div className="relative mx-auto aspect-[690/440] w-full max-w-[690px]" role="img" aria-label="Aperçu de l'application : plan, coupe et rendu 3D">
          <div className="absolute left-[8%] top-0 h-[62%] w-[56%] rounded-t-lg border-4 border-neutral-800 bg-white shadow-visuel"><div className="visuel-vide h-full" /></div>
          <div className="absolute right-0 top-[18%] h-[52%] w-[48%] bg-white shadow-visuel"><div className="visuel-vide h-full" /></div>
          <div className="absolute bottom-0 left-[15%] h-[50%] w-[48%] bg-neutral-700 shadow-visuel" style={{ backgroundImage: "linear-gradient(160deg,#7a5a3c,#2c3a2c)" }}>
            <span className="absolute left-1/2 top-1/2 grid h-[80px] w-[80px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-primaire/90 transition hover:scale-105 max-lg:h-[44px] max-lg:w-[44px]"><Lecture /></span>
          </div>
        </div>
      </Conteneur>
    </section>
  );
}
