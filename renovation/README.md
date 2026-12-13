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
  (onglet « Tarifs », CSV `Code;Désignation;Unité;PU`, ou l'export d'une bibliothèque tarifaire : en-têtes reconnus par leur nom — Code/Référence, Désignation/Libellé, Unité, PU/Prix HT —, champs entre guillemets, prix « 3,54 € » ; une unité « à préciser » reste vide et est comptée à l'import, jamais devinée) et **ne sont jamais dans
  le dépôt public**. Sans article lié, une ligne reste « à confirmer » ; aucune
  marge n'est appliquée.
- TVA par ligne : chaque ligne du budget a son taux (5,5 / 10 / 20 %, ou « Projet » = taux général),
  et un menu change toute une pièce d'un coup. Un taux choisi sur une ligne ne bouge plus quand on
  change le taux général ; le total ventile la TVA par taux, arrondie par taux à la fin.
- **Synchronisation iPhone / PC** (`sync.js`, onglet « Dossiers », pastille ☁ en haut) : plusieurs
  dossiers, chacun gardé d'abord sur l'appareil (localStorage) puis envoyé à Supabase une fois
  connecté (même compte que le relevé). Le serveur porte un numéro de version par dossier : on
  fusionne à trois voies (ce qu'on avait au dernier échange, ce qu'on a, ce que l'autre appareil
  a écrit), puis on n'écrit que si la version n'a pas bougé. Champs différents = tout est gardé ;
  même champ modifié des deux côtés = un **conflit** signalé (valeur de l'appareil qui envoie
  gardée, « Prendre l'autre » en un clic) ; une suppression contre une modification garde la
  modification. Hors ligne, tout s'enregistre et part au retour du réseau. Un dossier se **range**
  (jamais supprimé). L'ancien dossier unique est repris tel quel. Le catalogue tarifaire se
  partage de la même façon (ligne « tarif » de `renovation_reglages`) : on l'importe une fois.
  Photos, scans et documents ne se synchronisent pas (hors périmètre).
  **Installation (une fois, par la personne qui administre Supabase, jamais depuis l'application)** :
  lancer `supabase/renovation/schema.sql` dans l'éditeur SQL ; inscription libre fermée.
- Dossier gardé sur l'appareil (localStorage), export / import JSON (un import crée un nouveau
  dossier, il ne remplace rien), impression PDF.

Tests : `node renovation/tests/t_moteur.js`, `node renovation/tests/t_scan.js`, `node renovation/tests/t_compositions.js`, `node renovation/tests/t_sync.js` ; Chromium :
`cd tests && node ../renovation/tests/parcours_navigateur.js` et `…/scan_navigateur.js`, `…/tva_navigateur.js`, `…/compositions_navigateur.js`, `…/sync_navigateur.js` (deux appareils et un faux serveur)
(scans fictifs de `tests/releve_scan_fictif.js`, aucune donnée client).

## Rapport client

Depuis le budget, « 📄 Rapport client » ouvre une page imprimable (PDF A4 par le navigateur) : lignes par lot ou par pièce, avec ou sans prix détaillés, total HT, TVA par taux, TTC, postes à chiffrer (hors total) et réserves. Jamais de codes catalogue, d'alertes internes, de notes ni de téléphone ; aucune marge. Option « Joindre les photos des pièces » (décochée d'office) : les photos rangées par pièce avec leur légende (jamais le nom du fichier), chacune écartable d'une case « Rapport » sur sa fiche ; une photo pas encore reçue sur l'appareil en est absente et le dit ; l'impression attend que les images soient posées. Moteur : `rapport.js`. Tests : `t_rapport.js`, `rapport_navigateur.js`.

## Hors ligne

L'application s'installe sur l'appareil (service worker `sw.js`, portée `renovation/` seulement ; manifeste `manifest.webmanifest`, « Ajouter à l'écran d'accueil » sur iPhone) et s'ouvre sans réseau. Réseau d'abord, cache sinon : avec du réseau on a toujours la dernière version. Les données vivent déjà sur l'appareil et partent à Supabase au retour du réseau (voir Synchronisation). Les appels à Supabase ne passent jamais par le cache. Les icônes sont celles, déjà publiées, du relevé CP (aucun logo nouveau). Monter `VERSION` dans `sw.js` à chaque livraison de `renovation/`. Test : `horsligne_navigateur.js`.

## Photos et documents

Par pièce : « 📷 Photos » (appareil photo ou photothèque, réduites à 1 600 px, légende par photo). Pour le dossier : « 📎 Documents » (plans, devis reçus, PDF…, 20 Mo au plus). Le dossier ne porte que la fiche (`piece.photos`, `dossier.documents`) et se synchronise comme avant ; les octets se gardent d'abord sur l'appareil (IndexedDB) puis partent dans l'espace privé `renovation` de Supabase (`dossier/identifiant`), au retour du réseau. La pastille compte les fichiers à envoyer. Un fichier ajouté sur l'autre appareil se télécharge à l'ouverture. Rien n'est supprimé sur le serveur : retirer un fichier l'enlève du dossier et de l'appareil. Un fichier refusé (trop gros) est signalé et ne bloque pas les autres. **À installer une fois** : l'espace et ses règles sont à la fin de `supabase/renovation/schema.sql` (à rejouer). Moteur : `medias.js`. Tests : `t_medias.js`, `medias_navigateur.js`. Les photos ne figurent pas (encore) dans le rapport client.

## Plusieurs étages d'un même scan

Si l'export contient des murs à des hauteurs très différentes (pied de mur écarté de plus de 1,5 m : marche, mezzanine et dénivelé restent un seul niveau), `Scan.separerNiveaux` les range par niveau et chaque niveau est lu à part par le convertisseur du relevé. Chaque pièce porte son `etage` (« RDC » pour le plus bas, puis « Étage 1 »…, déduits de la hauteur : à corriger si besoin) ; il se change sur la fiche de la pièce (liste libre : Sous-sol, RDC, Étage 1, Étage 2, Combles). Dès que le dossier a plusieurs étages, les pièces se nomment « Chambre (Étage 1) » dans les travaux, le budget et le rapport. L'aperçu d'import annonce les niveaux trouvés. Un scan d'un seul niveau est lu comme avant. Tests : `t_scan.js`, `scan_navigateur.js`.

Pas encore fait : deux scans séparés (un par étage) restent des imports distincts, étage à saisir sur la fiche de la pièce.
