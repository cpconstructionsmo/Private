// CP RENOVATION — compositions de travaux (modèles sans prix).
// Chaque ligne se rattache UNE fois à un article du catalogue de l'entreprise
// (liens enregistrés sur l'appareil) ; sans lien, elle reste « prix à confirmer ».
// Les coefficients sont des habitudes de chantier (chutes, nombre de couches) :
// ils se règlent, ils ne sont pas des prix.
(function (root) {
  'use strict';
  const OUI_NON = (id, label, defaut) => ({ id, label, type: 'oui_non', defaut: !!defaut });

  const COMPOSITIONS = [
    {
      id: 'peinture', nom: 'Peinture complète de la pièce', lot: 'Peinture',
      questions: [
        OUI_NON('prep', 'Supports abîmés (rebouchage, ponçage) ?', true),
        OUI_NON('plafond', 'Peindre aussi le plafond ?', true),
        OUI_NON('sousCouche', 'Sous-couche nécessaire ?', true),
        { id: 'finition', label: 'Finition', type: 'choix', options: ['mat', 'satiné'], defaut: 'mat' },
        OUI_NON('occupe', 'Logement occupé (protections renforcées) ?', false),
      ],
      lignes: [
        { id: 'protec', designation: 'Protection des sols et mobilier', unite: 'm²', grandeur: 'sol' },
        { id: 'prep', designation: 'Préparation des murs (rebouchage, ponçage)', unite: 'm²', grandeur: 'mursNets', si: { q: 'prep', egal: true } },
        { id: 'sc_murs', designation: 'Sous-couche murs', unite: 'm²', grandeur: 'mursNets', si: { q: 'sousCouche', egal: true } },
        { id: 'murs_mat', designation: 'Peinture murs, finition mate (2 couches)', unite: 'm²', grandeur: 'mursNets', si: { q: 'finition', egal: 'mat' } },
        { id: 'murs_sat', designation: 'Peinture murs, finition satinée (2 couches)', unite: 'm²', grandeur: 'mursNets', si: { q: 'finition', egal: 'satiné' } },
        { id: 'plaf', designation: 'Peinture plafond (2 couches)', unite: 'm²', grandeur: 'plafond', si: { q: 'plafond', egal: true } },
      ],
    },
    {
      id: 'sol', nom: 'Rénovation de sol', lot: 'Revêtements de sols',
      questions: [
        OUI_NON('depose', 'Dépose du revêtement existant ?', true),
        OUI_NON('ragreage', 'Ragréage nécessaire ?', false),
        { id: 'type', label: 'Nouveau revêtement', type: 'choix', options: ['carrelage', 'parquet / stratifié', 'sol souple'], defaut: 'carrelage' },
        OUI_NON('plinthes', 'Poser des plinthes ?', true),
        OUI_NON('gravats', 'Évacuation des gravats à prévoir ?', true),
      ],
      lignes: [
        { id: 'depose', designation: 'Dépose du revêtement de sol existant', unite: 'm²', grandeur: 'sol', si: { q: 'depose', egal: true } },
        { id: 'gravats', designation: 'Évacuation des gravats', unite: 'forfait', grandeur: 'fixe', si: { q: 'gravats', egal: true } },
        { id: 'ragreage', designation: 'Ragréage autolissant', unite: 'm²', grandeur: 'sol', si: { q: 'ragreage', egal: true } },
        { id: 'carrelage', designation: 'Fourniture et pose de carrelage (+10 % de chutes)', unite: 'm²', grandeur: 'sol', coef: 1.1, si: { q: 'type', egal: 'carrelage' } },
        { id: 'parquet', designation: 'Fourniture et pose de parquet / stratifié (+7 % de chutes)', unite: 'm²', grandeur: 'sol', coef: 1.07, si: { q: 'type', egal: 'parquet / stratifié' } },
        { id: 'souple', designation: 'Fourniture et pose de sol souple (+5 % de chutes)', unite: 'm²', grandeur: 'sol', coef: 1.05, si: { q: 'type', egal: 'sol souple' } },
        { id: 'plinthes', designation: 'Plinthes (portes déduites)', unite: 'ml', grandeur: 'plinthes', si: { q: 'plinthes', egal: true } },
      ],
    },
    {
      id: 'doublage', nom: 'Doublage et isolation des murs', lot: 'Doublage / Isolation',
      questions: [
        OUI_NON('depose', 'Dépose du doublage existant ?', false),
        { id: 'parois', label: 'Parois à doubler', type: 'choix', options: ['tous les murs', 'un seul mur'], defaut: 'tous les murs' },
        OUI_NON('bandes', 'Bandes et enduit de finition compris ?', true),
      ],
      lignes: [
        { id: 'depose', designation: 'Dépose du doublage existant', unite: 'm²', grandeur: 'mursNets', si: { q: 'depose', egal: true } },
        { id: 'doublage', designation: 'Doublage isolant (plaque de plâtre + isolant)', unite: 'm²', grandeur: 'mursNets', si: { q: 'parois', egal: 'tous les murs' } },
        { id: 'bandes', designation: 'Bandes et enduit de finition', unite: 'm²', grandeur: 'mursNets', si: { q: 'bandes', egal: true } },
      ],
    },
    {
      id: 'cloison', nom: 'Création de cloison', lot: 'Cloisons',
      questions: [
        { id: 'longueur', label: 'Longueur de la cloison (m)', type: 'nombre', defaut: 0 },
        OUI_NON('porte', 'Bloc-porte à poser ?', true),
      ],
      lignes: [
        { id: 'cloison', designation: 'Cloison sur ossature, 2 faces (longueur × hauteur)', unite: 'm²', grandeur: 'cloison' },
        { id: 'porte', designation: 'Bloc-porte', unite: 'u', grandeur: 'fixe', si: { q: 'porte', egal: true } },
      ],
    },
    {
      id: 'sdb', nom: 'Salle de bains complète', lot: 'Salle de bains',
      questions: [
        OUI_NON('depose', 'Dépose des sanitaires et revêtements existants ?', true),
        OUI_NON('douche', 'Douche à l\'italienne (sinon baignoire) ?', true),
        OUI_NON('meuble', 'Meuble vasque ?', true),
        OUI_NON('wc', 'WC à remplacer ?', false),
        OUI_NON('seche', 'Sèche-serviettes ?', false),
        OUI_NON('reseaux', 'Reprise des alimentations / évacuations nécessaire ?', true),
        OUI_NON('gravats', 'Évacuation des gravats ?', true),
      ],
      lignes: [
        { id: 'depose', designation: 'Dépose complète de la salle de bains', unite: 'forfait', grandeur: 'fixe', si: { q: 'depose', egal: true } },
        { id: 'gravats', designation: 'Évacuation des gravats', unite: 'forfait', grandeur: 'fixe', si: { q: 'gravats', egal: true } },
        { id: 'reseaux', designation: 'Reprise des réseaux plomberie', unite: 'forfait', grandeur: 'fixe', si: { q: 'reseaux', egal: true } },
        { id: 'etanch', designation: 'Étanchéité sous carrelage (sol + murs humides)', unite: 'm²', grandeur: 'sol' },
        { id: 'sol', designation: 'Carrelage de sol (+10 % de chutes)', unite: 'm²', grandeur: 'sol', coef: 1.1 },
        { id: 'faience', designation: 'Faïence murale (+10 % de chutes)', unite: 'm²', grandeur: 'mursNets', coef: 1.1 },
        { id: 'douche', designation: 'Receveur, paroi et robinetterie de douche', unite: 'u', grandeur: 'fixe', si: { q: 'douche', egal: true } },
        { id: 'baignoire', designation: 'Baignoire et robinetterie', unite: 'u', grandeur: 'fixe', si: { q: 'douche', egal: false } },
        { id: 'meuble', designation: 'Meuble vasque et robinetterie', unite: 'u', grandeur: 'fixe', si: { q: 'meuble', egal: true } },
        { id: 'wc', designation: 'WC', unite: 'u', grandeur: 'fixe', si: { q: 'wc', egal: true } },
        { id: 'seche', designation: 'Sèche-serviettes', unite: 'u', grandeur: 'fixe', si: { q: 'seche', egal: true } },
        { id: 'peinture', designation: 'Peinture plafond', unite: 'm²', grandeur: 'plafond' },
      ],
    },
    {
      id: 'elec', nom: 'Rénovation électrique de la pièce', lot: 'Électricité',
      questions: [
        OUI_NON('depose', 'Dépose de l\'installation existante ?', true),
        { id: 'prises', label: 'Nombre de prises', type: 'nombre', defaut: 4 },
        { id: 'points', label: 'Points lumineux', type: 'nombre', defaut: 1 },
        { id: 'inter', label: 'Interrupteurs / va-et-vient', type: 'nombre', defaut: 1 },
      ],
      lignes: [
        { id: 'depose', designation: 'Dépose de l\'installation électrique existante', unite: 'forfait', grandeur: 'fixe', si: { q: 'depose', egal: true } },
        { id: 'prises', designation: 'Prise de courant 16 A', unite: 'u', grandeur: 'q:prises' },
        { id: 'points', designation: 'Point lumineux', unite: 'u', grandeur: 'q:points' },
        { id: 'inter', designation: 'Interrupteur / va-et-vient', unite: 'u', grandeur: 'q:inter' },
      ],
    },
    {
      id: 'plomberie', nom: 'Rénovation plomberie de la pièce', lot: 'Plomberie',
      questions: [
        OUI_NON('depose', 'Dépose des appareils et réseaux existants ?', true),
        { id: 'points', label: 'Points d\'eau à alimenter et évacuer', type: 'nombre', defaut: 1 },
        OUI_NON('lavabo', 'Lavabo / vasque à poser ?', false),
        OUI_NON('evier', 'Évier à poser ?', false),
        OUI_NON('wc', 'WC à poser ?', false),
        OUI_NON('chauffeEau', 'Chauffe-eau à remplacer ?', false),
      ],
      lignes: [
        { id: 'depose', designation: 'Dépose des appareils sanitaires et réseaux existants', unite: 'forfait', grandeur: 'fixe', si: { q: 'depose', egal: true } },
        { id: 'alim', designation: 'Alimentation en eau (par point d\'eau)', unite: 'u', grandeur: 'q:points' },
        { id: 'evac', designation: 'Évacuation (par point d\'eau)', unite: 'u', grandeur: 'q:points' },
        { id: 'lavabo', designation: 'Lavabo / vasque et robinetterie', unite: 'u', grandeur: 'fixe', si: { q: 'lavabo', egal: true } },
        { id: 'evier', designation: 'Évier et robinetterie', unite: 'u', grandeur: 'fixe', si: { q: 'evier', egal: true } },
        { id: 'wc', designation: 'WC', unite: 'u', grandeur: 'fixe', si: { q: 'wc', egal: true } },
        { id: 'chauffeEau', designation: 'Chauffe-eau', unite: 'u', grandeur: 'fixe', si: { q: 'chauffeEau', egal: true } },
      ],
    },
    {
      // Les quantités viennent des portes et fenêtres saisies (ou lues dans le scan) de la pièce.
      id: 'menuiseries', nom: 'Menuiseries (fenêtres et portes de la pièce)', lot: 'Menuiseries',
      questions: [
        OUI_NON('depose', 'Dépose des menuiseries existantes ?', true),
        OUI_NON('fenetres', 'Remplacer les fenêtres ?', true),
        OUI_NON('portes', 'Remplacer les portes intérieures ?', false),
      ],
      lignes: [
        { id: 'depose', designation: 'Dépose des menuiseries existantes', unite: 'forfait', grandeur: 'fixe', si: { q: 'depose', egal: true } },
        { id: 'fenetres', designation: 'Fourniture et pose de fenêtres (une par fenêtre saisie)', unite: 'u', grandeur: 'nbFenetres', si: { q: 'fenetres', egal: true } },
        { id: 'portes', designation: 'Fourniture et pose de blocs-portes (un par porte saisie)', unite: 'u', grandeur: 'nbPortes', si: { q: 'portes', egal: true } },
      ],
    },
  ];

  // Packs : composent plusieurs compositions d'un coup. Ils n'ajoutent que ce qui manque :
  // une composition déjà choisie (et ses réponses) n'est jamais touchée ni retirée.
  const PACKS = [{
    id: 'reno_complete', nom: 'Rénovation complète du logement',
    // Choix selon le nom de la pièce ; la pièce reste modifiable ensuite, composition par composition.
    choisir(piece) {
      const n = String(piece.nom || '').toLowerCase();
      if (/bain|sdb|douche|salle d.eau/.test(n)) return ['sdb', 'elec'];
      if (/wc|toilette|cuisine/.test(n)) return ['peinture', 'sol', 'plomberie', 'elec'];
      return ['peinture', 'sol', 'elec'];
    },
  }];

  const API = { COMPOSITIONS, PACKS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Compositions = API;
})(typeof window !== 'undefined' ? window : globalThis);
