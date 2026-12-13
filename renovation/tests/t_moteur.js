// Tests du moteur : node renovation/tests/t_moteur.js
const assert = require('assert');
const M = require('../moteur.js');
const { COMPOSITIONS } = require('../compositions.js');
let n = 0;
const ok = (c, msg) => { assert.ok(c, msg); n++; };
const eq = (a, b, msg) => { assert.deepStrictEqual(a, b, msg + ' : ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); n++; };

// Métrés d'une pièce régulière : 4 × 3 × 2,5 m, 1 porte 0,9×2,04, 1 fenêtre 1,2×1,2
const piece = { id: 'p1', nom: 'Chambre', longueur: 4, largeur: 3, hauteur: 2.5,
  ouvertures: [{ type: 'porte', largeur: 0.9, hauteur: 2.04, nb: 1 }, { type: 'fenetre', largeur: 1.2, hauteur: 1.2, nb: 1 }] };
const m = M.mesurer(piece);
eq(m.sol, 12, 'sol'); eq(m.perimetre, 14, 'périmètre'); eq(m.mursBruts, 35, 'murs bruts');
eq(m.ouvertures, M.arrondi(0.9 * 2.04 + 1.44), 'ouvertures'); eq(m.mursNets, M.arrondi(35 - 1.836 - 1.44), 'murs nets');
eq(m.plinthes, 13.1, 'plinthes sans la porte'); eq(m.alertes.length, 0, 'aucune alerte');

// Données manquantes : signalées, jamais inventées
ok(M.mesurer({ longueur: 3, largeur: 3 }).alertes.some((a) => /Hauteur/.test(a)), 'hauteur manquante signalée');
ok(M.mesurer({}).alertes.some((a) => /Surface/.test(a)), 'surface manquante signalée');

// Saisie à virgule et correction manuelle
eq(M.mesurer({ longueur: '3,5', largeur: '2', hauteur: 2.5 }).sol, 7, 'virgule décimale');
eq(M.mesurer({ ...piece, corr: { sol: 13.4 } }).sol, 13.4, 'correction du sol');

// Pièce en L : rectangle 4×3 + 2×2 − 1×1
const L = M.mesurer({ hauteur: 2.5, formes: [{ longueur: 4, largeur: 3 }, { longueur: 2, largeur: 2 }, { longueur: 1, largeur: 1, signe: -1 }] });
eq(L.sol, 15, 'pièce irrégulière'); ok(L.alertes.length > 0, 'irrégulière signalée');

// Compositions
const sol = COMPOSITIONS.find((c) => c.id === 'sol');
const tarif = { C1: { designation: 'Carrelage 60×60', unite: 'm²', pu: 45.5 }, PL: { designation: 'Plinthe', unite: 'ml', pu: null } };
const liens = { 'sol:carrelage': 'C1', 'sol:plinthes': 'PL' };
let lignes = M.genererLignes(piece, sol, {}, tarif, liens);
eq(lignes.map((l) => l.ligneModele), ['depose', 'gravats', 'carrelage', 'plinthes'], 'questions par défaut');
const carr = lignes.find((l) => l.ligneModele === 'carrelage');
eq(carr.qte, 13.2, 'carrelage +10 %'); eq(carr.pu, 45.5, 'prix du catalogue'); eq(carr.designation, 'Carrelage 60×60', 'désignation du catalogue');
ok(lignes.find((l) => l.ligneModele === 'depose').pu === null, 'sans lien : prix non inventé');
ok(lignes.find((l) => l.ligneModele === 'plinthes').alertes[0].includes('sans prix'), 'article sans prix signalé');
lignes = M.genererLignes(piece, sol, { type: 'parquet / stratifié', depose: false, gravats: false }, tarif, liens);
eq(lignes.map((l) => l.ligneModele), ['parquet', 'plinthes'], 'réponses changent les lignes');

// Quantités saisies et cloison
const elec = COMPOSITIONS.find((c) => c.id === 'elec');
eq(M.genererLignes(piece, elec, { prises: 6 }, {}, {}).find((l) => l.ligneModele === 'prises').qte, 6, 'prises saisies');
const clo = COMPOSITIONS.find((c) => c.id === 'cloison');
eq(M.genererLignes(piece, clo, { longueur: 3 }, {}, {}).find((l) => l.ligneModele === 'cloison').qte, 15, 'cloison 3 m × 2,5 m × 2 faces');

// Totaux : centimes exacts, TVA par taux, lignes sans prix exclues
const t = M.totaux([
  { pieceId: 'a', lot: 'X', qte: 3, pu: 0.1 },            // 0,30 (0,1×3 = 0,30000000000000004 en flottant)
  { pieceId: 'a', lot: 'X', qte: 1, pu: 100 },
  { pieceId: 'b', lot: 'Y', qte: 2, pu: 50, tva: 20 },
  { pieceId: 'b', lot: 'Y', qte: 1, pu: null },
], 10);
eq(t.ht, 200.3, 'HT sans dérive'); eq(t.aConfirmer, 1, 'ligne à confirmer comptée');
eq(t.detailTva.find((d) => d.taux === 10).tva, 10.03, 'TVA 10 %'); eq(t.detailTva.find((d) => d.taux === 20).tva, 20, 'TVA 20 %');
eq(t.tva, 30.03, 'TVA totale'); eq(t.ttc, 230.33, 'TTC'); eq(t.parPiece.a, 100.3, 'total par pièce'); eq(t.parLot.Y, 100, 'total par lot');

// Catalogue CSV et recherche tolérante
const csv = 'Code;Désignation;Unité;PU\nA1;Peinture murs acrylique;m²;"12,50"\nA2;Plinthe bois;ml;4,2\nA1;Doublon ignoré;m²;99\nA3;Sans prix;u;\n';
const { tarif: T } = M.lireTarifCSV(csv);
eq(Object.keys(T).length, 3, '3 articles'); eq(T.A1.pu, 12.5, 'virgule décimale du prix'); eq(T.A1.designation, 'Peinture murs acrylique', 'premier code gardé');
eq(T.A3.pu, null, 'prix vide = null');
eq(M.chercher(T, 'peintures mur')[0].code, 'A1', 'recherche sans accent, pluriel toléré');
eq(M.chercher(T, 'xyz').length, 0, 'aucun résultat');

// Export d'une bibliothèque tarifaire : en-têtes libres, guillemets, virgule comme séparateur, prix « 3,54 € », unité à préciser
const exp = '\uFEFF"Référence","Désignation","Unité","Prix HT"\n"AUBADE-07","Carrelage, grès cérame 60x60","Unité à préciser","3,54 €"\n"AUBADE-08","Plinthe","ml","4,2"\n"X","Sans prix","m²",""\n';
const E = M.lireTarifCSV(exp);
eq(Object.keys(E.tarif), ['AUBADE-07', 'AUBADE-08', 'X'], 'codes lus par leur en-tête');
eq(E.tarif['AUBADE-07'].designation, 'Carrelage, grès cérame 60x60', 'virgule dans un champ entre guillemets');
eq(E.tarif['AUBADE-07'].pu, 3.54, 'prix « 3,54 € »'); eq(E.tarif['AUBADE-07'].unite, '', 'unité à préciser laissée vide, jamais devinée');
eq(E.sansUnite, 1, 'comptée'); eq(E.tarif.X.pu, null, 'prix vide : à confirmer');
const E2 = M.lireTarifCSV('Libellé;Prix unitaire HT;Code;Unité\nPeinture;12,5;P1;m²\n');
eq(E2.tarif.P1, { designation: 'Peinture', unite: 'm²', pu: 12.5 }, 'colonnes dans un autre ordre');

console.log('OK : ' + n + ' vérifications');
