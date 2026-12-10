// Rapport client : node renovation/tests/t_rapport.js
const assert = require('assert');
const M = require('../moteur.js'), R = require('../rapport.js');
let n = 0; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + ' : ' + JSON.stringify(a)); n++; }; const ok = (c, m) => { assert.ok(c, m); n++; };
const L = [
  { pieceId: 'a', pieceNom: 'Salon', lot: 'Peinture', designation: 'Peinture murs', unite: 'm²', qte: 30, pu: 12.5, code: 'SECRET1', alertes: ['⚠ interne'] },
  { pieceId: 'a', pieceNom: 'Salon', lot: 'Sols', designation: 'Carrelage', unite: 'm²', qte: 14, pu: 30, tva: 20 },
  { pieceId: 'b', pieceNom: 'Cuisine', lot: 'Peinture', designation: 'Peinture murs', unite: 'm²', qte: 20, pu: 12.5 },
  { pieceId: 'b', pieceNom: 'Cuisine', lot: 'Plomberie', designation: 'Évier', unite: 'u', qte: 1, pu: null },
  { pieceId: 'b', pieceNom: 'Cuisine', lot: 'Électricité', designation: 'Prises', unite: 'u', qte: 0, pu: 20 },
];
const T = M.totaux(L, 10);
const D = { client: { nom: 'Dupont', adresse: '1 rue X', rdv: '2026-12-09', tel: '0600', notes: 'NOTE INTERNE' }, reserves: ' Hors mobilier. ' };
const r = R.construire(D, L, T, {});
eq(r.parLot.map((g) => g.nom), ['Peinture', 'Sols', 'Plomberie', 'Électricité'], 'lots dans l\'ordre d\'apparition');
eq(r.parLot[0].totalHT, 625, 'peinture : 30×12,5 + 20×12,5'); eq(r.parLot[0].lignes.length, 2, 'deux pièces dans le lot');
eq(r.parPiece.map((g) => g.nom), ['Salon', 'Cuisine'], 'pièces'); eq(r.parPiece[0].totalHT, 795, 'salon : 375 + 420');
eq(r.ht, T.ht, 'HT = celui du budget'); eq(r.ttc, T.ttc, 'TTC = celui du budget');
eq(r.parLot.reduce((s, g) => s + g.totalHT, 0), r.ht, 'la somme des lots redonne le HT');
eq(r.parPiece.reduce((s, g) => s + g.totalHT, 0), r.ht, 'la somme des pièces redonne le HT');
eq(r.aChiffrer, [{ piece: 'Cuisine', designation: 'Évier' }], 'poste sans prix : à chiffrer, hors total'); eq(r.parLot[2].nbAChiffrer, 1, 'dit dans son lot');
eq(r.aVerifier.length, 1, 'quantité nulle : à vérifier');
eq(r.reserves, 'Hors mobilier.', 'réserves nettoyées');
ok(r.mentions.some((m) => /pas un devis/.test(m)) && r.mentions.some((m) => /1 poste restent|1 poste reste/.test(m) || /1 poste/.test(m)), 'mentions factuelles');
const json = JSON.stringify(r);
ok(!/SECRET1|interne|NOTE INTERNE|0600/.test(json), 'aucun code, alerte, note ni téléphone dans le rapport');
eq(R.construire({ client: {} }, [], M.totaux([], 10), {}).parLot, [], 'sans ligne : rapport vide, sans erreur');
// Photos : écartées par défaut, rangées par pièce quand l'option est cochée, sans celles écartées une à une
const dossierPh = { client: {}, pieces: [{ id: 'a', nom: 'Salon', photos: [{ id: 'f1', nom: 'IMG_0001.jpg', legende: ' Mur nord ' }, { id: 'f2', legende: '', horsRapport: true }] }, { id: 'b', nom: 'Cuisine' }, { id: 'c', nom: 'Chambre', etage: 'Étage 1', photos: [{ id: 'f3', legende: '' }] }] };
eq(R.construire(dossierPh, [], M.totaux([], 10), {}).photos, [], 'photos absentes sans l\'option');
const rp = R.construire(dossierPh, [], M.totaux([], 10), { photos: true, libellePiece: (p) => p.nom + (p.etage ? ' (' + p.etage + ')' : '') });
eq(rp.photos, [{ piece: 'Salon', photos: [{ id: 'f1', legende: 'Mur nord' }] }, { piece: 'Chambre (Étage 1)', photos: [{ id: 'f3', legende: '' }] }], 'photos par pièce, écartées retirées, pièces sans photo omises');
ok(!/IMG_0001/.test(JSON.stringify(rp)), 'jamais le nom du fichier');
console.log('OK : ' + n + ' vérifications');
