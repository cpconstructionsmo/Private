/* Chiffrage précis depuis le relevé — sans navigateur ni réseau : ce module se
   teste seul (tests/t_releve_chiffrage_precis.js).

   Le budget de premier rendez-vous (budget.js) donne une fourchette par type
   de travaux, à partir de prix au m² moyens. Ici, on va plus loin : un
   détail estimatif par lots, avec les articles et les prix de CP
   Constructions, dont les quantités viennent des surfaces du plan scanné.

   Le dépôt est public : AUCUN prix ni article de CP ne vit dans ce fichier.
   Le catalogue (articles, prix, gabarits) est une ligne de la table
   `releve_reglages` (id « chiffrage »), lue par l'application comme les prix
   au m² ; sans cette ligne, le bloc ne s'affiche pas.

   Principe des quantités : un gabarit est un dossier de référence (ses
   lignes et ses surfaces). Chaque article de ce dossier est remis à
   l'échelle du nouveau relevé par la grandeur qui le pilote — surface
   habitable `S`, garage et annexes `Sg`, périmètre extérieur `P`, ou aucune
   (`CONST` : forfaits, équipements). C'est une estimation d'avant-projet,
   toujours corrigeable ligne à ligne ; jamais un métré. */

import { grandeursDepuisReleve, pilotesMesures } from './metrage.js';

/* les grandeurs du relevé qui pilotent les quantités */
export const PILOTES = [
  ['S', 'Surface habitable (m²)'],
  ['Sg', 'Garage et annexes (m²)'],
  ['P', 'Périmètre extérieur (m)'],
];

/* une pièce de garage n'est pas de la surface habitable : ses plafonds, son
   enduit et sa dalle ne se chiffrent pas comme le reste de la maison */
const EST_ANNEXE = /garage|carport|abri\b|remise|atelier|bûcher|bucher/i;

/* le périmètre n'est pas lu sur le plan (la somme des périmètres de pièces
   compterait deux fois les murs communs) : estimé d'après la surface, à
   corriger. Le rapport vient des maisons plain-pied déjà chiffrées par CP. */
export const RAPPORT_PERIMETRE = 0.667;
export const perimetreEstime = S => Math.round((+S || 0) * RAPPORT_PERIMETRE * 10) / 10;

/* grandeurs MESURÉES sur le plan (metrage.js), en plus de S, Sg et P : un article du catalogue peut les prendre pour pilote
   (`d: 'Me'`…) une fois que les dossiers de référence portent la même grandeur, mesurée de la même façon. Tant que le
   plan ou le dossier de référence ne la porte pas, l'article suit son pilote de repli : rien ne change pour le catalogue actuel. */
export const PILOTES_MESURES = {
  Pe: ['P', 'Périmètre extérieur mesuré (m)'],
  Me: ['P', 'Murs extérieurs bruts mesurés (m²)'],
  Cl: ['S', 'Cloisons (ml)'],
  Nf: ['S', 'Fenêtres et portes-fenêtres (nombre)'],
  Np: ['S', 'Portes intérieures (nombre)'],
  Nw: ['CONST', 'Pièces d’eau (nombre)'],
};

const arr1 = x => Math.round(x * 10) / 10, arr2 = x => Math.round(x * 100) / 100;

/* les pilotes lus dans les pièces du plan (budget.js, piecesDuPlan) ; null
   sans plan : on ne fabrique jamais de surface */
export function pilotesDepuisPlan(pieces, releve) {
  const L = (pieces || []).filter(p => p && p.sol > 0);
  if (!L.length) return null;
  let S = 0, Sg = 0;
  for (const p of L) { if (EST_ANNEXE.test(p.nom || '')) Sg += p.sol; else S += p.sol; }
  const res = { S: arr2(S), Sg: arr2(Sg), P: perimetreEstime(S), source: 'plan' };
  /* le relevé complet (pièces en polygones, ouvertures) donne en plus les grandeurs mesurées ; sans lui ou s'il est illisible, rien de plus */
  let m = null;
  try { m = releve && Array.isArray(releve.pieces) ? pilotesMesures(grandeursDepuisReleve(releve)) : null; } catch (e) { m = null; }
  if (m) for (const k of Object.keys(PILOTES_MESURES)) if (isFinite(m[k]) && m[k] > 0) res[k] = arr2(m[k]);
  return res;
}

