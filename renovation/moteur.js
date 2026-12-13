// CP RENOVATION — moteur de calcul (sans interface, testable dans Node).
// Règles : tout en HT, calculs d'argent en centimes entiers (pas de dérive
// d'arrondi), jamais de prix ni de métré inventé : ce qui manque est signalé.
(function (root) {
  'use strict';

  const arrondi = (x, d = 2) => Math.round((x + Number.EPSILON) * Math.pow(10, d)) / Math.pow(10, d);
  const centimes = (x) => Math.round(x * 100);
  const num = (v) => { const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v; return isFinite(n) ? n : 0; };

  // ── Métrés d'une pièce ────────────────────────────────────────────────
  // p = { nom, longueur, largeur, hauteur, formes:[{longueur,largeur,signe}],
  //       ouvertures:[{type:'porte'|'fenetre', largeur, hauteur, nb}],
  //       corr:{sol, perimetre, mursNets} }  (corr = correction manuelle)
  function mesurer(p) {
    const alertes = [];
    const H = num(p.hauteur);
    let sol, perimetre;
    if (p.formes && p.formes.length) {
      // pièce irrégulière : somme de rectangles (signe -1 = à retrancher)
      sol = 0; perimetre = 0;
      p.formes.forEach((f) => {
        const s = f.signe === -1 ? -1 : 1;
        sol += s * num(f.longueur) * num(f.largeur);
        perimetre += s * 2 * (num(f.longueur) + num(f.largeur));
      });
      alertes.push('Pièce irrégulière : périmètre estimé, à vérifier sur place.');
    } else {
      sol = num(p.longueur) * num(p.largeur);
      perimetre = 2 * (num(p.longueur) + num(p.largeur));
    }
    const c = p.corr || {};
    if (c.sol != null && c.sol !== '') sol = num(c.sol);
    if (c.perimetre != null && c.perimetre !== '') perimetre = num(c.perimetre);
    ((p.scan && p.scan.alertes) || []).forEach((a) => alertes.push(a)); // signalements du scan
    if (!(sol > 0)) alertes.push('Surface de sol manquante.');
    if (!(H > 0)) alertes.push('Hauteur sous plafond manquante.');

    let ouv = 0, largPortes = 0, nbPortes = 0, nbFenetres = 0, nbPassages = 0;
    (p.ouvertures || []).forEach((o) => {
      const n = Math.max(1, num(o.nb) || 1);
      ouv += n * num(o.largeur) * num(o.hauteur);
      if (o.type === 'porte') nbPortes += n; else if (o.type === 'fenetre') nbFenetres += n; else if (o.type === 'passage') nbPassages += n;
      if (o.type === 'porte' || o.type === 'passage') largPortes += n * num(o.largeur); // plinthe interrompue aussi à un passage
    });
    const mursBruts = perimetre * H;
    let mursNets = Math.max(0, mursBruts - ouv);
    if (c.mursNets != null && c.mursNets !== '') mursNets = num(c.mursNets);
    return {
      sol: arrondi(sol), plafond: arrondi(sol), perimetre: arrondi(perimetre),
      mursBruts: arrondi(mursBruts), ouvertures: arrondi(ouv), mursNets: arrondi(mursNets),
      plinthes: arrondi(Math.max(0, perimetre - largPortes)),
      nbPieces: 1, nbPortes, nbFenetres, nbPassages, alertes,
    };
  }

  // ── Compositions : pièce + réponses → lignes de budget ───────────────
  // composition = { id, nom, lot, questions:[{id,label,type,options?,defaut}],
  //                 lignes:[{id, designation, unite, grandeur, coef, si, mots}] }
  // `si` : { q:'depose', egal:true } ; la ligne n'existe que si la réponse correspond.
  // `grandeur` : clé de mesurer(), ou 'fixe' (quantité = coef).
  // Le prix vient du catalogue importé (liens[ligne.id] = code) : sans lien, prix à confirmer.
  function conditionVraie(si, reponses, comp) {
    if (!si) return true;
    let r = reponses ? reponses[si.q] : undefined;
    if (r === undefined) {
      const q = (comp.questions || []).find((x) => x.id === si.q);
      r = q ? q.defaut : undefined;
    }
    if ('egal' in si) return r === si.egal;
    if ('parmi' in si) return si.parmi.indexOf(r) >= 0;
    return true;
  }

  function genererLignes(piece, comp, reponses, tarif, liens) {
    const m = mesurer(piece);
    const out = [];
    (comp.lignes || []).forEach((l) => {
      if (!conditionVraie(l.si, reponses, comp)) return;
      const rep = (id) => {
        let r = reponses ? reponses[id] : undefined;
        if (r === undefined) { const q = (comp.questions || []).find((x) => x.id === id); r = q ? q.defaut : 0; }
        return num(r);
      };
      let base;
      if (l.grandeur === 'fixe') base = 1;
      else if (l.grandeur.indexOf('q:') === 0) base = rep(l.grandeur.slice(2)); // nombre saisi (prises…)
      else if (l.grandeur === 'cloison') base = rep('longueur') * num(piece.hauteur) * 2; // 2 faces
      else base = m[l.grandeur] || 0;
      let qte = base * (l.coef == null ? 1 : l.coef);
      qte = l.unite === 'u' || l.unite === 'U' ? Math.ceil(qte - 1e-9) : arrondi(qte);
      const code = liens && liens[comp.id + ':' + l.id]; // lien propre à la composition
      const art = code && tarif ? tarif[code] : null;
      const a = [];
      if (!art) a.push('Prix à confirmer : aucun article du catalogue lié.');
      else if (art.pu == null) a.push('Article sans prix numérique dans la grille.');
      if (!(qte > 0)) a.push(/^nb/.test(l.grandeur) ? 'Aucune ouverture de ce type saisie dans la pièce : quantité à vérifier.' : 'Quantité à vérifier : métré manquant.');
      out.push({
        id: piece.id + ':' + comp.id + ':' + l.id, pieceId: piece.id, lot: comp.lot,
        compo: comp.id, ligneModele: l.id,
        code: art ? code : null, designation: art ? art.designation : l.designation,
        unite: art && art.unite ? art.unite : l.unite, qte, pu: art && art.pu != null ? art.pu : null,
        alertes: a,
      });
    });
    return out;
  }

  // ── Totaux ───────────────────────────────────────────────────────────
  // lignes : { pieceId, lot, qte, pu, tva? }  ·  tvaDefaut en % (ex. 10)
  // Ligne sans prix : exclue du total et comptée dans `aConfirmer`.
  function totaux(lignes, tvaDefaut) {
    const par = (cle) => {
      const o = {};
      lignes.forEach((l) => { if (l.pu == null) return; const k = l[cle] || '—'; o[k] = (o[k] || 0) + centimes(num(l.qte) * l.pu); });
      Object.keys(o).forEach((k) => { o[k] = o[k] / 100; });
      return o;
    };
    let ht = 0, aConfirmer = 0;
    const tvaParTaux = {};
    lignes.forEach((l) => {
      if (l.pu == null) { aConfirmer++; return; }
      const c = centimes(num(l.qte) * l.pu);
      ht += c;
      const t = l.tva != null && l.tva !== '' ? num(l.tva) : num(tvaDefaut);
      tvaParTaux[t] = tvaParTaux[t] || { baseCentimes: 0 };
      tvaParTaux[t].baseCentimes += c;
    });
    let tva = 0;
    const detailTva = Object.keys(tvaParTaux).map((t) => {
      const base = tvaParTaux[t].baseCentimes;
      const mt = Math.round(base * num(t) / 100); // TVA arrondie par taux, à la fin
      tva += mt;
      return { taux: num(t), baseHT: base / 100, tva: mt / 100 };
    });
    return {
      parPiece: par('pieceId'), parLot: par('lot'),
      ht: ht / 100, tva: tva / 100, ttc: (ht + tva) / 100, detailTva, aConfirmer,
    };
  }

  // ── Catalogue : import CSV (code;désignation;unité;PU) ────────────────
  // Le catalogue reste sur l'appareil : il ne va jamais dans le dépôt public.
  // Découpe une ligne CSV en respectant les guillemets (un champ « 1,5 » peut contenir le séparateur).
  function cellules(ligne, sep) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < ligne.length; i++) {
      const ch = ligne[i];
      if (ch === '"') { if (q && ligne[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (ch === sep && !q) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim()); return out;
  }
  const sansAccent = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Colonnes reconnues par leur en-tête (Code/Référence, Désignation/Libellé, Unité, PU/Prix HT). Sans en-tête
  // reconnu : l'ordre Code ; Désignation ; Unité ; PU, comme avant.
  function colonnes(c) {
    const n = c.map(sansAccent), cherche = (re) => n.findIndex((x) => re.test(x));
    const code = cherche(/^(code|ref|reference|ref\.?|article)/), des = cherche(/designation|libelle|ouvrage|intitule|description/), unite = cherche(/^unite|^u$/);
    const prix = n.findIndex((x) => /prix|^pu|tarif/.test(x) && /ht/.test(x)); const pu = prix >= 0 ? prix : cherche(/prix|^pu|tarif/);
    return code >= 0 && des >= 0 ? { code, des, unite, pu } : null;
  }
  // « Unité à préciser » (ou vide) n'est pas une unité : elle reste vide, jamais devinée ; sansUnite les compte.
  const UNITE_INCONNUE = /^(unit[ée]s?\s+)?[àa]\s+pr[ée]ciser$|^[-—?]*$/i;
  function lireTarifCSV(texte) {
    const tarif = {}; let ignorees = 0, sansUnite = 0, col = null, entete = false;
    texte.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((ligne, i) => {
      if (!ligne.trim()) return;
      const sep = ligne.indexOf(';') >= 0 ? ';' : (ligne.indexOf('\t') >= 0 ? '\t' : ',');
      const c = cellules(ligne, sep).map((s) => s.replace(/^"|"$/g, ''));
      if (!entete && i === 0) {
        const m = colonnes(c);
        if (m) { col = m; entete = true; return; }
        if (/code/i.test(c[0])) { entete = true; return; } // en-tête à l'ancienne : ordre inchangé
      }
      const k = col || { code: 0, des: 1, unite: 2, pu: 3 };
      if (c.length < 2 || !c[k.code]) { ignorees++; return; }
      const brut = (k.pu >= 0 ? (c[k.pu] || '') : '').replace(/[\s€]/g, '').replace(',', '.');
      const pu = brut !== '' && isFinite(parseFloat(brut)) ? parseFloat(brut) : null;
      if (tarif[c[k.code]]) return; // code en double : la première ligne est gardée
      let unite = k.unite >= 0 ? (c[k.unite] || '') : '';
      if (UNITE_INCONNUE.test(unite.trim())) { unite = ''; sansUnite++; }
      tarif[c[k.code]] = { designation: c[k.des], unite, pu };
    });
    return { tarif, ignorees, sansUnite };
  }

  // Recherche tolérante : sans accents, mots dans le désordre, fautes légères (préfixe).
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function chercher(tarif, requete, max) {
    const mots = norm(requete).split(/\s+/).filter(Boolean);
    if (!mots.length) return [];
    const res = [];
    Object.keys(tarif).forEach((code) => {
      const cible = norm(code + ' ' + tarif[code].designation);
      let score = 0;
      for (const m of mots) {
        if (cible.indexOf(m) >= 0) score += 2;
        else if (m.length > 3 && cible.indexOf(m.slice(0, -1)) >= 0) score += 1;
        else return;
      }
      res.push({ code, score, ...tarif[code] });
    });
    res.sort((a, b) => b.score - a.score || a.code.localeCompare(b.code));
    return res.slice(0, max || 20);
  }

  const API = { arrondi, centimes, mesurer, genererLignes, totaux, lireTarifCSV, chercher };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Moteur = API;
})(typeof window !== 'undefined' ? window : globalThis);
