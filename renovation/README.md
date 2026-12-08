# CP RENOVATION — préchiffrage rénovation (V0.9)

Outil **séparé du CRM** et du relevé de visite, dédié à la rénovation : un seul
dossier `renovation/`, sans dépendance ni compilation (`index.html`).

- `moteur.js` : métrés d'une pièce (sol, murs bruts/nets, plinthes, plafond,
  corrections manuelles), lignes de budget, totaux en centimes, TVA ventilée par
  taux, import CSV du catalogue, recherche tolérante.
- `compositions.js` : compositions de travaux **sans prix** (peinture, sol,
  doublage, cloison, salle de bains, électricité) avec leurs questions.
- Les prix (grille d'avril 2026, HT) s'importent depuis l'appareil
  (onglet « Tarifs », CSV `Code;Désignation;Unité;PU`) et **ne sont jamais dans
  le dépôt public**. Sans article lié, une ligne reste « à confirmer » ; aucune
  marge n'est appliquée.
- Dossier gardé sur l'appareil (localStorage), export / import JSON, impression PDF.

Tests : `node renovation/tests/t_moteur.js` ; parcours Chromium :
`cd tests && node ../renovation/tests/parcours_navigateur.js`.

Pas encore fait : lecture des scans OpenPlan 3D, synchronisation iPhone / PC,
PWA hors ligne, TVA par ligne dans l'interface (le moteur la gère déjà).
