/* Relevé de visite — les métrés d'un plan : sol, murs, plafond, plinthes, volume, pièce par pièce.

   Sans navigateur ni réseau : ce module se teste seul (tests/t_releve_metres.js).

   Un plan scanné (OpenPlan 3D) ou un plan « créé » dans le moteur porte déjà ses métrés (`plan.resume.detail`, calculés par
   le moteur). Un plan lu sur photo, lui, n'est qu'un dessin de pièces : ce module en tire les mêmes quantités, avec les
   MÊMES règles que le moteur (releve/moteur/moteur.js, « totaux par pièce ») :
   - sol = surface du contour ; plafond = sol ; volume = sol × hauteur sous plafond ;
   - murs = tour de la pièce × hauteur, moins chaque porte, fenêtre ou passage (largeur × la hauteur qui tient sous le
     plafond : min(hauteur de l'ouverture, hauteur de la pièce − allège)) ;
   - plinthes = tour de la pièce, moins les ouvertures qui descendent jusqu'au sol (portes, passages, portes-fenêtres).
   Un mur commun compte dans chacune de ses deux pièces. Hauteurs par défaut d'une ouverture : porte et passage 2,04 m,
   fenêtre 1,20 m avec une allège de 0,90 m. Estimation d'avant-projet, à confirmer au mètre. */

const nb = v => typeof v === 'number' && isFinite(v) ? v : (typeof v === 'string' && isFinite(parseFloat(v.replace(',', '.'))) ? parseFloat(v.replace(',', '.')) : null);
const r2 = x => Math.round(x * 100) / 100;
const aire = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };

/* les métrés de chaque pièce d'un relevé au format du moteur (`donnees` de DR.releveDepuisDessin) */
export function metresDepuisReleve(donnees) {
  const pieces = (donnees && donnees.pieces) || [], ouv = (donnees && donnees.ouvertures) || [];
  return pieces.map(p => {
    const pts = p.points || [], n = pts.length, H = nb(p.hauteur) > 0 ? nb(p.hauteur) : nb(donnees.hauteurSousPlafond) || 2.5;
    if (n < 3) return null;
    let tour = 0, murs = 0, plinthes = 0, portes = 0, fenetres = 0;
    const longueur = i => Math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]);
    for (let i = 0; i < n; i++) { tour += longueur(i); }
    murs = tour * H; plinthes = tour;
    ouv.filter(o => o.piece === p.id).forEach(o => {
      const sansAllege = o.type !== 'fenetre', w = nb(o.largeur) || 0;
      const h = nb(o.hauteur) > 0 ? nb(o.hauteur) : (sansAllege ? 2.04 : 1.2), al = nb(o.allege), allege = al !== null && al >= 0 ? al : (sansAllege ? 0 : 0.9);
      murs -= w * Math.max(0, Math.min(h, H - allege));
      if (allege < 0.05) plinthes -= w;
      if (o.type === 'porte') portes++; else if (o.type !== 'passage') fenetres++;
    });
    const sol = aire(pts);
    return { id: p.id, nom: p.nom, etage: p.etage || 0, sol: r2(sol), perimetre: r2(tour), hauteur: r2(H), murs: r2(Math.max(0, murs)), plafond: r2(sol), plinthes: r2(Math.max(0, plinthes)), volume: r2(sol * H), portes, fenetres };
  }).filter(Boolean);
}

/* les métrés d'un plan déjà analysé (`plan.resume.detail` du moteur) : le plafond et le volume s'en déduisent */
export function metresDepuisDetail(detail) {
  return (Array.isArray(detail) ? detail : []).map(d => ({ id: d.id, nom: d.nom, etage: d.etage || 0, sol: r2(+d.sol || 0), perimetre: r2(+d.perimetre || 0), hauteur: r2(+d.hauteur || 0),
    murs: r2(+d.murs || 0), plafond: r2(+d.sol || 0), plinthes: r2(+d.plinthes || 0), volume: r2((+d.sol || 0) * (+d.hauteur || 0)), portes: d.portes || 0, fenetres: d.fenetres || 0 }));
}

/* les totaux de toutes les pièces */
export function totauxMetres(liste) {
  const t = { sol: 0, murs: 0, plafond: 0, plinthes: 0, volume: 0 };
  (liste || []).forEach(m => { Object.keys(t).forEach(k => { t[k] += m[k] || 0; }); });
  Object.keys(t).forEach(k => { t[k] = r2(t[k]); });
  return t;
}
