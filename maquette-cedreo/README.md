# Maquette — page d'accueil d'un logiciel de conception

Reconstruction **visuelle** (mise en page, grille, couleurs, typographie, responsive)
d'une page d'accueil de logiciel de conception de maisons, en Next.js 14 (App Router),
React 18 et Tailwind CSS 3. Textes réécrits, visuels remplacés par des emplacements :
aucun contenu ni asset du site d'origine n'est repris.

## Lancer en local

```bash
cd maquette-cedreo
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # version de production
npm run typecheck
```

## Structure

- `tailwind.config.ts` : tokens (couleurs `encre`, `primaire`, `accent`, `brume`, `discret` ; échelle `h1`/`h2`/`h3` fluide ; gouttière 72 px ; ruptures 640/768/1024/1280).
- `lib/contenu.ts` : tout le texte de démonstration.
- `components/ui/` : `Bouton`, `Conteneur`/`Section`/`LienTexte`, `Icones`, `Visuel`.
- `components/sections/` : `EnTete` (menus + burger), `Hero`, `Chiffres`, `Avantages`, `Fonctionnalites` (onglets), `Publics`, `Temoignages`, `BandeauFinal`, `Articles`, `PiedDePage`.
