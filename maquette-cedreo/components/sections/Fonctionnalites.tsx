"use client";
import { useState } from "react";
import { Section, LienTexte } from "../ui/Conteneur";
import { Coche, Fleche } from "../ui/Icones";
import { Visuel } from "../ui/Visuel";
import { onglets } from "@/lib/contenu";

// Quatre onglets numérotés ; l'actif a un filet turquoise de 4 px. Défilement horizontal sur mobile.
export function Fonctionnalites() {
  const [actif, setActif] = useState(0);
  const o = onglets[actif];
  return (
    <Section id="fonctionnalites">
      <div className="text-center">
        <h2 className="text-h2">Une conception plus rapide de vos projets</h2>
        <p className="mx-auto mt-4 max-w-[1130px] text-sm text-discret md:text-base">Tout ce qu’il faut pour concevoir un projet de maison, du premier croquis à l’exécution : dessin, visuels 3D, documents et chiffrage.</p>
        <p className="mt-5"><LienTexte>Explorer toutes les fonctionnalités</LienTexte></p>
      </div>

      <div role="tablist" className="mt-12 flex overflow-x-auto border-b border-neutral-200">
        {onglets.map((t, i) => (
          <button key={t.titre} role="tab" aria-selected={i === actif} onClick={() => setActif(i)}
            className={`flex flex-1 shrink-0 items-center justify-center gap-3 whitespace-nowrap border-b-4 px-4 py-6 text-primaire transition-colors hover:text-encre ${i === actif ? "border-primaire" : "border-transparent"}`}>
            <span className={`grid h-[26px] w-[26px] place-items-center rounded-full text-sm text-white ${i === actif ? "bg-primaire" : "bg-neutral-600"}`}>{i + 1}</span>
            {t.titre}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-12 grid items-center gap-10 lg:grid-cols-2">
        <div>
          <p>{o.intro}</p>
          <ul className="mt-5 space-y-2">
            {o.puces.map((p) => <li key={p} className="flex items-center gap-2"><Coche />{p}</li>)}
          </ul>
          <a href="#" className="mt-5 inline-flex items-center gap-2 text-primaire hover:text-encre">En savoir plus <Fleche /></a>
        </div>
        <Visuel legende={`Illustration : ${o.titre}`} ratio="16/10" />
      </div>
    </Section>
  );
}
