/* Relevé de visite — l'import d'une analyse « cp-releve » (fichier .json
   produit par l'outil d'analyse de notes manuscrites et de photos de RDV).

   Ce que le fichier remplit, sans jamais rien écraser :
   - le client (civilité, nom, prénom, adresse des travaux) : seulement les
     cases encore vides ;
   - les pièces : ajoutées si elles n'existent pas, sinon leur note est
     complétée ; chaque note dit quels postes de travaux les concernent ;
   - les notes de visite : un bloc « Analyse importée » (questions à poser,
     points de vigilance, lectures incertaines, postes, contexte). Réimporter
     le même fichier remplace ce bloc, sans doublon et sans toucher au reste.

   Les dimensions ne servent pas à dessiner un plan : elles sont notées dans
   la pièce, à vérifier (le fichier mélange cotes imprimées et annotées).

   Fonctions pures, sans navigateur. Tests : tests/t_releve_import_analyse.js. */

import * as M from './modele.js';

export const FORMAT = 'cp-releve';
const DEBUT = '=== ANALYSE IMPORTÉE (cp-releve) ===';
const FIN = '=== FIN DE L’ANALYSE IMPORTÉE ===';
const TAILLE_MAX = 2 * 1024 * 1024;

const sansAccent = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const txt = x => (typeof x === 'string' ? x.trim() : '');
const liste = x => (Array.isArray(x) ? x.map(txt).filter(Boolean) : []);
const POSTES = { electricite: 'électricité', menuiseries: 'menuiseries', couverture: 'couverture', sanitaires: 'sanitaires', carrelage: 'carrelage', chauffage: 'chauffage', peinture: 'peinture', plomberie: 'plomberie', isolation: 'isolation', maconnerie: 'maçonnerie', plaquisterie: 'plaquisterie' };
const posteLibelle = s => POSTES[sansAccent(s)] || txt(s);
const metres = n => String(n).replace('.', ',');

/* le texte du fichier → l'analyse, ou la raison du refus */
export function lire(texte) {
  if (typeof texte !== 'string' || !texte.trim()) return { ok: false, erreur: 'Le fichier est vide.' };
  if (texte.length > TAILLE_MAX) return { ok: false, erreur: 'Ce fichier est trop gros pour une analyse.' };
  let a;
  try { a = JSON.parse(texte.replace(/^﻿/, '')); } catch (e) { return { ok: false, erreur: 'Ce fichier n’est pas un fichier d’analyse (lecture impossible).' }; }
  if (!a || typeof a !== 'object' || Array.isArray(a) || a.format !== FORMAT) return { ok: false, erreur: 'Ce n’est pas une analyse « ' + FORMAT + ' ».' };
  return { ok: true, analyse: a };
}

/* le nom d'une pièce du fichier (CH_1, DGT, SDB + WC…) → le nom du relevé ; null = pas une pièce (bâtiment, toiture) */
export function nomPiece(brut) {
  const n = sansAccent(brut);
  if (!n || /\bbatiment\b|\btoiture\b|\bfacade\b/.test(n)) return null;
  let m = n.match(/^ch (\d+)$/) || n.match(/^chambre (\d+)$/);
  if (m) return 'Chambre ' + m[1];
  if (/^(ch|chambre)$/.test(n)) return 'Chambre';
  if (/^(dgt|degagement)$/.test(n)) return 'Dégagement';
  if (/\b(sdb|salle d eau|salle de bain|salle de bains|douche|bains)\b/.test(n)) return /\bwc\b/.test(n) ? 'Salle d’eau + WC' : 'Salle d’eau';
  if (/^wc$/.test(n)) return 'WC';
  return String(brut).trim().replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
}

