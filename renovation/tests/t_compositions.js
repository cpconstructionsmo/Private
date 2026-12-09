// Cohérence des compositions : node renovation/tests/t_compositions.js
const assert = require('assert');
const M = require('../moteur.js'), { COMPOSITIONS, PACKS } = require('../compositions.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + ' : ' + JSON.stringify(a)); n++; };
const GRANDEURS = ['fixe', 'cloison', 'sol', 'plafond', 'perimetre', 'mursBruts', 'mursNets', 'plinthes', 'ouvertures', 'nbPortes', 'nbFenetres', 'nbPassages'];

// Chaque modèle est complet : ids uniques, questions connues, grandeurs et unités valides, jamais de prix.
const idsCompo = new Set();
COMPOSITIONS.forEach((c) => {
  ok(!idsCompo.has(c.id), 'composition en double : ' + c.id); idsCompo.add(c.id);
  ok(c.nom && c.lot, c.id + ' : nom et lot');
  const qs = new Set(c.questions.map((q) => q.id)); eq(qs.size, c.questions.length, c.id + ' : questions uniques');
  c.questions.forEach((q) => { ok(['oui_non', 'choix', 'nombre'].includes(q.type), c.id + '.' + q.id + ' : type'); ok(q.defaut !== undefined, c.id + '.' + q.id + ' : défaut'); });
  const ids = new Set();
  c.lignes.forEach((l) => {
    ok(!ids.has(l.id), c.id + ' : ligne en double ' + l.id); ids.add(l.id);
    ok(l.unite && l.designation, c.id + '.' + l.id + ' : désignation et unité');
    ok(GRANDEURS.includes(l.grandeur) || (l.grandeur.startsWith('q:') && qs.has(l.grandeur.slice(2))), c.id + '.' + l.id + ' : grandeur inconnue ' + l.grandeur);
    if (l.si) ok(qs.has(l.si.q), c.id + '.' + l.id + ' : condition sur une question inconnue');
    ok(!('pu' in l) && !('prix' in l), c.id + '.' + l.id + ' : aucun prix dans les modèles');
  });
});
eq(COMPOSITIONS.length, 8, '8 compositions');

// Menuiseries : les quantités viennent des ouvertures de la pièce
const piece = { id: 'p', nom: 'Séjour', longueur: 5, largeur: 4, hauteur: 2.5, ouvertures: [
  { type: 'fenetre', largeur: 1.2, hauteur: 1.2, nb: 2 }, { type: 'porte', largeur: 0.9, hauteur: 2.04, nb: 1 }, { type: 'passage', largeur: 1, hauteur: 2, nb: 1 }] };
const m = M.mesurer(piece);
eq([m.nbFenetres, m.nbPortes, m.nbPassages], [2, 1, 1], 'ouvertures comptées');
const menu = COMPOSITIONS.find((c) => c.id === 'menuiseries');
let L = M.genererLignes(piece, menu, {}, {}, {});
eq(L.map((l) => [l.ligneModele, l.qte]), [['depose', 1], ['fenetres', 2]], 'fenêtres remplacées par défaut, portes sur demande');
L = M.genererLignes(piece, menu, { portes: true }, {}, {});
eq(L.find((l) => l.ligneModele === 'portes').qte, 1, 'une porte');
L = M.genererLignes({ ...piece, ouvertures: [] }, menu, {}, {}, {});
ok(L.find((l) => l.ligneModele === 'fenetres').alertes.some((a) => /Aucune ouverture/.test(a)), 'aucune fenêtre saisie : signalé, rien d\'inventé');

// Plomberie : points d'eau saisis, appareils sur demande
const plomb = COMPOSITIONS.find((c) => c.id === 'plomberie');
L = M.genererLignes(piece, plomb, { points: 3, wc: true, chauffeEau: true }, {}, {});
eq(L.map((l) => [l.ligneModele, l.qte]), [['depose', 1], ['alim', 3], ['evac', 3], ['wc', 1], ['chauffeEau', 1]], 'plomberie');

// Pack « rénovation complète » : choix selon le nom, composition connue, rien d'inventé
const choix = (nom) => PACKS[0].choisir({ nom });
eq(choix('Salle de bains'), ['sdb', 'elec'], 'salle de bains'); eq(choix('SDB étage'), ['sdb', 'elec'], 'sdb');
eq(choix('Cuisine'), ['peinture', 'sol', 'plomberie', 'elec'], 'cuisine'); eq(choix('WC'), ['peinture', 'sol', 'plomberie', 'elec'], 'wc');
eq(choix('Chambre 1'), ['peinture', 'sol', 'elec'], 'chambre'); eq(choix(undefined), ['peinture', 'sol', 'elec'], 'sans nom');
['Salle de bains', 'Cuisine', 'Chambre'].forEach((nom) => choix(nom).forEach((id) => ok(idsCompo.has(id), 'le pack cite une composition inconnue : ' + id)));
console.log('OK : ' + n + ' vérifications');
