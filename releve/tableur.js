/* Le tableur de chiffrage d'une construction neuve, façon DQE de CP : un bloc par lot (article, libellé, quantité, unité, prix
   unitaire, prix total), le total HT du lot, puis le total général, le coefficient de vente, la TVA, les suppléments et le TTC.
   INTERNE : les prix des artisans y figurent (jamais dans le dossier du client). Quantités et prix en vrais nombres, totaux en formules. */
import { classeur, STYLES as S } from './xlsx.js';

export function tableurChiffrage(etat, { client = '', adresse = '', date = new Date() } = {}) {
  const R = etat.R, lignes = [];
  const jour = date.toLocaleDateString('fr-FR');
  lignes.push(['', { v: 'D.Q.E - DESCRIPTIF', s: S.titre }]);
  lignes.push([]);
  lignes.push(['', { v: 'Client', s: S.total }, { v: client }, '', { v: 'Date', s: S.total }, { v: jour }]);
  lignes.push(['', { v: 'Chantier', s: S.total }, { v: adresse }]);
  lignes.push(['', { v: 'Surfaces', s: S.total }, { v: 'Habitable ' + etat.pilotes.S + ' m² · garage et annexes ' + (etat.pilotes.Sg || 0) + ' m² · périmètre ' + etat.pilotes.P + ' m' }]);
  lignes.push([]);
  const totaux = []; // numéros de ligne (Excel) des « Total du lot H.T. »
  for (const lot of R.lots) {
    lignes.push(['', { v: lot.lot + '   ' + String(lot.nom).toUpperCase(), s: S.lot }, { s: S.lot }, { s: S.lot }, { s: S.lot }, { s: S.lot }, { s: S.lot }, { s: S.lot }]);
    lignes.push(['', { v: 'ARTICLE', s: S.entete }, { v: 'LIBELLE', s: S.entete }, { s: S.entete }, { v: 'QT', s: S.entete }, { v: 'U', s: S.entete }, { v: 'PU', s: S.entete }, { v: 'PT', s: S.entete }]);
    const debut = lignes.length + 1;
    lot.lignes.forEach((l, i) => {
      const r = lignes.length + 1;
      lignes.push(['', lot.lot + '-' + String(i + 1).padStart(2, '0'), l.libelle + (l.aChiffrer ? ' (À CHIFFRER)' : ''), '', { v: +l.qte || 0, s: S.nombre }, l.unite, { v: l.pu, s: S.nombre }, { v: l.total, f: 'E' + r + '*G' + r, s: S.nombre }]);
    });
    const fin = lignes.length, r = lignes.length + 1;
    lignes.push(['', { v: 'Total du lot H.T.', s: S.total }, { s: S.total }, { s: S.total }, { s: S.total }, { s: S.total }, { s: S.total }, { v: lot.total, f: 'SUM(H' + debut + ':H' + fin + ')', s: S.totalNombre }]);
    totaux.push(r);
    lignes.push([]);
  }
  const somme = totaux.map(r => 'H' + r).join('+') || '0';
  const rg = lignes.length + 1;
  lignes.push(['', { v: 'TOTAL TRAVAUX ARTISANS H.T.', s: S.total }, { s: S.total }, { s: S.total }, { s: S.total }, { s: S.total }, { s: S.total }, { v: R.artisanHT, f: somme, s: S.totalNombre }]);
  lignes.push(['', { v: 'Coefficient de vente' }, '', '', '', '', '', { v: R.coef, s: S.nombre }]);
  lignes.push(['', { v: 'TOTAL VENTE H.T.' }, '', '', '', '', '', { v: R.venteHT, f: 'H' + rg + '*H' + (rg + 1), s: S.nombre }]);
  lignes.push(['', { v: 'TVA (%)' }, '', '', '', '', '', { v: R.tva, s: S.nombre }]);
  lignes.push(['', { v: 'TOTAL VENTE T.T.C.', s: S.total }, { s: S.total }, { s: S.total }, { s: S.total }, { s: S.total }, { s: S.total }, { v: R.venteTTC, f: 'H' + (rg + 2) + '*(1+H' + (rg + 3) + '/100)', s: S.totalNombre }]);
  let rs = rg + 5; const supDebut = rs;
  if (etat.supplements.length) {
    lignes.push(['', { v: 'SUPPLÉMENTS (TTC)', s: S.lot }, { s: S.lot }, { s: S.lot }, { s: S.lot }, { s: S.lot }, { s: S.lot }, { s: S.lot }]);
    for (const x of etat.supplements) { lignes.push(['', { v: x.libelle }, '', '', '', '', '', { v: +x.ttc, s: S.nombre }]); rs++; }
    lignes.push(['', { v: 'TOTAL AVEC SUPPLÉMENTS T.T.C.', s: S.total }, { s: S.total }, { s: S.total }, { s: S.total }, { s: S.total }, { s: S.total },
      { v: Math.round((R.venteTTC + etat.supTTC) * 100) / 100, f: 'H' + (rg + 4) + '+SUM(H' + (supDebut + 1) + ':H' + (rs) + ')', s: S.totalNombre }]);
  }
  // feuille 2 : les réponses au questionnaire (ce que le chiffrage suppose)
  const rep = [['', { v: 'Questionnaire du projet', s: S.titre }], [], ['', { v: 'Question', s: S.entete }, { v: 'Réponse', s: S.entete }]];
  for (const x of etat.reponses || []) rep.push(['', x.question, x.reponse]);
  if (!(etat.reponses || []).length) rep.push(['', 'Aucune réponse donnée : moyenne des dossiers de référence les plus proches.']);
  return classeur([
    { nom: 'DQE', largeurs: [2, 16, 62, 4, 10, 6, 12, 14], lignes },
    { nom: 'Questionnaire', largeurs: [2, 46, 56], lignes: rep },
  ]);
}