/* les questions d'affinage (vide sanitaire, chauffage, couverture…) : une
   ligne du catalogue, jamais dans le dépôt. Chaque question a des choix ; le
   premier est la référence (« comme le dossier ») et ne change rien. Un autre
   choix retire les articles listés dans `retire` puis ajoute ses propres
   lignes [code, pilote, rapport] : quantité = rapport × le pilote du relevé
   (CONST : la quantité elle-même). */
export const questionsDe = d => (d && Array.isArray(d.questions) ? d.questions : [])
  .filter(q => q && q.id && Array.isArray(q.choix) && q.choix.length > 1 && q.choix[0] && q.choix.every(c => c && c.id));
/* un choix peut demander une valeur (distance en ml, quantité, surface, supplément en € TTC) : `saisie: { nom, unite, defaut, type: 'qte' | 'ttc' }`.
   Elle se garde dans les réponses sous « <question>:n » ; les lignes du choix s'y réfèrent par le pilote « N ». */
export const valeurSaisie = (q, ch, options) => {
  if (!ch || !ch.saisie) return null;
  const v = (options || {})[q.id + ':n'];
  return v != null && isFinite(+v) ? +v : (+ch.saisie.defaut || 0);
};
export const choixDe = (q, options) => q.choix.find(c => c.id === (options || {})[q.id]) || q.choix[0];
export const nbReponses = (d, options) => questionsDe(d).filter(q => choixDe(q, options) !== q.choix[0]).length;

const pilotesDe = p => {
  const S = +p.S || 0, Sg = +p.Sg || 0, r = { S, Sg, P: +p.P || perimetreEstime(S), T: S + Sg, CONST: 1 };
  for (const k of Object.keys(PILOTES_MESURES)) if (+p[k] > 0) r[k] = +p[k];
  return r;
};

/* le gabarit le plus proche en surface totale ; un gabarit avec garage ne
   sert pas un projet sans garage, et inversement (les lignes de garage ne
   suivraient pas) */
export function gabaritProche(donnees, pilotes) {
  const G = (donnees && donnees.gabarits) || [];
  if (!G.length) return null;
  const cible = (+pilotes.S || 0) + (+pilotes.Sg || 0), garage = (+pilotes.Sg || 0) > 0;
  let meilleur = null, mieux = Infinity;
  for (const g of G) {
    const d = Math.abs((g.S + (g.Sg || 0)) - cible) + ((g.Sg || 0) > 0 !== garage ? 15 : 0);
    if (d < mieux) { mieux = d; meilleur = g; }
  }
  return meilleur;
}

/* l'écart de taille entre le projet et son gabarit : au-delà de 25 %, la
   mise à l'échelle devient hasardeuse et l'écran le dit */
export function ecartGabarit(g, pilotes) {
  const a = g.S + (g.Sg || 0), b = (+pilotes.S || 0) + (+pilotes.Sg || 0);
  return a > 0 ? Math.abs(b - a) / a : 1;
}

/* « gabarit » spécial : la MOYENNE des dossiers les plus proches. Un seul
   dossier de référence suit ses particularités (sa pente, son garage, son
   chauffage) ; la moyenne de trois les lisse. Mesuré sur les dossiers de CP,
   chacun recalculé à partir des autres (prix constants) : écart moyen ~14 %
   avec le plus proche seul, ~9 % avec la moyenne de trois. */
export const MOYENNE = '*';
/* l'écart habituel d'un chiffrage fait sur la moyenne des dossiers proches :
   mesuré sur les dossiers de CP (chacun recalculé à partir des autres, prix
   constants) il est de ~4 à 5 % en moyenne et jusqu'à ~10 % sur une maison
   qui ne ressemble à aucun dossier ; 8 % est la marge annoncée sur l'écran */
