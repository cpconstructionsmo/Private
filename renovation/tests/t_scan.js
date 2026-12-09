// Tests du lecteur de scan : node renovation/tests/t_scan.js (scans FICTIFS, aucune donnée client)
const assert = require('assert');
const conv = require('../../releve/moteur/convertisseur.js');
const F = require('../../tests/releve_scan_fictif.js');
const M = require('../moteur.js'), S = require('../scan.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const proche = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, m + ' : ' + a + ' ≠ ' + b);
const lire = (o) => S.lireScan(JSON.stringify(o), conv, 't');

// 1. Pièce rectangulaire 4 × 3,97 (murs de 0,1 m), 1 porte et 1 fenêtre
const fen = { identifier: 'W1', parentIdentifier: 'M2', transform: F.mat(1, 0, 2, 1.1, 3.97), dimensions: [1.2, 1.2, 0.05] };
let r = lire(F.scan([F.porte('P1', 'M1', 1, 0, 1, 0, 0.9)], [fen]));
eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + ' : ' + JSON.stringify(a)); n++; };
eq(r.pieces.length, 1, 'une pièce');
const p = r.pieces[0];
proche(p.longueur, 3.98, 0.1, 'longueur'); proche(p.largeur, 3.94, 0.1, 'largeur'); eq(p.hauteur, 2.1, 'hauteur');
eq(p.ouvertures.map((o) => o.type).sort(), ['fenetre', 'porte'], 'portes et fenêtres rattachées');
ok(!p.corr, 'rectangle : pas de correction forcée');
proche(M.mesurer(p).sol, 15.68, 0.3, 'sol calculé par le moteur');
ok(M.mesurer(p).mursNets < M.mesurer(p).mursBruts, 'ouvertures déduites des murs');

// 2. Pièce en L : 4×2 + 2×2 de plus, soit environ 12 m²
const L = { walls: [F.mur('A', 1, 0, 2, 0, 4), F.mur('B', 0, 1, 4, 1, 2), F.mur('C', 1, 0, 3, 2, 2), F.mur('D', 0, 1, 2, 3, 2), F.mur('E', 1, 0, 1, 4, 2), F.mur('G', 0, 1, 0, 2, 4)],
  doors: [], windows: [], openings: [], floors: [{ identifier: 'S', transform: F.mat(1, 0, 2, 0, 2), dimensions: [4, 4, 0] }] };
r = lire(L); const pl = r.pieces[0];
ok(pl.corr && pl.corr.sol, 'pièce en L : surface gardée en correction visible');
proche(pl.corr.sol, 12, 1.2, 'surface du L');
ok(pl.scan.alertes.some((a) => /irrégulière/.test(a)), 'forme irrégulière signalée');
eq(M.mesurer(pl).sol, pl.corr.sol, 'le moteur utilise la surface du contour');

// 3. Une porte vue deux fois dans un coin : signalée, jamais retirée seule
r = lire(F.scan(F.portesAuCoin()));
ok(r.pieces[0].scan.alertes.some((a) => /une seule porte/.test(a)), 'doublon de coin signalé');
eq(r.pieces[0].ouvertures.filter((o) => o.type === 'porte').length, 2, 'rien retiré sans l\'accord du métreur');
ok(M.mesurer(r.pieces[0]).alertes.some((a) => /une seule porte/.test(a)), 'l\'alerte remonte jusqu\'au moteur');

// 4. Passage : déduit des murs et interrompt la plinthe
const passage = { identifier: 'O1', parentIdentifier: 'M3', transform: F.mat(0, 1, 0, 1.0, 1.985), dimensions: [1.0, 2.0, 0.05] };
r = lire({ ...F.scan([]), openings: [passage] });
eq(r.pieces[0].ouvertures[0].type, 'passage', 'passage reconnu');
const sans = M.mesurer({ ...r.pieces[0], ouvertures: [] }), avec = M.mesurer(r.pieces[0]);
proche(sans.plinthes - avec.plinthes, 1.0, 0.01, 'plinthe interrompue au passage');

// 5. Fichiers invalides : message clair, rien de créé
['pas du json', '{"a":1}', JSON.stringify({ walls: [] })].forEach((t) => {
  assert.throws(() => S.lireScan(t, conv), /export|JSON|mur/i); n++;
});

console.log('OK : ' + n + ' vérifications');
