/* Relevé de visite — le métré de construction lu sur le plan.

   Sans navigateur ni réseau : ce module se teste seul (tests/t_releve_metrage.js).

   Le chiffrage précis (chiffrage.js) remet à l'échelle les quantités d'un dossier de référence par une grandeur :
   surface habitable S, garage Sg, périmètre P. Jusqu'ici P n'était pas lu sur le plan mais estimé à 0,667 × S, et rien
   ne comptait les fenêtres, les portes ni les cloisons. Ici, ces grandeurs sont MESURÉES sur le plan (format du moteur de
   relevé : pièces en polygones, ouvertures posées sur le mur d'une pièce), avec les mêmes règles pour tous les plans.

   Principe : une quantité n'est remise à l'échelle que par un RAPPORT (nouvelle grandeur / grandeur du dossier de
   référence). Ce qui compte n'est donc pas la valeur absolue, mais que le plan neuf et les dossiers de référence soient
   mesurés de la même façon : une seule fonction, ce module, pour tous.

   Les murs extérieurs sont les côtés de pièce qu'aucune autre pièce du même niveau ne longe ; les cloisons sont les
   côtés communs, comptés une fois. Estimation d'avant-projet, à confirmer : jamais un métré d'exécution. */

const nb = v => typeof v === 'number' && isFinite(v) ? v : (typeof v === 'string' && isFinite(parseFloat(v.replace(',', '.'))) ? parseFloat(v.replace(',', '.')) : null);
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const aire = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };

/* une pièce de garage n'est pas de la surface habitable (même règle que chiffrage.js) */
export const EST_ANNEXE = /garage|carport|abri\b|remise|atelier|bûcher|bucher/i;
const EST_EAU = /salle de bain|salle d'eau|salle d’eau|sdb|sde\b|douche|\bwc\b|toilette|lavabo/i;
const EST_CUISINE = /cuisine/i;

/* réglages par défaut (mètres) */
export const REGLAGES = {
  tolMur: 0.5,      // deux côtés de pièce parallèles à moins de cette distance sont les deux faces d'un même mur
  pont: 0.6,        // un trou plus court entre deux murs extérieurs alignés est la tête d'une cloison qui s'y raccorde
  epExt: 0.3,       // épaisseur des murs extérieurs (pour passer du nu intérieur à l'extérieur)
  hauteur: 2.5,     // hauteur sous plafond à défaut
  plancher: 0.2,    // épaisseur d'un plancher d'étage (hauteur brute des murs d'un niveau sous un étage)
  porte: 2.04, fenetre: 1.2, allege: 0.9,   // dimensions des ouvertures à défaut (comme releve/metres.js)
};

const long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/* les intervalles [t0, t1] (en mètres le long de a→b) que l'autre côté c→d longe, s'il lui est parallèle et proche */
function recouvrement(a, b, c, d, tol) {
  const L = long(a, b); if (L < 1e-6) return null;
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const M = long(c, d); if (M < 1e-6) return null;
  const vx = (d[0] - c[0]) / M, vy = (d[1] - c[1]) / M;
  if (Math.abs(ux * vy - uy * vx) > 0.05) return null;                       // pas parallèles (≈ 3°)
  const perp = p => Math.abs((p[0] - a[0]) * -uy + (p[1] - a[1]) * ux);
  if (perp(c) > tol || perp(d) > tol) return null;                            // trop loin pour être le même mur
  const t = p => (p[0] - a[0]) * ux + (p[1] - a[1]) * uy;
  const t0 = Math.max(0, Math.min(t(c), t(d))), t1 = Math.min(L, Math.max(t(c), t(d)));
  return t1 - t0 > 0.02 ? [t0, t1] : null;
}
/* union d'intervalles, triés et fusionnés */
function union(iv) {
  const s = iv.slice().sort((p, q) => p[0] - q[0]), out = [];
  for (const x of s) { const l = out[out.length - 1]; if (l && x[0] <= l[1] + 1e-9) l[1] = Math.max(l[1], x[1]); else out.push([x[0], x[1]]); }
  return out;
}
/* un petit trou entre deux parties longées par des pièces est la tête d'une cloison qui s'y raccorde : le mur reste intérieur */
const sansTrous = (iv, trou) => { const out = []; for (const x of iv) { const l = out[out.length - 1]; if (l && x[0] - l[1] <= trou) l[1] = x[1]; else out.push([x[0], x[1]]); } return out; };
const mesure = iv => iv.reduce((t, x) => t + (x[1] - x[0]), 0);
const dans = (iv, t) => iv.some(x => t >= x[0] - 1e-9 && t <= x[1] + 1e-9);

