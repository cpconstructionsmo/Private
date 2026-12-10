/* Relevé de visite — l'import d'une analyse « cp-releve » (releve/import_analyse.js) :
   il complète la visite sans rien écraser et se réimporte sans doublon. Données FICTIVES. */
const {verif}=require('./harness');
const {chk,fin}=verif();
(async()=>{
  const M=await import('../releve/modele.js'), I=await import('../releve/import_analyse.js');
  const analyse={format:'cp-releve',version:1,titre:'Fictif Anne – Ville – Extension',
    notes:'Contexte :\n- Client : Mme Anne Fictif, 3 rue Imaginaire, 61000 Alençon.\n- Une phrase de contexte.\n\nPoints de vigilance :\n- Vérifier le linteau.\n\nLectures incertaines :\n- Cote illisible.\n\nQuestions à poser :\n- Quel budget ?\n- Quelle échéance ?',
    postes:[
      {poste:'menuiseries',pieces:[{nom:'CH_1',l:4.42,w:4.12},{nom:'CH_2',l:3.58,w:4.46}],quantite:2,note:'Deux fenêtres.'},
      {poste:'carrelage',pieces:[{nom:'CH 1',l:3,w:4},{nom:'SDB + WC',l:2.5,w:2.5},{nom:'DGT',l:2.5,w:1.5}],quantite:null,note:'Partout.'},
      {poste:'couverture',pieces:[{nom:'Bâtiment existant',l:12,w:8}],quantite:null,note:'Tuiles.'},
      {poste:'electricite',pieces:[{nom:'CH 2',l:4.1,w:4}],quantite:null,note:''}]};
  chk(I.lire('').ok===false&&I.lire('pas du json').ok===false&&I.lire('{"format":"autre"}').ok===false&&I.lire('[1]').ok===false,'un fichier vide, illisible ou d’un autre format est refusé avec une raison');
  chk(I.lire('﻿'+JSON.stringify(analyse)).ok===true,'une analyse valide se lit (même avec un BOM)');
  chk(I.nomPiece('CH_1')==='Chambre 1'&&I.nomPiece('CH 2')==='Chambre 2'&&I.nomPiece('DGT')==='Dégagement'&&I.nomPiece('SDB + WC')==='Salle d’eau + WC'&&I.nomPiece('Bâtiment existant')===null,'noms de pièces ramenés à ceux du relevé ; un bâtiment n’est pas une pièce');
  let v=M.nouvelleVisite();
  v=M.modifier(v,'client.nom','DEJA');
  v=M.ajouterPiece(v,'chambre 1',undefined,'c1');
  const avant=JSON.stringify(v);
  const P=I.propositions(analyse,v);
  chk(JSON.stringify(v)===avant,'propositions ne modifie pas la visite');
  chk(!P.client.some(c=>c.cle==='client.nom')&&P.client.some(c=>c.cle==='client.ville'&&c.valeur==='Alençon'),'le client : seules les cases vides sont proposées (le nom saisi reste)');
  chk(P.pieces.length===4&&P.pieces.find(p=>p.nom==='Chambre 1').pieceId==='c1'&&!P.pieces.find(p=>p.nom==='Dégagement').pieceId,'pièces : celle qui existe (même nom, casse ignorée) est complétée, les autres ajoutées');
  chk(P.nbQuestions===2&&P.nbVigilance===1,'questions et points de vigilance sortis des notes du fichier');
  const w=I.appliquer(v,analyse,'2026-01-01T10:00:00.000Z');
  chk(v!==w&&JSON.stringify(v)===avant,'appliquer rend une nouvelle visite, l’ancienne reste intacte');
  chk(M.valeur(w,'client.nom')==='DEJA'&&M.valeur(w,'client.prenom')==='Anne'&&M.valeur(w,'client.codePostal')==='61000','client : complété sans écraser');
  chk(M.actifs(w.pieces).length===4&&/menuiseries, carrelage/.test(w.pieces.c1.note)&&/4,42 × 4,12 m ou 3 × 4 m/.test(w.pieces.c1.note),'pièces : note avec les postes et les dimensions à vérifier');
  const n=M.valeur(w,'notes');
  chk(/QUESTIONS À POSER AU CLIENT\n- Quel budget \?\n- Quelle échéance \?/.test(n)&&/POINTS DE VIGILANCE\n- Vérifier le linteau/.test(n)&&/LECTURES INCERTAINES\n- Cote illisible/.test(n)&&/électricité/.test(n),'notes : questions, vigilance, lectures incertaines, postes');
  let x=M.modifier(v,'notes','Ma note à moi.');
  x=I.appliquer(x,analyse);
  const x2=I.appliquer(x,analyse);
  chk(M.valeur(x2,'notes')===M.valeur(x,'notes')&&M.valeur(x,'notes').startsWith('Ma note à moi.')&&M.actifs(x2.pieces).length===M.actifs(x.pieces).length,'réimporter remplace le bloc, sans doublon, et la note du métreur reste');
  chk(x2.pieces.c1.note.split('Analyse importée :').length===2,'la note de pièce n’est pas doublée à la réimportation');
  const vide=I.appliquer(M.nouvelleVisite(),{format:'cp-releve'});
  chk(/ANALYSE IMPORTÉE/.test(M.valeur(vide,'notes'))&&M.actifs(vide.pieces).length===0,'une analyse presque vide ne casse rien');
  chk(/3 pièces ajoutées\. 1 pièce complétée\./.test(I.resume(P)),'la phrase finale dit ce qui a été fait');
  fin();
})();
