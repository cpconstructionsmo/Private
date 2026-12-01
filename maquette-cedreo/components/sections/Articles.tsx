import { Section } from "../ui/Conteneur";
import { Visuel } from "../ui/Visuel";
import { articles } from "@/lib/contenu";

export function Articles() {
  return (
    <Section fond="brume">
      <div className="text-center">
        <h2 className="text-h2">Les articles les plus lus</h2>
        <p className="mx-auto mt-4 max-w-[1250px] text-lg text-discret">Retrouvez les nouveautés du logiciel, l’actualité de l’architecture 3D et des témoignages.</p>
      </div>
      <div className="mt-12 grid gap-10 md:grid-cols-3">
        {articles.map((a) => (
          <a key={a} href="#" className="group block text-center">
            <Visuel legende="Illustration de l’article" ratio="16/9" />
            <span className="mt-6 block text-primaire underline underline-offset-2 group-hover:text-encre">{a}</span>
          </a>
        ))}
      </div>
    </Section>
  );
}