export const ECART_HABITUEL = 0.08;
export const NB_MOYENNE = 3;
export function gabaritsProches(donnees, pilotes, k = NB_MOYENNE) {
  const G = (donnees && donnees.gabarits) || [];
  const cible = (+pilotes.S || 0) + (+pilotes.Sg || 0), garage = (+pilotes.Sg || 0) > 0;
  return G.map(g => ({ g, d: Math.abs((g.S + (g.Sg || 0)) - cible) + ((g.Sg || 0) > 0 !== garage ? 15 : 0) }))
    .sort((a, b) => a.d - b.d).slice(0, Math.max(1, k)).map(x => x.g);
}
/* quantité d'un article du dossier `g` pour les pilotes `cible` */
function qteGabarit(donnees, g, code, qte, cible, ref) {
  const a = donnees.articles[code];
  if (!a) return null;                                  // article retiré du catalogue depuis
  let d = a.d || 'CONST';
  /* pilote mesuré : seulement si le plan ET le dossier de référence le portent, sinon le pilote de repli (comportement d'avant) */
  const mesure = PILOTES_MESURES[d];
  const pilote = mesure && ref[d] > 0 && cible[d] > 0 ? d : mesure ? mesure[0] : d;
  let q = qte;
  if (pilote !== 'CONST') q = ref[pilote] > 0 ? qte * cible[pilote] / ref[pilote] : 0;   // gabarit sans garage : pas de ligne de garage
  return { a, d: pilote === 'CONST' ? 'CONST' : d, q };
}

/* somme des quantités d'un groupe de dossiers, remises à l'échelle des pilotes ; `lots` limite aux lots listés (variante de lot) */
function accumuler(donnees, groupe, cible, lots) {
  const somme = new Map();
  for (const g of groupe) {
    const ref = pilotesDe(g);
    for (const [code, qte] of g.lignes) {
      const r = qteGabarit(donnees, g, code, qte, cible, ref);
      if (!r || (lots && !lots.has(r.a.lot))) continue;
      const prev = somme.get(code) || { a: r.a, d: r.d, q: 0, unitaire: false };
      prev.q += r.q; prev.n = (prev.n || 0) + (r.q > 0 ? 1 : 0); prev.unitaire = prev.unitaire || qte >= 1; somme.set(code, prev);
    }
  }
  return somme;
}
/* de la somme à des lignes : moyenne du groupe ; des pièces entières pour les articles comptés à l'unité (une porte, un regard) ;
   en moyenne, un article à l'unité présent dans moins de la moitié des dossiers n'est pas posé */
function lignesDeSomme(somme, nbGroupe, nouvelId) {
  const moy = nbGroupe > 1, sortie = [];
  for (const [code, x] of somme) {
    let q = x.q / nbGroupe;
    if (x.a.u === 'U' && (x.d !== 'CONST' || moy) && x.unitaire) q = moy ? (x.n * 2 >= nbGroupe ? Math.max(1, Math.round(q)) : Math.round(q)) : Math.max(1, Math.round(q));
    else q = arr2(q);
    if (q > 0) sortie.push({ id: nouvelId(), code, qte: q, qte0: q });
  }
  return sortie;
}

/* les lignes d'un gabarit, remises à l'échelle des pilotes. `nouvelId` est
   fourni par l'appelant (identifiants stables, modele.js). `gabaritId` vaut
   MOYENNE : la moyenne des dossiers proches (un article absent d'un dossier
   y compte pour zéro : c'est son espérance de coût) */
