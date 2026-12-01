"use client";
import { useState } from "react";
import { Bouton } from "../ui/Bouton";
import { Chevron } from "../ui/Icones";
import { marque, navigation } from "@/lib/contenu";

// Barre de 92 px. Desktop : liens + menus au survol/focus ; mobile : burger plein écran.
export function EnTete() {
  const [ouvert, setOuvert] = useState(false);
  return (
    <header className="sticky top-0 z-50 bg-encre text-white">
      <div className="mx-auto flex h-[70px] max-w-page items-center justify-between px-4 md:px-8 lg:h-[92px] lg:px-gouttiere">
        <a href="#" className="flex items-center gap-3 text-2xl font-light tracking-[.04em] lg:text-[30px]">
          <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-primaire text-primaire lg:h-[52px] lg:w-[52px] shrink-0">▲</span>
          {marque.nom.toUpperCase()}
        </a>

        <nav className="hidden items-center gap-8 lg:flex" aria-label="Principal">
          {navigation.map((n) => (
            <div key={n.label} className="group relative">
              <a href="#" className="flex items-center gap-2 py-3 font-medium hover:text-primaire">
                {n.label}{n.enfants && <Chevron />}
              </a>
              {n.enfants && (
                <ul className="invisible absolute left-0 top-full w-[280px] bg-encre opacity-0 shadow-xl transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                  {n.enfants.map((e) => (
                    <li key={e}><a href="#" className="block px-4 py-2 font-medium hover:bg-white/10 hover:text-primaire">{e}</a></li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </nav>

        <div className="hidden items-center gap-4 lg:flex">
          <Bouton variante="contour">Se connecter</Bouton>
          <Bouton>Demander une démo</Bouton>
        </div>

        <button className="lg:hidden" aria-label="Menu" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
          <svg width="28" height="28" viewBox="0 0 28 28" stroke="#fff" strokeWidth="3" strokeLinecap="round">
            {ouvert ? <path d="M6 6l16 16M22 6L6 22" /> : <path d="M3 7h22M3 14h22M3 21h22" />}
          </svg>
        </button>
      </div>

      {ouvert && (
        <div className="max-h-[calc(100vh-70px)] overflow-y-auto border-t border-white/10 px-4 pb-6 lg:hidden">
          {navigation.map((n) => (
            <details key={n.label} className="border-b border-white/10">
              <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-medium">
                {n.label}{n.enfants && <Chevron />}
              </summary>
              {n.enfants?.map((e) => <a key={e} href="#" className="block py-2 pl-4 text-white/80">{e}</a>)}
            </details>
          ))}
          <div className="mt-6 flex flex-col gap-3"><Bouton variante="contour">Se connecter</Bouton><Bouton>Demander une démo</Bouton></div>
        </div>
      )}
    </header>
  );
}
