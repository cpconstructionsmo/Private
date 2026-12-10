// Faux Supabase en mémoire pour les tests de synchronisation (aucun réseau).
// `creerClient` est écrit sans dépendance extérieure : il se copie tel quel dans la page
// d'un test navigateur (voir sync_navigateur.js), où il envoie ses requêtes au serveur de Node.

// Le « client » : construit une requête (from/select/eq/…) et la remet à `executer(op)`.
function creerClient(executer, session) {
  // octets <-> texte pour traverser la frontière page / Node (test navigateur)
  const versB64 = async (blob) => { const u = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(t); };
  const deB64 = (b64, type) => { const t = atob(b64), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return new Blob([u], { type }); };
  return {
    storage: { from: (espace) => ({
      async upload(chemin, blob, opts) {
        const r = await executer({ table: '__storage', kind: 'upload', espace, chemin, type: (opts && opts.contentType) || blob.type, taille: blob.size, b64: await versB64(blob), connecte: !!(session && session()) });
        return { data: r.data, error: r.error };
      },
      async download(chemin) {
        const r = await executer({ table: '__storage', kind: 'download', espace, chemin, connecte: !!(session && session()) });
        return { data: r.data ? deB64(r.data.b64, r.data.type) : null, error: r.error };
      },
    }) },
    from(table) {
      const op = { table, filters: [] };
      const q = {
        select(cols) { if (!op.kind) op.kind = 'select'; else op.retour = true; return q; },
        eq(c, v) { op.filters.push([c, v]); return q; },
        order(c, o) { op.order = [c, o]; return q; },
        limit(n) { op.limit = n; return q; },
        maybeSingle() { op.single = true; return q; },
        insert(v) { op.kind = 'insert'; op.values = v; return q; },
        update(v) { op.kind = 'update'; op.values = v; return q; },
        then(res, rej) { op.connecte = !!(session && session()); return Promise.resolve(executer(op)).then(res, rej); },
      };
      return q;
    },
  };
}

// Le « serveur » : des tables en mémoire, un contrôle d'accès (connecté ou non) et des
// pannes à la demande (`hors_ligne`, `tables_absentes`).
function creerServeur() {
  const srv = { tables: {}, hors_ligne: false, tables_absentes: false, ecritures: 0, fichiers: {}, espace_absent: false, taille_max: Infinity };
  srv.executer = function (op) {
    if (srv.hors_ligne) return { data: null, error: { message: 'Failed to fetch' } };
    if (op.table === '__storage') {
      if (srv.espace_absent) return { data: null, error: { statusCode: '404', message: 'Bucket not found' } };
      if (!op.connecte) return { data: null, error: { statusCode: '403', message: 'new row violates row-level security policy' } };
      const cle = op.espace + '/' + op.chemin;
      if (op.kind === 'upload') {
        if (srv.fichiers[cle]) return { data: null, error: { statusCode: '409', message: 'The resource already exists' } };
        if (op.taille > srv.taille_max) return { data: null, error: { statusCode: '413', message: 'The object exceeded the maximum allowed size' } };
        srv.fichiers[cle] = { b64: op.b64, type: op.type }; return { data: { path: op.chemin }, error: null };
      }
      return srv.fichiers[cle] ? { data: srv.fichiers[cle], error: null } : { data: null, error: { statusCode: '404', message: 'Object not found' } };
    }
    if (srv.tables_absentes) return { data: null, error: { code: '42P01', message: 'relation does not exist' } };
    if (!op.connecte) return { data: null, error: { code: '42501', message: 'new row violates row-level security policy' } };
    const t = (srv.tables[op.table] = srv.tables[op.table] || []);
    const filtre = (l) => op.filters.every(([c, v]) => l[c] === v);
    const copie = (o) => JSON.parse(JSON.stringify(o));
    if (op.kind === 'select') {
      let l = t.filter(filtre).map(copie);
      if (op.order) { const asc = !(op.order[1] && op.order[1].ascending === false); l.sort((a, b) => (a[op.order[0]] < b[op.order[0]] ? -1 : 1) * (asc ? 1 : -1)); }
      if (op.limit) l = l.slice(0, op.limit);
      return { data: op.single ? (l[0] || null) : l, error: null };
    }
    if (op.kind === 'insert') {
      if (t.some((l) => l.id === op.values.id)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
      t.push(copie(op.values)); srv.ecritures++;
      return { data: [{ id: op.values.id }], error: null };
    }
    if (op.kind === 'update') {
      const cibles = t.filter(filtre);
      cibles.forEach((l) => Object.assign(l, copie(op.values)));
      if (cibles.length) srv.ecritures++;
      return { data: cibles.map((l) => ({ id: l.id })), error: null };
    }
    return { data: null, error: { message: 'opération inconnue' } };
  };
  // Un client branché sur ce serveur ; `etat.connecte` = la personne est connectée.
  srv.client = (etat) => creerClient((op) => srv.executer(op), () => etat.connecte);
  return srv;
}

module.exports = { creerClient, creerServeur };