export function genererLignes(donnees, gabaritId, pilotes, nouvelId, options) {
  const tous = (donnees && donnees.gabarits) || [];
  const moy = gabaritId === MOYENNE;
  const groupe = moy ? gabaritsProches(donnees, pilotes) : tous.filter(x => x.id === gabaritId);
  if (!groupe.length) return [];
  const cible = pilotesDe(pilotes);
  const sortie = lignesDeSomme(accumuler(donnees, groupe, cible, null), moy ? groupe.length : 1, nouvelId);
  // les réponses aux questions, dans l'ordre du catalogue
  for (const qu of questionsDe(donnees)) {
    const ch = choixDe(qu, options);
    if (ch === qu.choix[0]) continue;
    const retire = new Set([...(qu.retire || []), ...(ch.retire || [])]);
    for (let i = sortie.length - 1; i >= 0; i--) if (retire.has(sortie[i].code)) sortie.splice(i, 1);
    // variante de lot : le choix reprend les lots listés d'UN ou de PLUSIEURS autres dossiers de
    // référence (ex. menuiseries blanches : celles de Pasquier et Pelouin), remis à l'échelle comme
    // le reste ; plusieurs dossiers = leur moyenne. Mesuré sur les dossiers de CP : choisir ainsi
    // la bonne variante lot par lot ramène l'écart moyen de ~7 % à ~5 %.
    const sources = [].concat(ch.depuis || []);
    if (sources.length && Array.isArray(ch.lots) && ch.lots.length) {
      const src = ((donnees && donnees.gabarits) || []).filter(x => sources.includes(x.id));
      if (src.length) {
        const lotsRem = new Set(ch.lots);
        for (let i = sortie.length - 1; i >= 0; i--) { const a = donnees.articles[sortie[i].code]; if (a && lotsRem.has(a.lot)) sortie.splice(i, 1); }
        for (const l of lignesDeSomme(accumuler(donnees, src, cible, lotsRem), src.length, nouvelId)) if (!sortie.some(x => x.code === l.code) && !retire.has(l.code)) sortie.push(l);
      }
    }
    // un écart sur une ligne qui existe déjà (ex. +2 rangs de vide sanitaire = +0,2 m × 2 × le périmètre d'agglos) : [code, pilote, rapport]
    const N = valeurSaisie(qu, ch, options) || 0;
    const qte = (drv, r) => { if (PILOTES_MESURES[drv] && !cible[drv]) drv = PILOTES_MESURES[drv][0]; return drv === 'CONST' ? +r : drv === 'N' ? r * N : cible[drv] ? r * cible[drv] : +r; };
    for (const [code, drv, rapport] of ch.delta || []) {
      const l = sortie.find(x => x.code === code), a = donnees.articles[code];
      if (!l || !a) continue;
      const dq = qte(drv, rapport);
      l.qte = Math.max(0, arr2(l.qte + dq)); l.qte0 = l.qte;
    }
    for (const [code, drv, rapport] of ch.lignes || []) {
      const a = donnees.articles[code];
      if (!a || sortie.some(l => l.code === code)) continue;
      let q = qte(drv, rapport);
      q = a.u === 'U' ? (drv === 'N' ? Math.round(q) : Math.max(1, Math.round(q))) : arr2(q);
      if (q > 0) sortie.push({ id: nouvelId(), code, qte: q, qte0: q });
    }
    // ajouter à ce qui existe déjà (prises, spots) : la quantité s'ajoute à la ligne, ou la crée
    for (const [code, drv, rapport] of ch.ajoute || []) {
      const a = donnees.articles[code]; if (!a) continue;
      let q = qte(drv, rapport); q = a.u === 'U' ? Math.round(q) : arr2(q);
      const l = sortie.find(x => x.code === code);
      if (l) { l.qte = arr2(l.qte + q); l.qte0 = l.qte; } else if (q > 0) sortie.push({ id: nouvelId(), code, qte: q, qte0: q });
    }
  }
  // pente de toiture : la surface à charpenter et à couvrir varie en 1 / cos(pente) ; référence = la pente des fermettes des dossiers (35°)
  for (const qu of questionsDe(donnees)) {
    const ch = choixDe(qu, options);
    if (!(ch.pente > 0)) continue;
    const f = Math.cos((donnees.penteRef || 35) * Math.PI / 180) / Math.cos(ch.pente * Math.PI / 180);
    for (const l of sortie) { const a = donnees.articles[l.code]; if (a && (a.lot === '054' || a.lot === '057') && a.u !== 'U') { l.qte = arr2(l.qte * f); l.qte0 = l.qte; } }
  }
  return sortie.filter(l => l.qte > 0);
}

/* le prix d'une ligne : celui qu'on a tapé, sinon le prix du catalogue, avec
   la majoration de marge arrière des lots concernés si elle est active */
export const retroDuLot = (donnees, lot) => !!(donnees.retro && (donnees.retro.lots || []).includes(lot));
export function prixLigne(donnees, ligne, retroActive) {
  const a = donnees.articles[ligne.code];
  if (!a) return { pu: ligne.pu != null ? +ligne.pu : 0, retro: 0, lot: null, inconnu: true };
  if (ligne.pu != null) return { pu: +ligne.pu, retro: 0, lot: a.lot, saisi: true };
  // article sans prix au catalogue : jamais de prix inventé, compté à 0 et signalé
  if (a.pu == null) return { pu: 0, retro: 0, lot: a.lot, aChiffrer: true };
  const taux = retroActive && retroDuLot(donnees, a.lot) ? (donnees.retro.pct || 0) : 0;
  const pu = Math.round(a.pu * (1 + taux) * 100) / 100;
  return { pu, retro: Math.round((pu - a.pu) * 100) / 100, lot: a.lot };
}

/* le détail par lots et le bilan interne. La marge ne sort jamais vers le
   client : ce calcul ne sert qu'à l'écran de visite (le dossier client ne lit
   que l'estimation de budget.js). */
