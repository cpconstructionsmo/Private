import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Maquette — logiciel de conception de maisons",
  description: "Maquette Next.js / Tailwind d'une page d'accueil de logiciel de conception, à des fins de démonstration.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="fr"><body>{children}</body></html>);
}
