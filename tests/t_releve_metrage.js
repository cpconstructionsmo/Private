/* Relevé de visite — le métré de construction lu sur le plan (releve/metrage.js) :
   murs extérieurs, cloisons, ouvertures, périmètre. Plans FICTIFS construits ici :
   le dépôt est public et ne contient aucun plan de client. */
const {verif}=require('./harness');
const {chk,fin}=verif();
(async()=>{
  const M=await import('../releve/metrage.js');
  const proche=(a,b,t)=>Math.abs(a-b)<=(t==null?0.06:t);

  /* maison de plain-pied : 3 pièces, cloisons de 10 cm, nu intérieur 12,1 × 7 m
       A (0→6 × 0→7) | cloison | B (6,1→12,1 × 0→3,4)
                                C (6,1→12,1 × 3,5→7)                                        */
  const A={id:'A',nom:'Séjour',etage:0,points:[[0,0],[6,0],[6,7],[0,7]]};
  const B={id:'B',nom:'Chambre 1',etage:0,points:[[6.1,0],[12.1,0],[12.1,3.4],[6.1,3.4]]};
  const C={id:'C',nom:'Salle de bain',etage:0,points:[[6.1,3.5],[12.1,3.5],[12.1,7],[6.1,7]]};
  const D={hauteurSousPlafond:2.5,pieces:[A,B,C],ouvertures:[
    {type:'fenetre',piece:'A',mur:0,position:1,largeur:1.2},                 // sur le mur du haut : extérieure
    {type:'fenetre',piece:'A',mur:2,position:2,largeur:1.2,allege:0,hauteur:2.15}, // porte-fenêtre en bas
    {type:'porte',piece:'A',mur:3,position:3,largeur:0.9},                    // porte d'entrée, mur de gauche
    {type:'porte',piece:'A',mur:1,position:5,largeur:0.9},                    // porte vers la salle de bain : intérieure
    {type:'passage',piece:'A',mur:1,position:1,largeur:1.0},                  // passage vers la chambre (mur du fond partagé)
  ]};
  const g=M.grandeursDepuisReleve(D);
  chk(g&&g.nbNiveaux===1&&g.nbPieces===3,'3 pièces sur 1 niveau');
  chk(proche(g.S,6*7+6*3.4+6*3.5,0.01)&&g.Sg===0,'surface habitable = somme des pièces, pas de garage');
  chk(proche(g.niveaux[0].murExtInt,38.2)&&proche(g.niveaux[0].Pext,38.2+8*0.3),'périmètre extérieur : 38,2 m au nu intérieur (têtes de cloison comprises), + 8 × 0,30 m dehors');
  chk(proche(g.cloisonsMl,12.9,0.1),'cloisons : 7 m (séjour) + 5,9 m (chambre / salle de bain) comptés une seule fois');
  chk(g.ouvertures.fenetres===1&&g.ouvertures.portesFenetres===1,'1 fenêtre et 1 porte-fenêtre, toutes deux extérieures');
  chk(g.ouvertures.portesExt===1&&g.ouvertures.portesInt===1&&g.ouvertures.passages===1,'1 porte d\'entrée, 1 porte intérieure, 1 passage');
  chk(proche(g.ouvExtM2,1.2*1.2+1.2*2.15+0.9*2.04,0.01),'surface d\'ouvertures extérieures : 1,44 + 2,58 + 1,84 m²');
  chk(proche(g.mursExtBrut,g.P*2.5)&&proche(g.mursExtNet,g.mursExtBrut-g.ouvExtM2),'murs extérieurs bruts = périmètre × hauteur ; nets = moins les ouvertures');
  chk(g.piecesEau===1&&g.cuisines===0,'1 pièce d\'eau (la salle de bain)');
  chk(g.doutes.length===0,'plan complet : aucun doute');

  /* un étage de même emprise : murs extérieurs sur deux niveaux, hauteur brute du bas = hauteur + plancher */
  const E=JSON.parse(JSON.stringify(D));
  E.pieces.push({id:'E1',nom:'Chambre 2',etage:1,points:[[0,0],[12.1,0],[12.1,7],[0,7]]});
  const ge=M.grandeursDepuisReleve(E);
  chk(ge.nbNiveaux===2&&proche(ge.niveaux[1].murExtInt,2*(12.1+7)),'étage : 38,2 m de murs extérieurs, une seule pièce');
  chk(proche(ge.mursExtBrut,ge.niveaux[0].Pext*(2.5+0.2)+ge.niveaux[1].Pext*2.5),'murs bruts : le niveau du bas compte l\'épaisseur du plancher');
  chk(ge.P===g.P&&ge.Ptotal>ge.P,'le périmètre P reste celui du rez-de-chaussée ; Ptotal cumule les niveaux');
  chk(ge.cloisonsMl===g.cloisonsMl,'les cloisons d\'un autre niveau ne se mêlent pas');

  /* le garage n'est pas de l'habitable */
  const G=JSON.parse(JSON.stringify(D)); G.pieces.push({id:'G',nom:'Garage',etage:0,points:[[12.2,0],[18,0],[18,7],[12.2,7]]});
  const gg=M.grandeursDepuisReleve(G);
  chk(gg.Sg===5.8*7&&proche(gg.S,g.S,0.01),'garage à part : Sg = 40,6 m², S inchangée');
  chk(proche(gg.niveaux[0].murExtInt,2*(18+7)),'garage accolé : le mur mitoyen devient une cloison, le périmètre suit l\'ensemble (50 m)');

  /* pièces non jointives : doute signalé, pas de valeur inventée */
  const X={pieces:[{id:'a',nom:'Pièce',etage:0,points:[[0,0],[2,0],[2,1.5],[0,1.5]]}]};
  const gx=M.grandeursDepuisReleve(X);
  chk(gx&&gx.niveaux[0].murExtInt===7&&gx.doutes.length===0,'une pièce seule : 7 m de mur extérieur');
  chk(M.grandeursDepuisReleve(null)===null&&M.grandeursDepuisReleve({pieces:[]})===null&&M.grandeursDepuisReleve({pieces:[{id:'z',points:[[0,0],[1,1]]}]})===null,'sans plan ou sans contour : null, rien d\'inventé');
  {const O=JSON.parse(JSON.stringify(D)); O.ouvertures.push({type:'fenetre',piece:'inconnue',mur:0,position:0,largeur:1}); const go=M.grandeursDepuisReleve(O);
   chk(go.doutes.length===1&&go.ouvertures.fenetres===1,'une ouverture sans pièce est signalée et ignorée');}


  /* branché sur le vrai dessin rapide (releve/dessin.js) : mêmes pièces, murs communs aimantés, ouvertures posées sur leur mur */
  {const DR=await import('../releve/dessin.js');
   const R=DR.releveDepuisDessin([{id:'a',nom:'Séjour',longueur:4,largeur:3},{id:'b',nom:'Cuisine',longueur:3,largeur:5,contre:{id:'a',cote:'droite',decalage:0}}],
     {hauteur:2.5,ouvertures:[{id:'o1',piece:'a',type:'fenetre',cote:'haut',position:1,largeur:1.2},{id:'o2',piece:'b',type:'porte',cote:'gauche',position:1,largeur:0.9},
       {id:'o3',piece:'b',type:'fenetre',cote:'droite',position:1,largeur:1.0},{id:'o4',piece:'a',type:'porte',cote:'gauche',position:1,largeur:0.9}]});
   const g2=M.grandeursDepuisReleve(R.donnees);
   chk(g2&&proche(g2.niveaux[0].murExtInt,24,0.01)&&proche(g2.cloisonsMl,3,0.01),'dessin rapide : 24 m de murs extérieurs (L), 3 m de mur commun');
   chk(g2.ouvertures.fenetres===2&&g2.ouvertures.portesInt===1&&g2.ouvertures.portesExt===1,'dessin rapide : 2 fenêtres extérieures, la porte du mur commun est intérieure, la porte du mur de gauche est l\'entrée');
   chk(proche(g2.S,4*3+3*5,0.01)&&R.erreurs.length===0,'dessin rapide : surfaces du dessin reprises, sans erreur de lecture');}

  /* les pilotes pour le chiffrage */
  const P=M.pilotesMesures(g);
  chk(P.S===g.S&&P.P===g.P&&P.Pe===g.P&&P.Me===g.mursExtBrut&&P.Nf===2&&P.Np===1&&P.Nw===1&&P.source==='plan mesuré','pilotes : mêmes S, Sg, P que le chiffrage + murs, cloisons, fenêtres, portes, pièces d\'eau');
  chk(M.pilotesMesures(null)===null,'pas de plan : pas de pilotes');
  fin();
})();