/* « Client : Mme Hélène Dubois, 8 place du Parc, 72610 Arçonnay. » dans les notes du fichier */
function clientDepuisNotes(notes) {
  const m = String(notes || '').match(/Client\s*:\s*(M\.|Mme|Mr)\s+([^,\n]+?),\s*([^,\n]+?),\s*(\d{5})\s+([^\n.]+)/i);
  if (!m) return {};
  const mots = m[2].trim().split(/\s+/);
  if (mots.length < 2) return {};
  const nom = mots[mots.length - 1], prenom = mots.slice(0, -1).join(' ');
  const civ = /^m(r|\.)$/i.test(m[1]) ? 'M.' : 'Mme';
  return { 'client.civilite': civ, 'client.prenom': prenom, 'client.nom': nom.toUpperCase(), 'client.adresse': m[3].trim(), 'client.codePostal': m[4], 'client.ville': m[5].trim() };
}

/* les pièces du fichier, avec ce qui les concerne : [{ nom, postes: [{ poste, l, w }] }] */
function piecesDe(a) {
  const par = new Map();
  for (const p of Array.isArray(a.postes) ? a.postes : []) {
    for (const pc of Array.isArray(p && p.pieces) ? p.pieces : []) {
      const nom = nomPiece(pc && pc.nom);
      if (!nom) continue;
      if (!par.has(nom)) par.set(nom, []);
      const l = Number(pc.l), w = Number(pc.w);
      par.get(nom).push({ poste: posteLibelle(p.poste), l: l > 0 ? l : null, w: w > 0 ? w : null });
    }
  }
  return [...par].map(([nom, postes]) => ({ nom, postes }));
}

const noteDePiece = postes => {
  const dims = [...new Set(postes.filter(x => x.l && x.w).map(x => metres(x.l) + ' × ' + metres(x.w) + ' m'))];
  const noms = [...new Set(postes.map(x => x.poste).filter(Boolean))];
  return 'Analyse importée : ' + (noms.length ? noms.join(', ') : 'pièce citée')
    + (dims.length ? ' · dimensions notées (à vérifier au relevé) : ' + dims.join(' ou ') : '') + '.';
};

const bloc = (titre, lignes) => (lignes.length ? [titre.toUpperCase()].concat(lignes.map(l => '- ' + l.replace(/\n+/g, ' '))).join('\n') : '');

/* le bloc de notes de visite */
export function texteNotes(a) {
  const postes = (Array.isArray(a.postes) ? a.postes : []).map(p => {
    if (!p || !txt(p.poste)) return '';
    const q = p.quantite != null && p.quantite !== '' ? ' (quantité : ' + p.quantite + ')' : '';
    return posteLibelle(p.poste) + q + (txt(p.note) ? ' : ' + txt(p.note) : '');
  }).filter(Boolean);
  const contexte = txt(a.notes).split('\n')
    .map(l => l.replace(/^\s*(?:[-•]\s*)?/, '').trim())
    .filter(l => l && !/^(Contexte|Points de vigilance|Lectures incertaines|Questions à poser)\s*:?$/i.test(l));
  const parties = [
    txt(a.titre) ? 'Dossier : ' + txt(a.titre) : '',
    bloc('Questions à poser au client', liste(a.questions)),
    bloc('Points de vigilance', liste(a.vigilance || a.points_de_vigilance || a.pointsDeVigilance)),
    bloc('Lectures incertaines', liste(a.incertitudes || a.lectures_incertaines || a.lecturesIncertaines)),
    bloc('Postes de travaux relevés', postes),
    bloc('Contexte lu sur les documents et photos', contexte),
  ].filter(Boolean);
  return DEBUT + '\n' + parties.join('\n\n') + '\n' + FIN;
}

/* le fichier de départ peut aussi ranger vigilance / incertitudes / questions sous la forme
   d'un seul texte « Points de vigilance : - … » (comme le fichier « notes ») : on les en sort. */
function sectionsDepuisNotes(notes) {
  const sec = {}; let cle = null;
  for (const brut of String(notes || '').split('\n')) {
    const l = brut.trim();
    const t = l.match(/^(Contexte|Points de vigilance|Lectures incertaines|Questions à poser)\s*:\s*$/i);
    if (t) { cle = t[1].toLowerCase(); sec[cle] = []; continue; }
    if (cle && l) sec[cle].push(l.replace(/^[-•]\s*/, ''));
  }
  return sec;
}

