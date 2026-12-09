// Synchronisation iPhone / PC : node renovation/tests/t_sync.js (serveur et appareils simulés en mémoire)
const assert = require('assert');
const S = require('../sync.js'), { creerClient, creerServeur } = require('./faux_supabase.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + ' : ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); n++; };
const cp = (o) => JSON.parse(JSON.stringify(o));

// ── 1. Fusion à trois voies ──────────────────────────────────────────
const F = (b, l, d) => S.fusion3(b, l, d);
let r = F({ a: 1, b: 2 }, { a: 5, b: 2 }, { a: 1, b: 2 }); eq(r.valeur, { a: 5, b: 2 }, 'changé ici seulement'); eq(r.conflits, [], 'sans conflit');
r = F({ a: 1, b: 2 }, { a: 5, b: 2 }, { a: 1, b: 9 }); eq(r.valeur, { a: 5, b: 9 }, 'champs différents : les deux changements sont gardés'); eq(r.conflits, [], 'sans conflit');
r = F({ a: 1 }, { a: 5 }, { a: 7 }); eq(r.valeur, { a: 5 }, 'même champ : la valeur d\'ici est gardée'); eq(r.conflits, [{ chemin: ['a'], local: 5, distant: 7 }], 'conflit signalé avec l\'autre valeur');
r = F({ a: 1 }, { a: 5 }, { a: 5 }); eq(r.conflits, [], 'même changement des deux côtés : pas de conflit');
r = F({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 2 }); eq(r.valeur, { a: 1 }, 'champ supprimé ici, inchangé là-bas : supprimé');
r = F({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 9 }); eq(r.valeur, { a: 1, b: 9 }, 'supprimé ici mais modifié là-bas : la modification est gardée'); eq(r.conflits.length, 1, 'et signalée');
r = F(null, { a: 1, x: 'ici' }, { a: 1, y: 'là' }); eq(r.valeur, { a: 1, x: 'ici', y: 'là' }, 'sans point de départ : tout est repris');

// listes à identifiants (pièces)
const P = (id, nom, l) => ({ id, nom, longueur: l });
const base = { pieces: [P('p1', 'Salon', 4), P('p2', 'Chambre', 3)] };
r = F(base, { pieces: [P('p1', 'Salon', 4), P('p2', 'Chambre', 3), P('p3', 'Cuisine', 2)] }, { pieces: [P('p1', 'Salon', 4), P('p2', 'Chambre', 3), P('p4', 'WC', 1)] });
eq(r.valeur.pieces.map((p) => p.id), ['p1', 'p2', 'p3', 'p4'], 'pièces ajoutées sur chaque appareil : toutes gardées'); eq(r.conflits, [], 'sans conflit');
r = F(base, { pieces: [P('p1', 'Salon', 5), P('p2', 'Chambre', 3)] }, { pieces: [P('p1', 'Séjour', 4), P('p2', 'Chambre', 3)] });
eq(r.valeur.pieces[0], P('p1', 'Séjour', 5), 'même pièce, champs différents : fusionnés'); eq(r.conflits, [], 'sans conflit');
r = F(base, { pieces: [P('p1', 'Salon', 4)] }, { pieces: [P('p1', 'Salon', 4), P('p2', 'Chambre', 3)] });
eq(r.valeur.pieces.map((p) => p.id), ['p1'], 'pièce supprimée ici, inchangée là-bas : supprimée');
r = F(base, { pieces: [P('p1', 'Salon', 4)] }, { pieces: [P('p1', 'Salon', 4), P('p2', 'Chambre', 3.5)] });
eq(r.valeur.pieces.map((p) => p.id), ['p1', 'p2'], 'supprimée ici mais modifiée là-bas : gardée'); eq(r.conflits[0].chemin, ['pieces', '#p2'], 'conflit nommé');
r = F({ o: [{ type: 'porte' }] }, { o: [{ type: 'porte' }, { type: 'fenetre' }] }, { o: [{ type: 'passage' }] });
eq(r.valeur.o.length, 2, 'liste sans identifiants : d\'un seul tenant, la version d\'ici'); eq(r.conflits.length, 1, 'signalé');

