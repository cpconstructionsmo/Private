import { Bouton } from "../ui/Bouton";

export function BandeauFinal() {
  return (
    <section className="bg-accent py-16 text-center text-white md:py-[100px]">
      <h2 className="text-h2">Vos projets complets<br />conçus en moins de 2 heures.</h2>
      <div className="mt-9"><Bouton variante="contour">Demander une démo</Bouton></div>
      <p className="mt-6"><a href="#" className="hover:underline">Consulter les tarifs</a></p>
    </section>
  );
}