/* ce que l'import ferait de cette visite (affichage avant, et appliquer) */
export function propositions(a, v) {
  const brut = Object.assign({}, a);
  const sec = sectionsDepuisNotes(a.notes);
  if (!liste(brut.questions).length && sec['questions à poser']) brut.questions = sec['questions à poser'];
  if (!liste(brut.vigilance).length && sec['points de vigilance']) brut.vigilance = sec['points de vigilance'];
  if (!liste(brut.incertitudes).length && sec['lectures incertaines']) brut.incertitudes = sec['lectures incertaines'];
  if (sec['contexte']) brut.notes = sec['contexte'].join('\n');
  else if (Object.keys(sec).length) brut.notes = '';

  const client = [];
  for (const [cle, val] of Object.entries(clientDepuisNotes(a.notes))) {
    if (!M.valeur(v, cle) && val) client.push({ cle, valeur: val });
  }
  const existantes = M.actifs(v.pieces);
  const pieces = piecesDe(a).map(({ nom, postes }) => {
    const deja = existantes.find(p => sansAccent(p.nom) === sansAccent(nom));
    return { nom, pieceId: deja ? deja.id : null, note: noteDePiece(postes) };
  });
  return { client, pieces, notes: texteNotes(brut), nbQuestions: liste(brut.questions).length, nbVigilance: liste(brut.vigilance).length };
}

/* la visite après import : une nouvelle visite, l'ancienne n'est pas modifiée */
export function appliquer(v, a, quand = new Date().toISOString()) {
  const P = propositions(a, v);
  let w = v;
  for (const c of P.client) w = M.modifier(w, c.cle, c.valeur, quand);
  for (const p of P.pieces) {
    if (p.pieceId) {
      const ancienne = w.pieces[p.pieceId].note || '';
      // pas de doublon si la même analyse est importée deux fois
      if (!ancienne.includes('Analyse importée :')) w = M.majElement(w, 'pieces', p.pieceId, { note: ancienne ? ancienne + '\n' + p.note : p.note }, quand);
      else w = M.majElement(w, 'pieces', p.pieceId, { note: ancienne.split('\n').filter(l => !l.startsWith('Analyse importée :')).concat(p.note).join('\n') }, quand);
    } else {
      const id = M.nouvelId();
      w = M.ajouterPiece(w, p.nom, quand, id);
      w = M.majElement(w, 'pieces', id, { note: p.note }, quand);
    }
  }
  const actuel = M.valeur(w, 'notes') || '';
  const i = actuel.indexOf(DEBUT), j = actuel.indexOf(FIN);
  const nouveau = i >= 0 && j > i ? actuel.slice(0, i) + P.notes + actuel.slice(j + FIN.length) : (actuel ? actuel.replace(/\s+$/, '') + '\n\n' : '') + P.notes;
  w = M.modifier(w, 'notes', nouveau, quand);
  return w;
}

/* la phrase dite au métreur après l'import */
export function resume(P) {
  const nouvelles = P.pieces.filter(p => !p.pieceId).length, completees = P.pieces.length - nouvelles;
  return ['Analyse importée.',
    P.client.length ? 'Fiche client complétée (' + P.client.length + ' champ' + (P.client.length > 1 ? 's' : '') + ' vide' + (P.client.length > 1 ? 's' : '') + ').' : '',
    nouvelles ? nouvelles + ' pièce' + (nouvelles > 1 ? 's' : '') + ' ajoutée' + (nouvelles > 1 ? 's' : '') + '.' : '',
    completees ? completees + ' pièce' + (completees > 1 ? 's' : '') + ' complétée' + (completees > 1 ? 's' : '') + '.' : '',
    'Questions, points de vigilance et lectures incertaines : dans les notes de visite (étape Fin de visite).'].filter(Boolean).join(' ');
}
