/* Photos et documents d'un dossier de CP RENOVATION.

   Le fichier lui-même (octets) ne va jamais dans le dossier de préchiffrage : il
   se garde sur l'appareil (IndexedDB) et part dans l'espace privé « renovation »
   de Supabase. Le dossier ne porte que la fiche : { id, nom, type, taille, … }
   (photos d'une pièce : `piece.photos`, documents : `dossier.documents`), donc
   elle se synchronise avec le dossier (sync.js) et se fusionne élément par élément.

   Règles :
   - tout s'écrit d'abord sur l'appareil, l'envoi se fait au retour du réseau ;
   - un fichier envoyé ne change plus (son identifiant ne sert qu'une fois) ; un
     fichier déjà présent sur le serveur compte comme envoyé ;
   - rien n'est jamais supprimé sur le serveur (l'application n'en a pas le droit) :
     « retirer » enlève le fichier du dossier et de l'appareil ;
   - un fichier absent de l'appareil se télécharge à la demande (autre appareil). */
(function (root) {
  'use strict';
  const ESPACE = 'renovation';
  const TAILLE_MAX = 20 * 1024 * 1024; // 20 Mo par fichier (même limite côté serveur : schema.sql)

  // Toutes les fiches de fichiers d'un dossier : photos des pièces, puis documents.
  function listerMedias(dossier) {
    const l = [];
    ((dossier && dossier.pieces) || []).forEach((p) => (p.photos || []).forEach((f) => l.push({ ...f, genre: 'photo', piece: p.id })));
    ((dossier && dossier.documents) || []).forEach((f) => l.push({ ...f, genre: 'document' }));
    return l;
  }

  // Chemin sur le serveur : un sous-dossier par dossier de préchiffrage.
  const chemin = (dossier, id) => dossier + '/' + id;

  // Un « magasin » asynchrone clé → fiche : en mémoire (tests) ou IndexedDB (navigateur).
  function magasinMemoire() {
    const m = new Map();
    return {
      lire: async (id) => m.get(id) || null,
      ecrire: async (id, rec) => { m.set(id, rec); },
      supprimer: async (id) => { m.delete(id); },
      tout: async () => Array.from(m.values()),
    };
  }
  function magasinIndexedDB(nom) {
    const ouvrir = () => new Promise((ok, ko) => {
      const r = indexedDB.open(nom || 'cpRenovation', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('medias', { keyPath: 'id' });
      r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
    });
    let base = null;
    const tx = async (mode, f) => {
      base = base || await ouvrir();
      return new Promise((ok, ko) => { const t = base.transaction('medias', mode), r = f(t.objectStore('medias')); t.oncomplete = () => ok(r.result); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error); });
    };
    return {
      lire: async (id) => (await tx('readonly', (s) => s.get(id))) || null,
      ecrire: (id, rec) => tx('readwrite', (s) => s.put(rec)),
      supprimer: (id) => tx('readwrite', (s) => s.delete(id)),
      tout: async () => (await tx('readonly', (s) => s.getAll())) || [],
    };
  }

  // Ce que dit le serveur quand un envoi ne passe pas : { type, message }.
  function classer(erreur, lireErreur) {
    const e = erreur || {};
    const code = Number(e.statusCode || e.status || 0), msg = String(e.message || e.error || erreur || '');
    if (/bucket not found/i.test(msg) || (code === 404 && /bucket/i.test(msg)))
      return { type: 'installation', message: 'L\'espace de fichiers « ' + ESPACE + ' » n\'est pas encore installé (supabase/renovation/schema.sql). Les fichiers restent sur l\'appareil.' };
    if (code === 413 || /exceeded|too large|payload/i.test(msg))
      return { type: 'refus', message: 'Fichier trop gros pour le serveur.' };
    if (code === 401 || code === 403 || /JWT|not authorized|row-level security|permission|unauthorized/i.test(msg))
      return { type: 'connexion', message: 'Connexion expirée : reconnectez-vous. Les fichiers restent sur l\'appareil.' };
    if (lireErreur) { const l = lireErreur({ message: msg, code: e.code }); return { type: l.type, message: l.message }; }
    return /fetch|network|load failed/i.test(msg) ? { type: 'reseau', message: 'Pas de réseau.' } : { type: 'autre', message: msg.slice(0, 120) };
  }
  const dejaLa = (e) => !!e && (Number(e.statusCode || e.status) === 409 || /already exists|duplicate/i.test(String(e.message || '')));

  /* creerMedias({ magasin, supa, enLigne, lireErreur, surChangement })
     - magasin : magasinMemoire() ou magasinIndexedDB()
     - supa    : client Supabase (storage.from(espace).upload / download)
     - surChangement() : prévient l'écran (compteur, vignettes) */
  function creerMedias(o) {
    const magasin = o.magasin, supa = o.supa, enLigne = o.enLigne || (() => true), prevenir = o.surChangement || (() => {});
    let attente = 0, refuses = 0, enCours = false, etat = { etat: 'ok' };
    const stock = () => supa.storage.from(ESPACE);
    async function compter() {
      const t = await magasin.tout();
      attente = t.filter((r) => !r.envoye && !r.refus).length; refuses = t.filter((r) => r.refus).length;
      prevenir();
    }

    // Garde un fichier sur l'appareil, en attente d'envoi.
    async function ajouter(f) {
      if (!f.blob) throw new Error('Fichier vide.');
      if (f.blob.size > TAILLE_MAX) throw new Error('Fichier trop gros (' + Math.round(f.blob.size / 1048576) + ' Mo) : 20 Mo au plus.');
      await magasin.ecrire(f.id, { id: f.id, dossier: f.dossier, blob: f.blob, type: f.type || f.blob.type || 'application/octet-stream', nom: f.nom || f.id, taille: f.blob.size, envoye: false });
      await compter();
    }

    // Retire le fichier de l'appareil (la copie du serveur reste : on n'y supprime rien).
    async function retirer(id) { await magasin.supprimer(id); await compter(); }

    // Une passe d'envoi : les fichiers en attente, un par un. S'arrête au premier souci réseau ou de connexion.
    async function envoyer() {
      if (enCours) return etat; enCours = true;
      try {
        if (!enLigne()) { etat = { etat: 'horsligne' }; return etat; }
        const liste = (await magasin.tout()).filter((r) => !r.envoye && !r.refus);
        for (const r of liste) {
          let res;
          try { res = await stock().upload(chemin(r.dossier, r.id), r.blob, { contentType: r.type, upsert: false }); }
          catch (e) { res = { error: e }; }
          if (res && res.error && !dejaLa(res.error)) {
            const c = classer(res.error, o.lireErreur);
            if (c.type === 'refus') { await magasin.ecrire(r.id, { ...r, refus: c.message }); continue; }
            etat = { etat: c.type === 'reseau' ? 'horsligne' : c.type, message: c.message }; return etat;
          }
          // le fichier a pu être retiré pendant l'envoi : on ne remet pas une fiche fantôme
          if (await magasin.lire(r.id)) await magasin.ecrire(r.id, { ...r, envoye: true });
        }
        etat = { etat: 'ok' }; return etat;
      } finally { enCours = false; await compter(); }
    }

    // Le fichier d'une fiche : celui de l'appareil, sinon téléchargé (et gardé) s'il est sur le serveur.
    async function obtenir(fiche, dossier) {
      const loc = await magasin.lire(fiche.id);
      if (loc && loc.blob) return loc.blob;
      if (!enLigne()) return null;
      try {
        const { data, error } = await stock().download(chemin(dossier, fiche.id));
        if (error || !data) return null;
        await magasin.ecrire(fiche.id, { id: fiche.id, dossier, blob: data, type: fiche.type || data.type, nom: fiche.nom, taille: data.size, envoye: true });
        return data;
      } catch (_) { return null; }
    }

    // Télécharge ce qui manque sur cet appareil (fichiers ajoutés ailleurs) ; renvoie le nombre rapatrié.
    async function rapatrier(fiches, dossier) {
      let n = 0;
      for (const f of fiches) {
        if (await magasin.lire(f.id)) continue;
        if (await obtenir(f, dossier)) n++; else if (!enLigne()) break;
      }
      if (n) prevenir();
      return n;
    }

    async function statut(id) { const r = await magasin.lire(id); return r ? (r.refus ? 'refuse' : r.envoye ? 'envoye' : 'attente') : 'absent'; }
    async function reessayerRefuses() { const t = await magasin.tout(); for (const r of t) if (r.refus) { const { refus, ...s } = r; await magasin.ecrire(r.id, s); } await compter(); }

    compter();
    return { ajouter, retirer, envoyer, obtenir, rapatrier, statut, reessayerRefuses, compter,
      enAttente: () => attente, refuses: () => refuses, etat: () => etat };
  }

  const API = { ESPACE, TAILLE_MAX, listerMedias, chemin, creerMedias, magasinMemoire, magasinIndexedDB, classer };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Medias = API;
})(typeof window !== 'undefined' ? window : globalThis);
