// CP RENOVATION — rapport client : le budget prévisionnel mis en forme pour être remis au client.
// Ce que le client voit : postes, quantités, prix HT, TVA, TTC, ce qui reste à chiffrer, les
// réserves. Ce qu'il ne voit jamais : codes du catalogue, alertes internes, notes de visite, marge
// (il n'y en a aucune dans cet outil). Rien n'est inventé : un poste sans prix est dit « à chiffrer »
// et reste hors du total ; aucune durée de validité ni mention légale n'est ajoutée toute seule.
(function (root) {
  'use strict';

  const eur2 = (c) => c / 100;

  // lignes : celles du budget (pieceNom, lot, designation, unite, qte, pu, tva) ; totaux : Moteur.totaux(lignes, tva)
  function construire(dossier, lignes, T, opts) {
    const o = Object.assign({ detailPrix: true, regroupement: 'lot' }, opts || {});
    const centimes = (l) => Math.round(Number(l.qte) * l.pu * 100);
    const vue = (l) => ({
      piece: l.pieceNom, lot: l.lot || 'Divers', designation: l.designation, unite: l.unite, qte: l.qte,
      pu: l.pu == null ? null : l.pu, totalHT: l.pu == null ? null : eur2(centimes(l)),
      aChiffrer: l.pu == null, aVerifier: !(Number(l.qte) > 0),
    });
    const grouper = (cle) => {
      const ordre = [], par = {};
      lignes.forEach((l) => {
        const k = cle(l);
        if (!par[k]) { par[k] = { nom: k, lignes: [], totalCentimes: 0 }; ordre.push(k); }
        par[k].lignes.push(vue(l));
        if (l.pu != null) par[k].totalCentimes += centimes(l);
      });
      return ordre.map((k) => ({ nom: k, lignes: par[k].lignes, totalHT: eur2(par[k].totalCentimes), nbAChiffrer: par[k].lignes.filter((x) => x.aChiffrer).length }));
    };
    const aChiffrer = lignes.filter((l) => l.pu == null).map((l) => ({ piece: l.pieceNom, designation: l.designation }));
    const aVerifier = lignes.filter((l) => !(Number(l.qte) > 0)).map((l) => ({ piece: l.pieceNom, designation: l.designation }));
    const c = (dossier && dossier.client) || {};
    // Photos : seulement si l'option est cochée, rangées par pièce, sans celles que l'utilisateur écarte (`horsRapport`).
    // Rien d'autre qu'une photo et sa légende : ni nom de fichier, ni date, ni note.
    const photos = !o.photos ? [] : ((dossier && dossier.pieces) || [])
      .map((p) => ({ piece: o.libellePiece ? o.libellePiece(p) : p.nom, photos: (p.photos || []).filter((f) => !f.horsRapport).map((f) => ({ id: f.id, legende: String(f.legende || '').trim() })) }))
      .filter((g) => g.photos.length);
    return {
      client: { nom: c.nom || '', adresse: c.adresse || '', rdv: c.rdv || '' },
      options: o,
      parLot: grouper((l) => l.lot || 'Divers'),
      parPiece: grouper((l) => l.pieceNom),
      ht: T.ht, tva: T.detailTva, tvaTotale: T.tva, ttc: T.ttc,
      aChiffrer, aVerifier, photos,
      reserves: String((dossier && dossier.reserves) || '').trim(),
      // phrases factuelles, déduites des données : jamais de mention légale inventée
      mentions: [
        'Budget prévisionnel indicatif, établi lors du premier rendez-vous : il ne constitue pas un devis.',
        'Les quantités sont à vérifier sur place' + (aVerifier.length ? ' (' + aVerifier.length + ' poste' + (aVerifier.length > 1 ? 's' : '') + ' sans quantité).' : '.'),
      ].concat(aChiffrer.length ? [aChiffrer.length + ' poste' + (aChiffrer.length > 1 ? 's' : '') + ' restent à chiffrer et ne sont pas compris dans le total.'] : []),
    };
  }

  const API = { construire };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Rapport = API;
})(typeof window !== 'undefined' ? window : globalThis);
