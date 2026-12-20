/* Relevé de visite — les grandeurs mesurées sur le plan comme pilotes du chiffrage (chiffrage.js + metrage.js).
   Catalogue FICTIF : aucun prix de CP dans le dépôt public. Règle testée : un pilote mesuré ne s'applique que si le plan ET le
   dossier de référence le portent ; sinon l'article suit son pilote de repli, comme avant (rien ne change pour le catalogue actuel). */
const {verif}=require('./harness');
const {chk,fin}=verif();
const fs=require('fs'),path=require('path');
const D0=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','chiffrage_fictif.json'),'utf8'));
(async()=>{
  const C=await import('../releve/chiffrage.js');
  let n=0;const id=()=>'m'+(++n);
  const copie=()=>JSON.parse(JSON.stringify(D0));

  /* un plan : trois pièces plain-pied, 2 fenêtres, 1 porte extérieure */
  const A={id:'A',nom:'Séjour',etage:0,points:[[0,0],[6,0],[6,7],[0,7]]};
  const B={id:'B',nom:'Chambre 1',etage:0,points:[[6.1,0],[12.1,0],[12.1,3.4],[6.1,3.4]]};
  const Cc={id:'C',nom:'Salle de bain',etage:0,points:[[6.1,3.5],[12.1,3.5],[12.1,7],[6.1,7]]};
  const releve={hauteurSousPlafond:2.5,pieces:[A,B,Cc],ouvertures:[
    {type:'fenetre',piece:'A',mur:0,position:3,largeur:1.2,hauteur:1.2,allege:0.9},
    {type:'fenetre',piece:'B',mur:1,position:1.7,largeur:1.2,hauteur:1.2,allege:0.9},
    {type:'porte',piece:'A',mur:3,position:3.5,largeur:0.9,hauteur:2.04}]};
  const pieces=[{id:'A',nom:'Séjour',sol:42},{id:'B',nom:'Chambre 1',sol:20.4},{id:'C',nom:'Salle de bain',sol:21}];

  /* les pilotes : sans relevé, exactement comme avant */
  const P0=C.pilotesDepuisPlan(pieces);
  chk(P0.S===83.4&&P0.Pe===undefined&&P0.Me===undefined,'sans relevé complet : S et P estimé seulement, aucune grandeur mesurée inventée');
  chk(JSON.stringify(C.pilotesDepuisPlan(pieces,{pieces:'x'}))===JSON.stringify(P0)&&JSON.stringify(C.pilotesDepuisPlan(pieces,null))===JSON.stringify(P0),'relevé illisible : rien de plus, aucune erreur');
  const P1=C.pilotesDepuisPlan(pieces,releve);
  chk(P1.S===83.4&&P1.P===P0.P,'avec le relevé, S et P (estimé) ne changent pas : la remise à l\'échelle actuelle est intacte');
  chk(P1.Pe===40.6&&P1.Me>0&&P1.Cl>0&&P1.Nf===2&&P1.Nw===1,'avec le relevé : périmètre, murs, cloisons, fenêtres, pièces d\'eau mesurés');

  /* un article piloté par les murs mesurés */
  const D=copie();
  D.articles.T_ENDUIT={l:'Enduit (fictif)',u:'M²',lot:'031',pu:20,d:'Me'};
  D.gabarits[0].lignes.push(['T_ENDUIT',100]);
  const q=(L,c)=>(L.find(x=>x.code===c)||{}).qte;

  // le dossier de référence ne porte pas Me : repli sur le périmètre (P), comme avant
  let L=C.genererLignes(D,'ga',{S:100,Sg:0,P:79.2,Me:250},id);
  chk(q(L,'T_ENDUIT')===120,'dossier de référence sans « Me » : l\'article suit le périmètre (×1,2) — comportement d\'avant');
  // le plan ne porte pas Me : repli aussi
  D.gabarits[0].Me=200;
  L=C.genererLignes(D,'ga',{S:100,Sg:0,P:79.2},id);
  chk(q(L,'T_ENDUIT')===120,'plan sans « Me » : repli sur le périmètre');
  // les deux le portent : pilote mesuré
  L=C.genererLignes(D,'ga',{S:100,Sg:0,P:79.2,Me:250},id);
  chk(q(L,'T_ENDUIT')===125,'plan et dossier portent « Me » : quantité = 100 × 250 / 200');
  chk(q(L,'T_PLAF')===100&&q(L,'T_AGGLO')===132,'les autres articles ne bougent pas (S et P)');

  /* un pilote mesuré à zéro ne divise jamais */
  D.gabarits[0].Me=0;
  L=C.genererLignes(D,'ga',{S:100,Sg:0,P:79.2,Me:250},id);
  chk(q(L,'T_ENDUIT')===120,'« Me » de référence nul : repli, pas de division par zéro');

  /* l'état complet de la visite passe le relevé */
  const E=C.etatNeuf(copie(),{},pieces,0,releve);
  chk(E&&E.pilotes.Pe>0&&E.pilotes.S===83.4,'etatNeuf reçoit le relevé : pilotes mesurés dans l\'état');
  const E0=C.etatNeuf(copie(),{},pieces,0);
  chk(E0&&E0.base===C.etatNeuf(copie(),{},pieces,0,releve).base,'catalogue actuel (sans pilote mesuré) : le prix est exactement celui d\'avant');
  fin();
})();