/* les grandeurs de construction d'un relevé au format du moteur (`donnees` de releveDepuisDessin ou d'un scan) */
export function grandeursDepuisReleve(donnees, reglages) {
  const R = Object.assign({}, REGLAGES, reglages || {});
  const pieces = ((donnees && donnees.pieces) || []).filter(p => Array.isArray(p.points) && p.points.length >= 3);
  const ouvertures = (donnees && donnees.ouvertures) || [];
  const H0 = nb(donnees && donnees.hauteurSousPlafond) > 0 ? nb(donnees.hauteurSousPlafond) : R.hauteur;
  if (!pieces.length) return null;
  const hDe = p => nb(p.hauteur) > 0 ? nb(p.hauteur) : H0;
  const etages = [...new Set(pieces.map(p => p.etage || 0))].sort((a, b) => a - b);
  const doutes = [];

  /* par côté de pièce : la part longée par une autre pièce du même niveau (mur intérieur) et le reste (mur extérieur) */
  const cotes = new Map();               // `${pieceId}#${i}` → { L, couvert: [[t0,t1]…], piece, i, a, b }
  for (const p of pieces) {
    const pts = p.points, n = pts.length, autres = pieces.filter(o => o !== p && (o.etage || 0) === (p.etage || 0));
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], L = long(a, b);
      if (L < 0.05) continue;
      const iv = [];
      for (const o of autres) for (let k = 0; k < o.points.length; k++) {
        const r = recouvrement(a, b, o.points[k], o.points[(k + 1) % o.points.length], R.tolMur);
        if (r) iv.push(r);
      }
      cotes.set(p.id + '#' + i, { L, couvert: sansTrous(union(iv), R.pont), piece: p, i, a, b });
    }
  }

  const niveaux = etages.map(e => {
    const ps = pieces.filter(p => (p.etage || 0) === e), H = Math.max(...ps.map(hDe));
    let interieurDouble = 0, exterieur = 0;
    const segs = [];                      // les morceaux extérieurs, pour jeter un pont sur la tête des cloisons
    for (const p of ps) for (let i = 0; i < p.points.length; i++) {
      const c = cotes.get(p.id + '#' + i); if (!c) continue;
      const cov = mesure(c.couvert); interieurDouble += cov; exterieur += c.L - cov;
      const ux = (c.b[0] - c.a[0]) / c.L, uy = (c.b[1] - c.a[1]) / c.L;
      let t = 0;
      for (const [t0, t1] of c.couvert.concat([[c.L, c.L]])) { if (t0 - t > 0.02) segs.push({ a: [c.a[0] + ux * t, c.a[1] + uy * t], b: [c.a[0] + ux * t0, c.a[1] + uy * t0] }); t = Math.max(t, t1); }
    }
    /* la tête d'une cloison qui bute sur un mur extérieur laisse un trou entre deux pièces : le mur y passe */
    let ponts = 0;
    for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
      const A = segs[i], B = segs[j];
      for (const [p, q] of [[A.a, B.a], [A.a, B.b], [A.b, B.a], [A.b, B.b]]) {
        const g = long(p, q);
        if (g > 0.02 && g <= R.pont) {
          const ox = A.b[0] - A.a[0], oy = A.b[1] - A.a[1], lo = Math.hypot(ox, oy) || 1;
          const par = Math.abs((q[0] - p[0]) * oy - (q[1] - p[1]) * ox) / lo / g;   // sinus de l'angle entre le trou et le segment : 0 = aligné
          if (par < 0.1) ponts += g;
        }
      }
    }
    const exterieurInt = exterieur + ponts;                      // au nu intérieur
    const hBrute = H + (e < etages[etages.length - 1] ? R.plancher : 0);
    const sol = ps.reduce((t, p) => t + aire(p.points), 0);
    return { etage: e, H, hBrute, sol: r2(sol), murExtInt: r2(exterieurInt), Pext: r2(exterieurInt + 8 * R.epExt),
      cloisonsMl: r2(interieurDouble / 2), nbPieces: ps.length };
  });

  /* les ouvertures : sur un mur extérieur ou à l'intérieur, d'après la place de leur centre sur le côté de la pièce */
  const nbO = { fenetres: 0, portesFenetres: 0, portesExt: 0, portesInt: 0, passages: 0 };
  let ouvExtM2 = 0, fenM2 = 0;
  for (const o of ouvertures) {
    const p = pieces.find(x => x.id === o.piece), c = p && cotes.get(p.id + '#' + o.mur);
    if (!c) { doutes.push('Une ouverture n’est posée sur aucun mur du plan : ignorée.'); continue; }
    const w = nb(o.largeur) || 0, t = (nb(o.position) || 0) + w / 2, ext = !dans(c.couvert, t);
    const sansAllege = o.type !== 'fenetre', h = nb(o.hauteur) > 0 ? nb(o.hauteur) : (sansAllege ? R.porte : R.fenetre);
    if (o.type === 'passage') { nbO.passages++; continue; }
    if (o.type === 'fenetre') {
      const portefen = nb(o.allege) === 0;
      if (portefen) nbO.portesFenetres++; else nbO.fenetres++;
      if (ext) { ouvExtM2 += w * h; fenM2 += w * h; }
    } else if (ext) { nbO.portesExt++; ouvExtM2 += w * h; } else nbO.portesInt++;
  }

  const niv0 = niveaux[0];
  const habitable = pieces.filter(p => !EST_ANNEXE.test(p.nom || '')), annexes = pieces.filter(p => EST_ANNEXE.test(p.nom || ''));
  const S = habitable.reduce((t, p) => t + aire(p.points), 0), Sg = annexes.reduce((t, p) => t + aire(p.points), 0);
  const murBrut = niveaux.reduce((t, n) => t + n.Pext * n.hBrute, 0);
  if (niveaux.some(n => n.murExtInt < 4)) doutes.push('Un niveau n’a presque aucun mur extérieur : plan incomplet ou pièces non jointives.');
  return {
    S: r2(S), Sg: r2(Sg), nbNiveaux: niveaux.length, niveaux,
    emprise: niv0.sol,                                            // le sol du niveau le plus bas (rez-de-chaussée ou sous-sol)
    P: niv0.Pext,                                                 // le périmètre qui porte fondations, soubassement et dalle
    Ptotal: r2(niveaux.reduce((t, n) => t + n.Pext, 0)),
    mursExtBrut: r2(murBrut), ouvertures: nbO,
    ouvExtM2: r2(ouvExtM2), fenetresM2: r2(fenM2), mursExtNet: r2(Math.max(0, murBrut - ouvExtM2)),
    cloisonsMl: r2(niveaux.reduce((t, n) => t + n.cloisonsMl, 0)),
    cloisonsM2: r2(niveaux.reduce((t, n) => t + n.cloisonsMl * n.H, 0)),
    piecesEau: pieces.filter(p => EST_EAU.test(p.nom || '')).length, cuisines: pieces.filter(p => EST_CUISINE.test(p.nom || '')).length,
    nbPieces: pieces.length, doutes,
  };
}

/* les grandeurs sous la forme de pilotes pour chiffrage.js : mêmes noms (S, Sg, P) + les nouveaux, tous mesurés */
export const PILOTES_MESURES = [
  ['Pe', 'Périmètre extérieur du rez-de-chaussée (m)'],
  ['Me', 'Murs extérieurs bruts (m²)'],
  ['Cl', 'Cloisons (m linéaires)'],
  ['Nf', 'Fenêtres et portes-fenêtres (nombre)'],
  ['Np', 'Portes intérieures (nombre)'],
  ['Nw', 'Pièces d’eau (nombre)'],
];
export function pilotesMesures(g) {
  if (!g) return null;
  return { S: g.S, Sg: g.Sg, P: g.P, Pe: g.P, Me: g.mursExtBrut, Cl: g.cloisonsMl, Nf: g.ouvertures.fenetres + g.ouvertures.portesFenetres, Np: g.ouvertures.portesInt, Nw: g.piecesEau, source: 'plan mesuré' };
}
