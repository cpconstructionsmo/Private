/* Relevé de visite — le budget pièce par pièce (releve/budget.js : OUVRAGES_PIECE, piecesAvecCle, calculerOuvrage avec `piece`).
   Prix de départ du modèle, calculés à la main : cuisine standard = 765 à 1 035 €/m², peinture standard = 80,75 à 109,25 €/m². */
const {verif}=require('./harness');
const {chk,fin}=verif();
(async()=>{
  const B=await import('../releve/budget.js');
  const P=[{id:'c',nom:'Cuisine',sol:21.07},{nom:'Salon',sol:23.65},{nom:'Dégagement',sol:4},{nom:'Dégagement',sol:3}];
  chk(JSON.stringify(B.piecesAvecCle(P).map(p=>p.cle))===JSON.stringify(['c','salon','dégagement','dégagement #2']),'clés de pièces : l’identifiant, sinon le nom ; un doublon prend un rang');
  chk(B.OUVRAGES_PIECE.every(id=>B.OUVRAGES.some(o=>o.id===id&&o.unite==='m2')),'les travaux par pièce sont tous au m²');
  const T=B.OUVRAGES;
  const c=B.calculerOuvrage({id:'1',ouvrageId:'cuisine',piece:'c',niveau:'standard'},T,P,{});
  chk(c.surface===21.07&&c.source==='piece'&&Math.round(c.min)===16119&&Math.round(c.max)===21807,'cuisine de 21,07 m² en standard : 16 119 à 21 807 € (21,07 × 765 et × 1 035)');
  const e=B.calculerOuvrage({id:'2',ouvrageId:'cuisine',piece:'c',niveau:'eco'},T,P,{});
  chk(Math.round(e.min)===Math.round(21.07*500)&&Math.round(e.max)===Math.round(21.07*900),'gamme éco : du mini à la médiane du marché (500 à 900 €/m²)');
  const h=B.calculerOuvrage({id:'3',ouvrageId:'peinture',piece:'salon',niveau:'haut'},T,P,{});
  chk(h.surface===23.65&&Math.round(h.min)===Math.round(23.65*95)&&Math.round(h.max)===Math.round(23.65*150),'peinture du salon en haut de gamme : 95 à 150 €/m² × 23,65 m²');
  const d2=B.calculerOuvrage({id:'4',ouvrageId:'sols',piece:'dégagement #2',niveau:'standard'},T,P,{});
  chk(d2.surface===3&&d2.detail==='Dégagement','le 2e dégagement prend sa propre surface (3 m², pas 4)');
  const x=B.calculerOuvrage({id:'5',ouvrageId:'sols',piece:'inconnue',niveau:'standard'},T,P,{});
  chk(x.surface===0&&Math.round(x.min)===0&&/introuvable/.test(x.detail),'pièce disparue du plan : 0 m², prix à 0, signalée (rien d’inventé)');
  const g=B.calculerOuvrage({id:'6',ouvrageId:'peinture',niveau:'standard'},T,P,{});
  chk(g.source==='plan'&&Math.abs(g.surface-51.7)<0.01,'sans pièce, un choix reste global (surface habitable du plan : 51,7 m²)');
  const tot=B.calculerEstimation({ouvrages:[{id:'1',ouvrageId:'cuisine',piece:'c',niveau:'standard'},{id:'3',ouvrageId:'peinture',piece:'salon',niveau:'standard'}],ajust:{}},T,P,[],{});
  const attMin=Math.round((21.07*765+23.65*80.75)/100)*100, attMax=Math.round((21.07*1035+23.65*109.25)/100)*100;
  chk(tot.total.min===attMin&&tot.total.max===attMax,'le total additionne les pièces : '+tot.total.min+' à '+tot.total.max+' (attendu '+attMin+' à '+attMax+')');
  fin();
})();
