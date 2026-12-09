// CP RENOVATION — synchronisation iPhone / PC (Supabase), sur le modèle du relevé de visite.
//
// Tout s'écrit d'abord sur l'appareil (le dossier est « en attente »), puis part au serveur
// quand le réseau et la connexion le permettent. Le serveur garde un numéro de version par
// dossier : on lit la version, on FUSIONNE à trois voies (ce qu'on avait au dernier envoi,
// ce qu'on a maintenant, ce que l'autre appareil a écrit), puis on n'écrit que si la version
// n'a pas bougé entre-temps ; sinon on recommence. Deux appareils qui envoient en même temps
// ne s'écrasent donc jamais.
//
// Règles de fusion : un champ changé d'un seul côté est repris ; changé des deux côtés de
// façon différente = CONFLIT : la valeur de cet appareil est gardée et le conflit est
// signalé avec la valeur de l'autre (rien n'est perdu sans qu'on le dise) ; une suppression
// contre une modification garde la modification. Les listes dont les éléments ont un `id`
// (pièces, lignes libres) se fusionnent élément par élément.
//
// Le client Supabase et le stockage sont passés en paramètre : les tests les remplacent par
// des versions en mémoire (tests/t_sync.js).
(function (root) {
  'use strict';

  const ESSAIS = 4;
  const estObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const canon = (v) => {
    if (Array.isArray(v)) return v.map(canon);
    if (estObj(v)) { const o = {}; Object.keys(v).sort().forEach((k) => { if (v[k] !== undefined) o[k] = canon(v[k]); }); return o; }
    return v;
  };
  const egal = (a, b) => a === b || JSON.stringify(canon(a)) === JSON.stringify(canon(b));
  const tabId = (a) => Array.isArray(a) && a.every((x) => estObj(x) && typeof x.id === 'string');

  // chemin = suite de clés ; '#<id>' désigne un élément d'une liste à identifiants.
  function fus(base, loc, dist, ch, cf) {
    if (egal(loc, dist)) return loc;
    if (egal(loc, base)) return dist;          // seul l'autre appareil a changé
    if (egal(dist, base)) return loc;          // seul cet appareil a changé
    if (loc === undefined) { cf.push({ chemin: ch, local: undefined, distant: dist }); return dist; }   // supprimé ici, modifié là-bas : on garde
    if (dist === undefined) { cf.push({ chemin: ch, local: loc, distant: undefined }); return loc; }
    if (estObj(loc) && estObj(dist)) {
      const b = estObj(base) ? base : {}, out = {};
      new Set(Object.keys(loc).concat(Object.keys(dist))).forEach((k) => {
        const v = fus(b[k], loc[k], dist[k], ch.concat(k), cf);
        if (v !== undefined) out[k] = v;
      });
      return out;
    }
    if (tabId(loc) && tabId(dist)) {
      const b = tabId(base) ? base : [];
      const par = (a) => new Map(a.map((x) => [x.id, x]));
      const mb = par(b), ml = par(loc), md = par(dist), out = [];
      loc.map((x) => x.id).concat(dist.map((x) => x.id).filter((id) => !ml.has(id))).forEach((id) => {
        const seg = ch.concat('#' + id), bi = mb.get(id), li = ml.get(id), di = md.get(id);
        if (li && di) out.push(fus(bi, li, di, seg, cf));
        else if (li) {                          // absent de l'autre appareil
          if (bi && egal(li, bi)) return;       // supprimé là-bas, inchangé ici : supprimé
          if (bi) cf.push({ chemin: seg, local: li, distant: undefined });
          out.push(li);
        } else {                                // absent d'ici
          if (bi && egal(di, bi)) return;       // supprimé ici, inchangé là-bas : supprimé
          if (bi) cf.push({ chemin: seg, local: undefined, distant: di });
          out.push(di);
        }
      });
      return out;
    }
    cf.push({ chemin: ch, local: loc, distant: dist });
    return loc;
  }
  function fusion3(base, local, distant) {
    const conflits = [];
    const valeur = fus(base === null ? undefined : base, local, distant, [], conflits);
    return { valeur, conflits };
  }

  // Applique une valeur à un chemin de conflit (« Prendre l'autre »). `undefined` supprime.
  function poserChemin(racine, chemin, valeur) {
    let cur = racine;
    for (let i = 0; i < chemin.length; i++) {
      const seg = chemin[i], dernier = i === chemin.length - 1;
      if (seg[0] === '#' && Array.isArray(cur)) {
        const j = cur.findIndex((x) => x.id === seg.slice(1));
        if (dernier) { if (valeur === undefined) { if (j >= 0) cur.splice(j, 1); } else if (j >= 0) cur[j] = valeur; else cur.push(valeur); return racine; }
        if (j < 0) return racine; cur = cur[j];
      } else {
        if (dernier) { if (valeur === undefined) delete cur[seg]; else cur[seg] = valeur; return racine; }
        if (cur[seg] === undefined) cur[seg] = {};
        cur = cur[seg];
      }
    }
    return racine;
  }

  // Ce que veut dire une erreur, en mots de chantier.
  function lireErreur(e) {
    const code = (e && (e.code || e.status || e.statusCode)) || '';
    const msg = String((e && (e.message || e.error)) || e || '');
    if (code === '42P01' || code === 'PGRST205' || /does not exist|schema cache/i.test(msg))
      return { type: 'installation', message: 'Le serveur n\'est pas encore prêt (tables de CP RENOVATION à installer : supabase/renovation/schema.sql). Tout reste enregistré sur l\'appareil.' };
    if (code === 401 || code === 403 || code === '42501' || /JWT|not authorized|row-level security|permission/i.test(msg))
      return { type: 'connexion', message: 'Connexion expirée : reconnectez-vous. Tout reste enregistré sur l\'appareil.' };
    if (/Failed to fetch|NetworkError|Load failed|network|fetch/i.test(msg) || code === 'hors_ligne')
      return { type: 'reseau', message: 'Pas de réseau : tout est enregistré sur l\'appareil, l\'envoi se fera au retour du réseau.' };
    return { type: 'autre', message: 'Envoi impossible pour l\'instant (' + (msg || code || 'erreur inconnue').slice(0, 120) + '). Tout reste enregistré sur l\'appareil.' };
  }

  // Stockage local des dossiers, au-dessus d'un `magasin` { lire() → { id: fiche }, ecrire(objet) }
  // (localStorage dans l'application, la mémoire dans les tests). Une fiche :
  // { id, donnees, base, version, enAttente, rev, maj, conflits }.
  //   base = le dossier tel qu'il était au dernier échange avec le serveur (point de départ de la fusion),
  //   rev  = compteur de modifications locales (pour savoir si on a écrit pendant un envoi).
  // `surDonnees(id, donnees)` prévient l'application quand un dossier change à cause du serveur.
  function creerStock(magasin, surDonnees, maintenant) {
    const now = maintenant || (() => new Date().toISOString());
    const prevenir = surDonnees || (() => {});
    return {
      lire: async (id) => magasin.lire()[id] || null,
      idsEnAttente: async () => Object.values(magasin.lire()).filter((r) => r.enAttente).map((r) => r.id),
      nombreEnAttente: async () => Object.values(magasin.lire()).filter((r) => r.enAttente).length,
      // un enregistrement fait par la personne, sur cet appareil
      enregistrer(id, donnees) {
        const tous = magasin.lire(), r = tous[id] || { id, base: null, version: 0, rev: 0, conflits: [] };
        r.donnees = donnees; r.rev = (r.rev || 0) + 1; r.enAttente = true; r.maj = now();
        tous[id] = r; magasin.ecrire(tous);
      },
      async confirmer(id, fusionne, rev, version, conflits) {
        const tous = magasin.lire(), r = tous[id]; if (!r) return;
        const nouveaux = conflits || [];
        r.conflits = (r.conflits || []).filter((c) => !nouveaux.some((n) => egal(n.chemin, c.chemin))).concat(nouveaux);
        r.version = version;
        let change = false;
        if (r.rev === rev) {                       // rien n'a été écrit pendant l'envoi : le dossier fusionné fait foi
          change = !egal(fusionne, r.donnees);
          r.donnees = fusionne; r.base = fusionne; r.enAttente = false;
        } else r.enAttente = true;                 // modifié pendant l'envoi : une nouvelle passe fusionnera la suite
        magasin.ecrire(tous);
        if (change) prevenir(id, fusionne);
      },
      async recevoir(id, donnees, version) {
        const tous = magasin.lire(), r = tous[id];
        if (!r) { tous[id] = { id, donnees, base: donnees, version, enAttente: false, rev: 0, maj: now(), conflits: [] }; magasin.ecrire(tous); prevenir(id, donnees); return; }
        if (r.enAttente || version <= (r.version || 0)) return;   // une modification locale à envoyer : la fusion s'en chargera
        r.donnees = donnees; r.base = donnees; r.version = version; r.maj = now();
        magasin.ecrire(tous); prevenir(id, donnees);
      },
      // « Garder le mien » / « Prendre l'autre » : le conflit est réglé
      reglerConflit(id, chemin) {
        const tous = magasin.lire(), r = tous[id]; if (!r) return;
        r.conflits = (r.conflits || []).filter((c) => !egal(c.chemin, chemin)); magasin.ecrire(tous);
      },
    };
  }

  // stock : { lire(id), idsEnAttente(), nombreEnAttente(), confirmer(id, fus, rev, version, conflits), recevoir(id, donnees, version) }
  function creerSynchro({ supa, stock, enLigne, surEtat, table }) {
    const T = table || 'renovation_dossiers';
    enLigne = enLigne || (() => true); surEtat = surEtat || (() => {});
    let enCours = false, relancer = false;

    async function envoyer(id) {
      for (let essai = 0; essai < ESSAIS; essai++) {
        const rec = await stock.lire(id);
        if (!rec || !rec.enAttente) return;
        const { data, error } = await supa.from(T).select('donnees,version').eq('id', id).maybeSingle();
        if (error) throw error;
        let valeur = rec.donnees, conflits = [], ecrit, version;
        if (data) { const r = fusion3(rec.base || null, rec.donnees, data.donnees); valeur = r.valeur; conflits = r.conflits; }
        if (!data) {
          const r = await supa.from(T).insert({ id, donnees: valeur, version: 1, maj_le: new Date().toISOString() }).select('id');
          if (r.error && r.error.code === '23505') continue;     // créé entre-temps par l'autre appareil : on refusionne
          if (r.error) throw r.error;
          ecrit = true; version = 1;
        } else if (egal(valeur, data.donnees)) {
          ecrit = true; version = data.version;                  // rien à écrire : le serveur a déjà tout
        } else {
          const r = await supa.from(T).update({ donnees: valeur, version: data.version + 1, maj_le: new Date().toISOString() })
            .eq('id', id).eq('version', data.version).select('id');
          if (r.error) throw r.error;
          ecrit = (r.data || []).length > 0; version = data.version + 1;
        }
        if (ecrit) { await stock.confirmer(id, valeur, rec.rev, version, conflits); return; }
      }
      throw { code: 'conflit', message: 'le dossier change sans cesse sur un autre appareil ; nouvel essai plus tard' };
    }

    // Reprend les dossiers du serveur (créés ou retouchés sur un autre appareil).
    async function tirer() {
      const { data, error } = await supa.from(T).select('id,donnees,version,maj_le').order('maj_le', { ascending: false }).limit(200);
      if (error) throw error;
      for (const l of data || []) await stock.recevoir(l.id, l.donnees, l.version);
    }

    async function passe() {
      if (!enLigne()) { surEtat({ etat: 'horsligne', enAttente: await stock.nombreEnAttente(), message: lireErreur({ code: 'hors_ligne' }).message }); return; }
      surEtat({ etat: 'synchro', enAttente: await stock.nombreEnAttente() });
      try {
        // ce qui a été saisi pendant un envoi repart dans la même passe (trois tours au plus)
        for (let tour = 0; tour < 3; tour++) {
          const ids = await stock.idsEnAttente();
          if (!ids.length) break;
          for (const id of ids) await envoyer(id);
        }
        await tirer();
        surEtat({ etat: 'ok', enAttente: await stock.nombreEnAttente() });
      } catch (e) {
        const l = lireErreur(e);
        surEtat({ etat: l.type === 'reseau' ? 'horsligne' : l.type, enAttente: await stock.nombreEnAttente(), message: l.message });
      }
    }

    // Une seule passe à la fois ; une demande arrivée pendant une passe en relance une.
    async function demander() {
      if (enCours) { relancer = true; return; }
      enCours = true;
      try { do { relancer = false; await passe(); } while (relancer); } finally { enCours = false; }
    }
    return { demander, envoyer, tirer };
  }

  // Réglages partagés (le catalogue tarifaire) : le dernier envoi explicite remplace le précédent.
  async function pousserReglage(supa, id, donnees, table) {
    const T = table || 'renovation_reglages';
    for (let essai = 0; essai < ESSAIS; essai++) {
      const { data, error } = await supa.from(T).select('version').eq('id', id).maybeSingle();
      if (error) throw error;
      if (!data) {
        const r = await supa.from(T).insert({ id, donnees, version: 1, maj_le: new Date().toISOString() }).select('id');
        if (r.error && r.error.code === '23505') continue;
        if (r.error) throw r.error;
        return 1;
      }
      const r = await supa.from(T).update({ donnees, version: data.version + 1, maj_le: new Date().toISOString() }).eq('id', id).eq('version', data.version).select('id');
      if (r.error) throw r.error;
      if ((r.data || []).length) return data.version + 1;
    }
    throw { code: 'conflit', message: 'le réglage change sans cesse ; nouvel essai plus tard' };
  }
  async function tirerReglage(supa, id, table) {
    const { data, error } = await supa.from(table || 'renovation_reglages').select('donnees,version').eq('id', id).maybeSingle();
    if (error) throw error;
    return data || null;
  }

  const API = { fusion3, poserChemin, egal, lireErreur, creerSynchro, creerStock, pousserReglage, tirerReglage };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Sync = API;
})(typeof window !== 'undefined' ? window : globalThis);