// « Prendre l'autre »
let d = { pieces: [P('p1', 'Salon', 4), P('p2', 'Chambre', 3)], tva: 10 };
S.poserChemin(d, ['pieces', '#p1', 'longueur'], 6); eq(d.pieces[0].longueur, 6, 'valeur posée dans une liste');
S.poserChemin(d, ['tva'], undefined); ok(!('tva' in d), 'valeur supprimée'); S.poserChemin(d, ['pieces', '#p2'], undefined); eq(d.pieces.length, 1, 'élément supprimé');

// ── 2. Deux appareils et un serveur ─────────────────────────────────
function appareil(srv, session) {
  const mem = { v: '{}' }, etats = [], changements = [];
  const magasin = { lire: () => JSON.parse(mem.v), ecrire: (o) => { mem.v = JSON.stringify(o); } };
  const stock = S.creerStock(magasin, (id, donnees) => changements.push(id));
  let enLigne = true;
  const a = { etats, changements, stock, session, mem, get dernier() { return etats[etats.length - 1]; }, setEnLigne: (v) => { enLigne = v; },
    synchro: null, rec: (id) => magasin.lire()[id],
    modifier(id, f) { const rec = magasin.lire()[id]; const d = rec ? cp(rec.donnees) : { id }; f(d); stock.enregistrer(id, d); },
    brancher(client) { a.synchro = S.creerSynchro({ supa: client || srv.client(session), stock, enLigne: () => enLigne, surEtat: (e) => etats.push(e) }); return a; } };
  return a.brancher();
}
const ID = '11111111-1111-1111-1111-111111111111';
let srv = creerServeur(), A = appareil(srv, { connecte: true }), B = appareil(srv, { connecte: true });

