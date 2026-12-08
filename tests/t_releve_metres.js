/* Relevé de visite — les métrés d'un plan (releve/metres.js) : sol, murs nets, plafond, plinthes, volume, pièce par pièce,
   avec les mêmes règles que le moteur de relevé. Pièces fictives. */
const {verif}=require('./harness');
const {chk,fin}=verif();
(async()=>{
  const MT=await import('../releve/metres.js'), DR=await import('../releve/dessin.js');
  /* un salon de 4 × 3 m, 2,50 m sous plafond, une porte de 0,90 m (côté bas) et une fenêtre de 1,20 m (côté haut) */
  const d={pieces:[{id:'a',nom:'Salon',longueur:4,largeur:3}],ouvertures:[{id:'o1',piece:'a',type:'porte',cote:'bas',position:1,largeur:0.9},{id:'o2',piece:'a',type:'fenetre',cote:'haut',position:1,largeur:1.2}]};
  const R=DR.releveDepuisDessin(d.pieces,{hauteur:2.5,ouvertures:d.ouvertures});
  const m=MT.metresDepuisReleve(R.donnees)[0];
  chk(m.sol===12&&m.plafond===12&&m.perimetre===14&&m.hauteur===2.5,'salon 4 × 3 : sol 12 m², plafond 12 m², tour 14 m, hauteur 2,50 m');
  chk(m.volume===30,'volume : 12 × 2,50 = 30 m³');
  /* murs : 14 × 2,5 = 35 ; porte 0,9 × 2,04 = 1,836 ; fenêtre 1,2 × min(1,2 ; 2,5 − 0,9) = 1,44 ; 35 − 3,276 = 31,724 */
  chk(Math.abs(m.murs-31.72)<0.006,'murs nets : 35 − porte (1,836) − fenêtre (1,44) = 31,72 m² (trouvé '+m.murs+')');
  /* plinthes : 14 − 0,9 (la porte descend au sol) ; la fenêtre, avec son allège, ne retire rien */
  chk(Math.abs(m.plinthes-13.1)<0.006,'plinthes : 14 − 0,90 (porte) = 13,10 ml, la fenêtre ne compte pas (trouvé '+m.plinthes+')');
  chk(m.portes===1&&m.fenetres===1,'une porte, une fenêtre comptées');
  /* sans ouverture : murs bruts */
  const nu=MT.metresDepuisReleve(DR.releveDepuisDessin(d.pieces,{hauteur:2.5}).donnees)[0];
  chk(nu.murs===35&&nu.plinthes===14,'sans ouverture : murs 35 m², plinthes 14 ml');
  /* la hauteur d'une pièce l'emporte sur celle du plan ; hors plage, 2,50 m */
  const h2=MT.metresDepuisReleve(DR.releveDepuisDessin([{id:'a',nom:'Salon',longueur:4,largeur:3,hauteur:2.8}],{hauteur:2.5}).donnees)[0];
  chk(h2.hauteur===2.8&&h2.murs===39.2&&h2.volume===33.6,'hauteur propre à la pièce (2,80 m) : murs 39,2 m², volume 33,6 m³');
  const h3=MT.metresDepuisReleve(DR.releveDepuisDessin(d.pieces,{hauteur:9}).donnees)[0];
  chk(h3.hauteur===2.5,'hauteur aberrante (9 m) : retour à 2,50 m');
  /* une porte-fenêtre : 2,15 m, descend au sol : retire sa largeur des plinthes et 1,6 × 2,15 des murs */
  const pf=MT.metresDepuisReleve(DR.releveDepuisDessin(d.pieces,{hauteur:2.5,ouvertures:[{id:'o',piece:'a',type:'portefenetre',cote:'bas',position:0.5,largeur:1.6}]}).donnees)[0];
  chk(Math.abs(pf.murs-(35-1.6*2.15))<0.006&&Math.abs(pf.plinthes-12.4)<0.006&&pf.fenetres===1,'porte-fenêtre de 1,60 m : murs − 3,44 m², plinthes − 1,60 ml');
  /* une pièce en L tracée à main levée : 5 × 2 + 2 × 2 = 14 m², tour 5+2+3+2+2+4 = 18 m */
  const L=MT.metresDepuisReleve(DR.releveDepuisDessin([{id:'l',nom:'Séjour en L',poly:[[0,0],[5,0],[5,2],[2,2],[2,4],[0,4]]}],{hauteur:2.5}).donnees)[0];
  chk(L.sol===14&&L.perimetre===18&&L.murs===45,'pièce en L : 14 m², tour 18 m, murs 45 m²');
  /* plusieurs pièces et totaux */
  const deux=MT.metresDepuisReleve(DR.releveDepuisDessin([{id:'a',nom:'A',longueur:4,largeur:3},{id:'b',nom:'B',longueur:2,largeur:3,contre:{id:'a',cote:'droite',decalage:0}}],{hauteur:2.5}).donnees);
  const T=MT.totauxMetres(deux);
  chk(deux.length===2&&T.sol===18&&T.plafond===18&&T.volume===45,'deux pièces : sol 18 m², plafond 18 m², volume 45 m³');
  chk(T.murs===(14+10)*2.5,'murs : chaque mur commun compte dans ses deux pièces ((14 + 10) × 2,5 = 60 m²)');
  /* un plan déjà analysé par le moteur : plafond et volume s'en déduisent */
  const det=MT.metresDepuisDetail([{id:'p1',nom:'Cuisine',etage:0,sol:21.07,perimetre:18.4,hauteur:2.6,murs:44.2,plinthes:16.9,portes:1,fenetres:2}]);
  chk(det[0].plafond===21.07&&det[0].volume===54.78&&det[0].murs===44.2,'plan du moteur : plafond = sol (21,07 m²), volume 21,07 × 2,6 = 54,78 m³');
  chk(MT.metresDepuisDetail(null).length===0&&MT.metresDepuisReleve(null).length===0&&MT.totauxMetres(null).sol===0,'rien en entrée : rien en sortie, pas d’erreur');
  fin();
})();
