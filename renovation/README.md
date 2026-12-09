# CP RENOVATION — préchiffrage rénovation (V0.9)

Outil **séparé du CRM** et du relevé de visite, dédié à la rénovation : un seul
dossier `renovation/`, sans dépendance ni compilation (`index.html`).

- `moteur.js` : métrés d'une pièce (sol, murs bruts/nets, plinthes, plafond,
  corrections manuelles), lignes de budget, totaux en centimes, TVA ventilée par
  taux, import CSV du catalogue, recherche tolérante.
- `compositions.js` : 8 compositions de travaux **sans prix** (peinture, sol, doublage, cloison,
  salle de bains, électricité, plomberie, menuiseries) avec leurs questions ; les menuiseries
  prennent leurs quantités dans les portes et fenêtres de la pièce (donc du scan). Le pack
  « Rénovation complète du logement » (`PACKS`) ajoute à chaque pièce les travaux habituels
  d'après son nom (salle de bains → `sdb`, cuisine / WC → plomberie…), après aperçu, sans
  jamais retirer ni modifier une composition déjà choisie. Chaque composition peut porter sa TVA
  (« TVA de ce poste ») ; dans le budget, une ligne se corrige (qté, prix, TVA), se **retire**
  (rétablissable) ou s'ajoute à la main (**ligne libre**, lot « Divers », prix vide = à confirmer).
- `scan.js` : lecteur d'export **OpenPlan 3D** (Apple RoomPlan, fichier accepté même sans
  extension). Onglet « Pièces » › « 📡 Importer un scan ». La lecture du scan est faite par
  `releve/moteur/convertisseur.js` (déjà éprouvé sur des scans réels, donc non réécrit : ne pas
  le déplacer sans adapter `index.html`). Pièces rectangulaires → longueur × largeur ;
  pièces en L ou irrégulières → surface et périmètre du contour, en correction visible ; portes,
  fenêtres et passages déduits des murs. Rien n'est corrigé en silence : côtés estimés, forme
  irrégulière et porte vue deux fois dans un coin sont signalés, les pièces s'ajoutent sans
  rien écraser, et l'aperçu demande confirmation.
- Les prix (grille d'avril 2026, HT) s'importent depuis l'appareil
  (onglet « Tarifs », CSV `Code;Désignation;Unité;PU`) et **ne sont jamais dans
  le dépôt public**. Sans article lié, une ligne reste « à confirmer » ; aucune
  marge n'est appliquée.
- TVA par ligne : chaque ligne du budget a son taux (5,5 / 10 / 20 %, ou « Projet » = taux général),
  et un menu change toute une pièce d'un coup. Un taux choisi sur une ligne ne bouge plus quand on
  change le taux général ; le total ventile la TVA par taux, arrondie par taux à la fin.
- Dossier gardé sur l'appareil (localStorage), export / import JSON, impression PDF.

Tests : `node renovation/tests/t_moteur.js`, `node renovation/tests/t_scan.js`, `node renovation/tests/t_compositions.js` ; Chromium :
`cd tests && node ../renovation/tests/parcours_navigateur.js` et `…/scan_navigateur.js`, `…/tva_navigateur.js`, `…/compositions_navigateur.js`
(scans fictifs de `tests/releve_scan_fictif.js`, aucune donnée client).

Pas encore fait : plusieurs étages d'un même scan, synchronisation iPhone / PC,
PWA hors ligne.
