/* Relevé de visite — déplacer un scan où l'on veut, et le tourner d'un quart de tour
   (releve/moteur/assemblage.js, deplacerScan). Pièces fictives (rectangles en mètres). */
const {verif}=require('./harness');
const {chk,fin}=verif();
const A=require('../releve/moteur/assemblage.js');
const rect=(id,nom,x,y,w,h)=>({id,nom,points:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],hauteur:2.5});
const d1={projet:'Scan 1',pieces:[rect('p1','Séjour',0,0,5,4)],ouvertures:[],symboles:[{id:'sy1',type:'radiateur',etage:0,x:2,y:2,rot:0}]};
const d2={pieces:[rect('p1','Cuisine',10,10,3,4)],ouvertures:[{type:'fenetre',piece:'p1',mur:0,position:1,largeur:1.2,hauteur:1.2,allege:1}]};
const d=A.ajouterScan(d1,d2,{nom:'Cuisine',etage:0}).donnees;
const cuis=x=>x.pieces.find(p=>p.id==='s2-p1'), sej=x=>x.pieces.find(p=>p.id==='p1');
const bb=p=>({x0:Math.min(...p.points.map(q=>q[0])),x1:Math.max(...p.points.map(q=>q[0])),y0:Math.min(...p.points.map(q=>q[1])),y1:Math.max(...p.points.map(q=>q[1]))});
const avant=bb(cuis(d));

/* glisser : le scan 2 de (+2 ; +3) m, le scan 1 ne bouge pas */
const t=A.deplacerScan(d,2,2,3,0).donnees, b=bb(cuis(t));
chk(Math.abs(b.x0-(avant.x0+2))<1e-6&&Math.abs(b.y0-(avant.y0+3))<1e-6&&Math.abs((b.x1-b.x0)-3)<1e-6,'le scan glissé de (2 ; 3) m, sans changer de taille (3 × 4)');
chk(JSON.stringify(sej(t).points)===JSON.stringify(sej(d).points),'l’autre scan ne bouge pas');
chk(JSON.stringify(cuis(t).pointsScan)===JSON.stringify(cuis(t).points),'les points du scan suivent (le moteur les reprend à chaque recalcul)');
chk(JSON.stringify(d.ouvertures)===JSON.stringify(t.ouvertures)&&t.ouvertures[0].piece==='s2-p1','les portes et fenêtres, rattachées à leur mur, suivent seules');
chk(JSON.stringify(d)===JSON.stringify(A.ajouterScan(d1,d2,{nom:'Cuisine',etage:0}).donnees),'le relevé d’origine n’est pas modifié (copie)');

/* quart de tour : 3 × 4 devient 4 × 3, même centre ; quatre quarts = retour au départ */
const q1=A.deplacerScan(d,2,0,0,1).donnees, bq=bb(cuis(q1));
chk(Math.abs((bq.x1-bq.x0)-4)<1e-6&&Math.abs((bq.y1-bq.y0)-3)<1e-6&&Math.abs((bq.x0+bq.x1)/2-(avant.x0+avant.x1)/2)<1e-6,'un quart de tour : 4 × 3, autour du même centre');
let q4=d;for(let i=0;i<4;i++)q4=A.deplacerScan(q4,2,0,0,1).donnees;
chk(JSON.stringify(bb(cuis(q4)))===JSON.stringify(avant),'quatre quarts de tour : retour au départ');
chk(JSON.stringify(A.deplacerScan(d,2,0,0,-1).donnees.pieces[1].points)===JSON.stringify(A.deplacerScan(d,2,0,0,3).donnees.pieces[1].points),'−1 quart = 3 quarts');

/* un symbole posé dans le scan le suit (et tourne) ; celui d'un autre scan reste */
const dS=JSON.parse(JSON.stringify(d));dS.symboles.push({id:'sy2',type:'radiateur',etage:0,x:avant.x0+1,y:avant.y0+1,rot:0});
const m=A.deplacerScan(dS,2,5,0,1).donnees;
chk(m.symboles.find(s=>s.id==='sy1').x===2&&m.symboles.find(s=>s.id==='sy2').rot===90&&m.symboles.find(s=>s.id==='sy2').x!==avant.x0+1,'un symbole dans le scan suit et tourne ; celui de l’autre scan reste');
let err='';try{A.deplacerScan(d,9,1,1,0)}catch(e){err=e.message}
chk(/introuvable/i.test(err),'un scan inconnu : message clair');
fin();
