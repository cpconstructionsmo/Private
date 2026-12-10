// Photos et documents : liste, envoi différé, reprise, doublons, refus, téléchargement depuis un autre appareil.
const assert = require('assert');
const M = require('../medias.js');
const { creerClient, creerServeur } = require('./faux_supabase.js');
let n = 0; const chk = (c, m) => { n++; assert(c, m); };
const blob = (t, type) => new Blob([t], { type: type || 'image/jpeg' });
const lire = async (b) => Buffer.from(await b.arrayBuffer()).toString();

(async () => {
  // listerMedias
  const d = { pieces: [{ id: 'a', photos: [{ id: 'f1', nom: 'x.jpg' }] }, { id: 'b' }], documents: [{ id: 'd1', nom: 'plan.pdf' }] };
  const l = M.listerMedias(d);
  chk(l.length === 2 && l[0].genre === 'photo' && l[0].piece === 'a' && l[1].genre === 'document', 'liste des fiches');
  chk(M.listerMedias({}).length === 0 && M.listerMedias(null).length === 0, 'dossier vide');

  const srv = creerServeur(), etat = { connecte: true }, supa = srv.client(etat);
  let ligne = true, changements = 0;
  const A = M.creerMedias({ magasin: M.magasinMemoire(), supa, enLigne: () => ligne, surChangement: () => changements++ });
  const B = M.creerMedias({ magasin: M.magasinMemoire(), supa, enLigne: () => ligne });

  // hors ligne : gardé sur l'appareil, rien n'part
  ligne = false;
  await A.ajouter({ id: 'f1', dossier: 'D1', blob: blob('octets-1'), nom: 'x.jpg' });
  chk(A.enAttente() === 1, 'en attente');
  chk((await A.envoyer()).etat === 'horsligne' && Object.keys(srv.fichiers).length === 0, 'hors ligne : rien envoyé');
  chk(await A.statut('f1') === 'attente', 'statut attente');
  // retour du réseau
  ligne = true;
  chk((await A.envoyer()).etat === 'ok' && A.enAttente() === 0, 'envoi au retour du réseau');
  chk(Object.keys(srv.fichiers).join() === 'renovation/D1/f1', 'chemin = dossier/id dans l\'espace renovation');
  chk(await A.statut('f1') === 'envoye', 'statut envoyé (copie gardée pour la lecture hors ligne)');
  await A.envoyer(); chk(Object.keys(srv.fichiers).length === 1, 'pas de renvoi');

  // un autre appareil télécharge ce qui lui manque
  const b1 = await B.obtenir({ id: 'f1', nom: 'x.jpg' }, 'D1');
  chk(b1 && await lire(b1) === 'octets-1', 'téléchargé depuis le serveur');
  chk(await B.statut('f1') === 'envoye' && B.enAttente() === 0, 'gardé localement, rien à renvoyer');
  chk(await B.obtenir({ id: 'zz' }, 'D1') === null, 'fichier pas encore sur le serveur : null, pas d\'erreur');
  ligne = false; chk(await B.obtenir({ id: 'zz' }, 'D1') === null, 'hors ligne : null');
  ligne = true;
  chk(await B.rapatrier([{ id: 'f1' }, { id: 'zz' }], 'D1') === 0, 'rapatrier : déjà là ou absent');

  // fichier déjà présent sur le serveur (renvoi après coupure en plein envoi) : compte comme envoyé
  await B.ajouter({ id: 'f1b', dossier: 'D1', blob: blob('x') });
  srv.fichiers['renovation/D1/f1b'] = { b64: 'eA==', type: 'image/jpeg' };
  chk((await B.envoyer()).etat === 'ok' && B.enAttente() === 0, 'déjà sur le serveur = envoyé');

  // connexion expirée : on s'arrête, rien n'est perdu
  etat.connecte = false;
  await A.ajouter({ id: 'd1', dossier: 'D1', blob: blob('pdf', 'application/pdf'), nom: 'plan.pdf' });
  const r = await A.envoyer();
  chk(r.etat === 'connexion' && A.enAttente() === 1, 'connexion expirée signalée');
  etat.connecte = true;
  // espace non installé
  srv.espace_absent = true; chk((await A.envoyer()).etat === 'installation', 'espace à installer'); srv.espace_absent = false;
  // panne réseau pendant l'envoi
  srv.hors_ligne = true; chk((await A.envoyer()).etat === 'horsligne' && A.enAttente() === 1, 'panne réseau');
  srv.hors_ligne = false;
  chk((await A.envoyer()).etat === 'ok' && A.enAttente() === 0, 'reprise');

  // refus du serveur (trop gros) : signalé, ne bloque pas les autres, pas réessayé
  srv.taille_max = 5;
  await A.ajouter({ id: 'gros', dossier: 'D1', blob: blob('123456789') });
  await A.ajouter({ id: 'petit', dossier: 'D1', blob: blob('ok') });
  chk((await A.envoyer()).etat === 'ok', 'passe terminée malgré le refus');
  chk(await A.statut('gros') === 'refuse' && await A.statut('petit') === 'envoye' && A.refuses() === 1 && A.enAttente() === 0, 'refus isolé');
  srv.taille_max = Infinity; await A.envoyer(); chk(await A.statut('gros') === 'refuse', 'un refus n\'est pas réessayé seul');
  await A.reessayerRefuses(); await A.envoyer(); chk(await A.statut('gros') === 'envoye', 'réessayer les refusés');

  // limite côté appareil
  let err = null; try { await A.ajouter({ id: 'enorme', dossier: 'D1', blob: { size: M.TAILLE_MAX + 1 } }); } catch (e) { err = e; }
  chk(err && /20 Mo/.test(err.message), 'plus de 20 Mo refusé sur l\'appareil');
  err = null; try { await A.ajouter({ id: 'vide', dossier: 'D1' }); } catch (e) { err = e; }
  chk(err, 'fichier vide refusé');

  // retirer : enlevé de l'appareil, la copie du serveur reste (aucune suppression distante)
  const avant = Object.keys(srv.fichiers).length;
  await A.retirer('f1'); chk(await A.statut('f1') === 'absent' && Object.keys(srv.fichiers).length === avant, 'retrait local seulement');
  // retiré avant l'envoi : jamais envoyé
  ligne = false; await A.ajouter({ id: 'jamais', dossier: 'D1', blob: blob('j') }); await A.retirer('jamais'); ligne = true;
  await A.envoyer(); chk(!srv.fichiers['renovation/D1/jamais'] && A.enAttente() === 0, 'retiré avant envoi : rien parti');
  chk(changements > 0, 'l\'écran est prévenu');
  console.log('OK : ' + n + ' vérifications');
})().catch((x) => { console.error('ÉCHEC', x.message); process.exit(1); });