// création sur A, reprise sur B
A.modifier(ID, (d) => { d.client = { nom: 'Dupont' }; d.pieces = [P('p1', 'Salon', 4)]; });
(async () => {
  await A.synchro.demander();
  eq(A.dernier.etat, 'ok', 'A synchronisé'); eq(A.rec(ID).enAttente, false, 'A n\'a plus rien en attente'); eq(srv.tables.renovation_dossiers.length, 1, 'dossier créé sur le serveur');
  await B.synchro.demander();
  eq(B.rec(ID).donnees.client.nom, 'Dupont', 'B reprend le dossier de A'); eq(B.rec(ID).enAttente, false, 'sans rien à renvoyer');
  const ecr = srv.ecritures; await B.synchro.demander(); eq(srv.ecritures, ecr, 'rien de neuf : aucune écriture');

  // hors ligne : tout reste en attente, rien n'est perdu, puis part au retour du réseau
  A.setEnLigne(false); A.modifier(ID, (d) => { d.pieces[0].longueur = 4.5; });
  await A.synchro.demander(); eq(A.dernier.etat, 'horsligne', 'hors ligne signalé'); eq(A.dernier.enAttente, 1, 'une modification en attente');
  srv.hors_ligne = true; A.setEnLigne(true); await A.synchro.demander();
  eq(A.dernier.etat, 'horsligne', 'réseau coupé en cours d\'envoi : signalé comme hors ligne'); eq(A.rec(ID).donnees.pieces[0].longueur, 4.5, 'la saisie reste sur l\'appareil');
  srv.hors_ligne = false; await A.synchro.demander(); eq(A.rec(ID).enAttente, false, 'envoyé au retour du réseau');
  await B.synchro.demander(); eq(B.rec(ID).donnees.pieces[0].longueur, 4.5, 'B reçoit la modification');

  // modifications simultanées sur des champs différents : tout est gardé des deux côtés
  A.modifier(ID, (d) => { d.client.tel = '0600000000'; });
  B.modifier(ID, (d) => { d.pieces.push(P('p2', 'Cuisine', 2)); d.tva = 5.5; });
  await A.synchro.demander(); await B.synchro.demander(); await A.synchro.demander();
  for (const X of [A, B]) { eq(X.rec(ID).donnees.client.tel, '0600000000', 'téléphone de A gardé'); eq(X.rec(ID).donnees.pieces.map((p) => p.id), ['p1', 'p2'], 'pièce de B gardée'); eq(X.rec(ID).donnees.tva, 5.5, 'TVA de B gardée'); eq(X.rec(ID).conflits, [], 'aucun conflit'); }

  // même champ modifié des deux côtés : un conflit signalé, la valeur de l'appareil qui envoie en second est gardée
  A.modifier(ID, (d) => { d.pieces[0].longueur = 7; }); B.modifier(ID, (d) => { d.pieces[0].longueur = 8; });
  await A.synchro.demander(); await B.synchro.demander();
  eq(B.rec(ID).conflits.length, 1, 'conflit signalé sur B'); eq(B.rec(ID).conflits[0].local, 8, 'valeur de B'); eq(B.rec(ID).conflits[0].distant, 7, 'valeur de A, gardée pour la montrer');
  eq(B.rec(ID).donnees.pieces[0].longueur, 8, 'B garde la sienne'); await A.synchro.demander(); eq(A.rec(ID).donnees.pieces[0].longueur, 8, 'A suit le serveur');
  B.stock.reglerConflit(ID, ['pieces', '#p1', 'longueur']); eq(B.rec(ID).conflits, [], 'conflit réglé');

  // modifié pendant l'envoi : la saisie récente n'est jamais écrasée
  const C = appareil(srv, { connecte: true });
  C.brancher(creerClient((op) => { const res = srv.executer(op); if (op.kind === 'update' && !C.fait) { C.fait = true; C.modifier(ID, (d) => { d.reserves = 'saisie pendant l\'envoi'; }); } return res; }, () => true));
  await C.synchro.demander(); // récupère le dossier
  C.modifier(ID, (d) => { d.client.nom = 'Dupont-Martin'; });
  await C.synchro.demander();
  eq(C.rec(ID).donnees.reserves, 'saisie pendant l\'envoi', 'la saisie faite pendant l\'envoi est conservée'); eq(C.rec(ID).enAttente, false, 'et finit par partir');
  eq(srv.tables.renovation_dossiers[0].donnees.client.nom, 'Dupont-Martin', 'le premier envoi est bien arrivé'); eq(srv.tables.renovation_dossiers[0].donnees.reserves, 'saisie pendant l\'envoi', 'puis le second');

  // un autre appareil écrit entre la lecture et l'écriture : on refusionne, sans rien perdre
  const D = appareil(srv, { connecte: true }); await D.synchro.demander();
  let intru = false;
  D.brancher(creerClient((op) => {
    if (op.kind === 'update' && !intru) { intru = true; const l = srv.tables.renovation_dossiers[0]; l.donnees.client.email = 'a@b.fr'; l.version++; }
    return srv.executer(op);
  }, () => true));
  D.modifier(ID, (d) => { d.client.adresse = '1 rue X'; });
  await D.synchro.demander();
  const fin = srv.tables.renovation_dossiers[0].donnees.client;
  ok(fin.email === 'a@b.fr' && fin.adresse === '1 rue X', 'écriture concurrente : les deux modifications sont dans le dossier'); eq(D.dernier.etat, 'ok', 'et tout est à jour');

  // non connecté, tables absentes
  const E = appareil(srv, { connecte: false }); E.modifier('22222222-2222-2222-2222-222222222222', (d) => { d.client = { nom: 'Z' }; });
  await E.synchro.demander(); eq(E.dernier.etat, 'connexion', 'non connecté : signalé'); eq(E.dernier.enAttente, 1, 'rien perdu');
  const srv2 = creerServeur(); srv2.tables_absentes = true; const G = appareil(srv2, { connecte: true }); G.modifier(ID, (d) => { d.x = 1; });
  await G.synchro.demander(); eq(G.dernier.etat, 'installation', 'tables absentes : dit clairement'); ok(/schema\.sql/.test(G.dernier.message), 'avec le fichier à lancer');

  // réglages partagés (catalogue)
  const cli = srv.client({ connecte: true });
  eq(await S.tirerReglage(cli, 'tarif'), null, 'pas encore de tarif');
  eq(await S.pousserReglage(cli, 'tarif', { tarif: { T1: { pu: 30 } } }), 1, 'tarif envoyé'); eq(await S.pousserReglage(cli, 'tarif', { tarif: { T1: { pu: 31 } } }), 2, 'tarif remplacé, version suivante');
  eq((await S.tirerReglage(cli, 'tarif')).donnees.tarif.T1.pu, 31, 'tarif relu');

  console.log('OK : ' + n + ' vérifications');
})().catch((x) => { console.error('ÉCHEC', x.message || x); process.exit(1); });
