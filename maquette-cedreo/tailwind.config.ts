import type { Config } from "tailwindcss";

// Tokens de design relevés sur la page de référence (1440 px de large).
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    // Points de rupture : le menu passe en burger sous 1024 px.
    screens: { sm: "640px", md: "768px", lg: "1024px", xl: "1280px" },
    extend: {
      colors: {
        encre: "#121721",        // fond de l'en-tête, du pied de page, texte courant
        primaire: "#00ada5",     // turquoise : liens, chiffres, icônes
        accent: "#c80d77",       // magenta : boutons d'appel à l'action, bandeau final
        "accent-fonce": "#a90b64",
        brume: "#f0f6f7",        // gris très clair des sections alternées
        discret: "#575757",      // texte secondaire
      },
      fontFamily: { sans: ["Lato", "system-ui", "sans-serif"] },
      fontSize: {
        // [taille, hauteur de ligne] — H1/H2/H3 en 900, comme la référence.
        h1: ["clamp(2rem, 1.2rem + 2.6vw, 3.15rem)", { lineHeight: "1.2", fontWeight: "900" }],
        h2: ["clamp(1.75rem, 1.1rem + 2.1vw, 2.81rem)", { lineHeight: "1.4", fontWeight: "900" }],
        h3: ["clamp(1.4rem, 1.1rem + 1vw, 1.84rem)", { lineHeight: "1.4", fontWeight: "900" }],
        lead: ["1.25rem", { lineHeight: "1.5" }],
        stat: ["2.625rem", { lineHeight: "1.5" }],
      },
      maxWidth: { page: "1440px" },
      spacing: { gouttiere: "72px", section: "100px" },
      boxShadow: { visuel: "0 18px 40px -12px rgba(0,0,0,.55)" },
    },
  },
  plugins: [],
};
export default config;