export function chiffrer(donnees, lignes, { coef, tva, retro } = {}) {
  const c = +coef || donnees.coef || 1, t = (tva != null ? +tva : donnees.tva != null ? donnees.tva : 20) / 100;
  const parLot = new Map(); let artisan = 0, retroHT = 0, aChiffrer = 0;
  for (const l of lignes || []) {
    const a = donnees.articles[l.code], p = prixLigne(donnees, l, retro !== false);
    const lot = (a && a.lot) || 'divers', total = Math.round((+l.qte || 0) * p.pu * 100) / 100;
    if (!parLot.has(lot)) parLot.set(lot, { lot, nom: (donnees.lots || {})[lot] || lot, total: 0, lignes: [] });
    const L = parLot.get(lot); L.total = Math.round((L.total + total) * 100) / 100;
    L.lignes.push({ ...l, libelle: a ? a.l : 'Article retiré du catalogue (' + l.code + ')', unite: a ? a.u : '', pu: p.pu, total, saisi: !!p.saisi, inconnu: !!p.inconnu, aChiffrer: !!p.aChiffrer });
    artisan += total; if (p.aChiffrer) aChiffrer++; retroHT += (+l.qte || 0) * p.retro;
  }
  artisan = Math.round(artisan * 100) / 100;
  const venteHT = Math.round(artisan * c * 100) / 100, venteTTC = Math.round(venteHT * (1 + t) * 100) / 100;
  const artisanTTC = Math.round(artisan * (1 + t) * 100) / 100;
  const margeAnnoncee = Math.round((venteTTC - artisanTTC) * 100) / 100, retroTTC = Math.round(retroHT * (1 + t) * 100) / 100;
  return {
    lots: [...parLot.values()].sort((a, b) => a.lot.localeCompare(b.lot)),
    aChiffrer, artisanHT: artisan, venteHT, venteTTC, coef: c, tva: t * 100,
    margeAnnoncee, retroTTC, margeTotale: Math.round((margeAnnoncee + retroTTC) * 100) / 100,
    pourcentMarge: venteTTC > 0 ? arr1((margeAnnoncee + retroTTC) / venteTTC * 100) : 0,
  };
}

/* un article ajouté à la main depuis le catalogue (quantité 1 à défaut) */
export const nouvelleLigne = (donnees, code, qte, nouvelId) =>
  donnees.articles[code] ? { id: nouvelId(), code, qte: +qte > 0 ? arr2(+qte) : 1, qte0: null } : null;

/* recalculer les quantités après un changement de surface ou de gabarit,
   sans jamais écraser ce que l'utilisateur a touché : une ligne dont la
   quantité a été retapée (qte ≠ qte0), un prix saisi ou un article ajouté à
   la main (qte0 nul) sont gardés tels quels ; seules les lignes encore
   « telles que générées » suivent les nouvelles surfaces */
export function rebaser(donnees, lignes, gabaritId, pilotes, nouvelId, options) {
  const neuves = genererLignes(donnees, gabaritId, pilotes, nouvelId, options), parCode = new Map(neuves.map(l => [l.code, l]));
  const sortie = [], vus = new Set();
  for (const l of lignes || []) {
    const n = parCode.get(l.code);
    const retouchee = l.qte0 == null || Math.abs((+l.qte) - (+l.qte0)) > 1e-9 || l.pu != null;
    if (retouchee) { sortie.push(l); if (n) vus.add(l.code); continue; }
    if (n && !vus.has(l.code)) { sortie.push({ ...l, qte: n.qte, qte0: n.qte }); vus.add(l.code); }
    // sinon : l'article n'est plus dans ce gabarit et n'a pas été retouché → il s'en va
  }
  for (const n of neuves) if (!vus.has(n.code)) sortie.push(n);
  return sortie;
}

/* le catalogue lu dans la table est-il utilisable ? (ligne absente, vide ou
   d'une autre version : le bloc reste caché, rien ne casse) */
export const catalogueValide = d => !!(d && d.v === 1 && d.articles && typeof d.articles === 'object' && Array.isArray(d.gabarits) && d.gabarits.length);

