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

// 6. Un scan sur deux niveaux : RDC (4 × 3,97) et un étage plus petit (3 × 3) 3 m plus haut, les mêmes noms de murs n'étant jamais repris
const hauts = (o, dy, suf) => Object.assign({}, o, { identifier: o.identifier + suf, parentIdentifier: o.parentIdentifier ? o.parentIdentifier + suf : undefined,
  transform: o.transform.map((v, i) => (i === 13 ? v + dy : v)) });
const bas = F.scan([F.porte('P1', 'M1', 1, 0, 1, 0, 0.9)], [fen]);
const etage = { walls: [F.mur('A1', 1, 0, 1.5, 0, 3), F.mur('B1', 1, 0, 1.5, 3, 3), F.mur('C1', 0, 1, 0, 1.5, 3), F.mur('D1', 0, 1, 3, 1.5, 3)].map((w) => hauts(w, 3, '')),
  doors: [hauts(F.porte('PE', 'A1', 1, 0, 1, 0, 0.8), 3, '')], windows: [], openings: [], floors: [hauts({ identifier: 'SE', transform: F.mat(1, 0, 1.5, 0, 1.5), dimensions: [3, 3, 0] }, 3, '')] };
const deux = { walls: bas.walls.concat(etage.walls), doors: bas.doors.concat(etage.doors), windows: bas.windows, openings: [], floors: bas.floors.concat(etage.floors) };
r = lire(deux);
eq(r.niveaux, 2, 'deux niveaux détectés');
eq(r.pieces.length, 2, 'une pièce par niveau');
eq(r.pieces.map((x) => x.etage), ['RDC', 'Étage 1'], 'étages nommés du plus bas au plus haut');
proche(M.mesurer(r.pieces[0]).sol, 15.7, 0.5, 'sol du RDC'); proche(M.mesurer(r.pieces[1]).sol, 9, 0.5, 'sol de l\'étage');
eq(r.pieces[0].ouvertures.map((o) => o.type).sort(), ['fenetre', 'porte'], 'ouvertures du RDC');
eq(r.pieces[1].ouvertures.map((o) => o.type), ['porte'], 'la porte de l\'étage reste à l\'étage');
ok(new Set(r.pieces.map((x) => x.id)).size === 2, 'identifiants distincts');
ok(r.avertissements.some((a) => /2 niveaux détectés/.test(a)), 'les niveaux déduits sont signalés');
// un scan d'un seul niveau, même avec un mur plus haut posé (mezzanine à 1 m), n'est pas coupé
const meza = { walls: F.scan([]).walls.concat([hauts(F.mur('Z', 1, 0, 2, 1, 1), 1, '')]), doors: [], windows: [], openings: [], floors: F.scan([]).floors };
eq(S.separerNiveaux(meza).length, 1, 'un écart de 1 m ne fait pas un étage');
eq(lire(F.scan([])).pieces[0].etage, undefined, 'un niveau : pas d\'étage inventé');
eq(lire(F.scan([])).niveaux, 1, 'un niveau');

console.log('OK : ' + n + ' vérifications');
