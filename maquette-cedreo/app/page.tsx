import { EnTete } from "@/components/sections/EnTete";
import { Hero } from "@/components/sections/Hero";
import { Chiffres } from "@/components/sections/Chiffres";
import { Avantages } from "@/components/sections/Avantages";
import { Fonctionnalites } from "@/components/sections/Fonctionnalites";
import { Publics } from "@/components/sections/Publics";
import { Temoignages } from "@/components/sections/Temoignages";
import { BandeauFinal } from "@/components/sections/BandeauFinal";
import { Articles } from "@/components/sections/Articles";
import { PiedDePage } from "@/components/sections/PiedDePage";

export default function Accueil() {
  return (
    <>
      <EnTete />
      <main>
        <Hero /><Chiffres /><Avantages /><Fonctionnalites /><Publics />
        <Temoignages /><BandeauFinal /><Articles />
      </main>
      <PiedDePage />
    </>
  );
}