/* ---------- construction neuve : l'état du chiffrage d'une visite, les suppléments, le rendu commercial ----------
   Une seule fonction donne le chiffrage d'une visite (écran Budget, dossier client, tableur) : le chiffrage « Généré » s'il existe,
   sinon celui du gabarit moyen avec les réponses au questionnaire (budget.reponses), jamais une valeur gardée ailleurs. Les
   suppléments (budget.supplements : libellé et montant TTC saisis, ex. « toiture complexe ») s'ajoutent tels quels, hors écart. */
export const sommeSupplements = sup => Math.round((sup || []).reduce((t, x) => t + (+x.ttc || 0), 0) * 100) / 100;

export function etatNeuf(donnees, budget, pieces, surfaceDite, releve) {
  if (!catalogueValide(donnees)) return null;
  const c = (budget && budget.chiffrage) || null;
  const dePlan = pilotesDepuisPlan(pieces, releve), dite = +surfaceDite > 0 ? +surfaceDite : 0;
  const pilotes = c ? c.pilotes : dePlan || (dite > 0 ? { S: dite, Sg: 0, P: perimetreEstime(dite) } : null);
  if (!pilotes || !(pilotes.S > 0)) return null;
  const options = c ? (c.options || {}) : ((budget && budget.reponses) || {});
  let n = 0; const id = () => 'e' + (++n);
  const lignes = c ? c.lignes : genererLignes(donnees, MOYENNE, pilotes, id, options);
  if (!lignes.length) return null;
  const cfg = c ? { coef: c.coef, tva: c.tva, retro: c.retro } : {};
  const R = chiffrer(donnees, lignes, cfg);
  const saisis = questionsDe(donnees).map(q => ({ q, ch: choixDe(q, options) })).filter(x => x.ch.saisie && x.ch.saisie.type === 'ttc')
    .map(x => ({ id: 'q-' + x.q.id, libelle: x.ch.nom, ttc: valeurSaisie(x.q, x.ch, options) })).filter(x => x.ttc);
  const supplements = [...saisis, ...((budget && budget.supplements) || []).filter(x => x && String(x.libelle || '').trim() && +x.ttc)];
  const base = Math.round(R.venteTTC / 100) * 100, supTTC = sommeSupplements(supplements);
  return { pilotes, options, reponses: reponsesLisibles(donnees, options), lignes, cfg, R, supplements, base, supTTC, ttc: base + Math.round(supTTC), retouche: !!c,
    min: Math.round(R.venteTTC * (1 - ECART_HABITUEL) / 100) * 100 + Math.round(supTTC), max: Math.round(R.venteTTC * (1 + ECART_HABITUEL) / 100) * 100 + Math.round(supTTC) };
}

/* les réponses données au questionnaire (hors « comme la moyenne »), en clair */
export function reponsesLisibles(donnees, options) {
  return questionsDe(donnees).map(q => ({ q, ch: choixDe(q, options) })).filter(x => x.ch !== x.q.choix[0])
    .map(x => { const n = valeurSaisie(x.q, x.ch, options), s = x.ch.saisie;
      return { question: x.q.nom, reponse: x.ch.nom + (s && s.type !== 'ttc' ? ' : ' + String(n).replace('.', ',') + ' ' + (s.unite || '') : '') }; });
}

/* le rendu commercial : un montant par lot (TTC, marge comprise, arrondi à 10 €), jamais le prix des artisans ni la marge */
export function rendu(donnees, etat) {
  const k = (etat.R.coef || 1) * (1 + (etat.R.tva || 0) / 100);
  return {
    total: etat.ttc, min: etat.min, max: etat.max, ecart: ECART_HABITUEL,
    lots: etat.R.lots.filter(l => l.total > 0).map(l => ({ lot: l.lot, nom: l.nom, ttc: Math.round(l.total * k / 10) * 10 })),
    reponses: reponsesLisibles(donnees, etat.options),
    supplements: etat.supplements.map(x => ({ libelle: String(x.libelle).trim(), ttc: Math.round(+x.ttc) })),
    aChiffrer: etat.R.aChiffrer,
  };
}

/* suppléments proposés d'un toucher : le libellé seul, le montant se saisit (aucun prix n'est inventé) */
export const SUPPLEMENTS_SUGGERES = ['Toiture complexe', 'Terrain en pente', 'Pompe de relevage', 'Toit terrasse', 'Conduit de cheminée', 'Escalier béton', 'Porte de garage basculante', 'Menuiseries plaxées', 'Terrasse', 'Aménagement du chemin d’accès'];
