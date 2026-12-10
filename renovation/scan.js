// CP RENOVATION — lecteur d'export OpenPlan 3D (format Apple RoomPlan).
// La lecture du scan elle-même (redressement, pièces fermées, portes et fenêtres
// rattachées à leur mur) est faite par le convertisseur du relevé de visite,
// `releve/moteur/convertisseur.js`, déjà éprouvé sur des scans réels : on ne la
// réécrit pas. Ce fichier traduit son résultat en pièces pour le moteur de calcul.
// Rien n'est corrigé en silence : ce qui est estimé ou douteux est signalé.
(function (root) {
  'use strict';
  const r2 = (x) => Math.round(x * 100) / 100;
  const virg = (x) => r2(x).toString().replace('.', ',');

  function geometrie(points) {
    let aire = 0, per = 0, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      aire += a[0] * b[1] - b[0] * a[1];
      per += Math.hypot(b[0] - a[0], b[1] - a[1]);
      minX = Math.min(minX, a[0]); maxX = Math.max(maxX, a[0]); minZ = Math.min(minZ, a[1]); maxZ = Math.max(maxZ, a[1]);
    });
    return { aire: Math.abs(aire) / 2, perimetre: per, bw: maxX - minX, bh: maxZ - minZ };
  }

  // donnees = convertirRoomPlan(...).donnees ; doublons = doublonsPortesCoin(donnees)
  // prefixe : pour des identifiants de pièces uniques dans le dossier.
  function piecesDepuisDonnees(donnees, doublons, prefixe) {
    const pre = prefixe || 'sc' + Date.now().toString(36);
    return (donnees.pieces || []).map((sp, i) => {
      const g = geometrie(sp.points);
      const alertes = [];
      const p = { id: pre + '_' + (i + 1), nom: sp.nom, hauteur: r2(sp.hauteur || donnees.hauteurSousPlafond || 0), ouvertures: [] };
      const rectangle = sp.points.length === 4 && Math.abs(g.aire - g.bw * g.bh) / (g.aire || 1) < 0.02;
      if (rectangle) {
        p.longueur = r2(Math.max(g.bw, g.bh)); p.largeur = r2(Math.min(g.bw, g.bh));
      } else {
        // pièce irrégulière : surface et périmètre du contour scanné, gardés comme corrections visibles
        p.longueur = ''; p.largeur = '';
        p.corr = { sol: r2(g.aire), perimetre: r2(g.perimetre) };
        alertes.push('Pièce de forme irrégulière (' + sp.points.length + ' côtés) : surface ' + virg(g.aire) + ' m² lue sur le contour du scan.');
      }
      if (sp.cotesEstimees && sp.cotesEstimees.length) {
        alertes.push(sp.cotesEstimees.length + ' côté(s) estimé(s) : mur non scanné, dimensions à vérifier sur place.');
      }
      (donnees.ouvertures || []).forEach((o) => {
        if (o.piece !== sp.id) return;
        p.ouvertures.push({ type: o.type, largeur: r2(o.largeur), hauteur: r2(o.hauteur), nb: 1 });
      });
      (doublons || []).filter((d) => d.piece === sp.id).forEach((d) => {
        alertes.push('Deux portes (' + virg(d.largeurA) + ' m et ' + virg(d.largeurB) + ' m) de part et d\'autre d\'un même coin : peut-être une seule porte vue deux fois. À vérifier, retirez-en une si besoin.');
      });
      p.scan = { alertes };
      return p;
    });
  }

  // Un scan peut couvrir plusieurs niveaux (étages rassemblés dans un même export) : on les sépare d'après
  // la hauteur du pied de chaque mur, puis chaque niveau est lu à part par le convertisseur du relevé.
  // Deux murs dont les pieds sont à moins de 1,5 m l'un de l'autre sont du même niveau (marche, mezzanine,
  // dénivelé) : ne jamais couper une pièce en deux sur un détail. Un seul niveau : le scan reste tel quel.
  const ECART_NIVEAU = 1.5;
  const nomEtage = (i) => (i === 0 ? 'RDC' : 'Étage ' + i);
  function separerNiveaux(rp) {
    const murs = (rp.walls || []).filter((w) => Array.isArray(w.transform) && w.transform.length === 16 && Array.isArray(w.dimensions));
    if (murs.length < 2) return [{ rp, bas: 0 }];
    const bas = (w) => w.transform[13] - w.dimensions[1] / 2;
    const tri = murs.slice().sort((a, b) => bas(a) - bas(b));
    const groupes = [[tri[0]]];
    tri.slice(1).forEach((w) => { const g = groupes[groupes.length - 1]; if (bas(w) - bas(g[g.length - 1]) > ECART_NIVEAU) groupes.push([w]); else g.push(w); });
    if (groupes.length < 2) return [{ rp, bas: 0 }];
    const niv = groupes.map((g) => ({ g, ids: new Set(g.map((w) => w.identifier)), bas: Math.min(...g.map(bas)), haut: Math.max(...g.map((w) => w.transform[13] + w.dimensions[1] / 2)) }));
    const centre = (n) => (n.bas + n.haut) / 2;
    const plusProche = (y) => niv.reduce((m, n) => (Math.abs(y - centre(n)) < Math.abs(y - centre(m)) ? n : m));
    const yDe = (o) => (Array.isArray(o.transform) && o.transform.length === 16 ? o.transform[13] : 0);
    const dans = (liste, n) => (liste || []).filter((o) => (o.parentIdentifier != null && niv.some((x) => x.ids.has(o.parentIdentifier)) ? n.ids.has(o.parentIdentifier) : plusProche(yDe(o)) === n));
    return niv.map((n) => ({
      bas: n.bas,
      rp: Object.assign({}, rp, { walls: n.g, doors: dans(rp.doors, n), windows: dans(rp.windows, n), openings: dans(rp.openings, n),
        floors: dans(rp.floors, n), sections: dans(rp.sections, n) }),
    }));
  }

  // texte : contenu du fichier ; conv : { convertirRoomPlan, estRoomPlan, doublonsPortesCoin }
  function lireScan(texte, conv, prefixe) {
    let json;
    try { json = JSON.parse(texte); } catch (_) { throw new Error('Ce fichier n\'est pas un export OpenPlan 3D lisible (JSON attendu).'); }
    if (!conv.estRoomPlan(json)) throw new Error('Ce fichier n\'est pas un export RoomPlan d\'OpenPlan 3D (aucun mur reconnu).');
    const niveaux = separerNiveaux(json), resume = [], pieces = [];
    let total = 0, ignorees = 0;
    niveaux.forEach((nv, k) => {
      let res;
      try { res = conv.convertirRoomPlan(nv.rp); } catch (err) { if (niveaux.length === 1) throw err; resume.push(nomEtage(k) + ' : niveau non lisible (' + err.message + ').'); return; }
      const { donnees, rapport } = res;
      (rapport.avertissements || []).forEach((a) => resume.push(niveaux.length > 1 ? nomEtage(k) + ' : ' + a : a));
      ignorees += rapport.ignorees || 0; total += rapport.totalOuvertures || 0;
      const pre = (prefixe || 'sc' + Date.now().toString(36)) + (niveaux.length > 1 ? 'n' + k : '');
      const lues = piecesDepuisDonnees(donnees, conv.doublonsPortesCoin(donnees), pre);
      if (niveaux.length > 1) lues.forEach((p) => { p.etage = nomEtage(k); });
      pieces.push(...lues);
    });
    if (!pieces.length) throw new Error('Aucune pièce fermée reconnue dans ce scan : vérifiez que les murs se rejoignent.');
    if (niveaux.length > 1) resume.unshift(niveaux.length + ' niveaux détectés d\'après la hauteur des murs : le plus bas est appelé « RDC ». Les pièces portent leur étage, à corriger si besoin.');
    if (ignorees) resume.push(ignorees + ' ouverture(s) ignorée(s) car sur aucun mur de pièce.');
    return { pieces, avertissements: resume, nbOuverturesScan: total, niveaux: niveaux.length };
  }

  const API = { piecesDepuisDonnees, lireScan, separerNiveaux, nomEtage };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Scan = API;
})(typeof window !== 'undefined' ? window : globalThis);
