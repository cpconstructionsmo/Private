/* Relevé de visite — les questions du questionnaire de construction neuve (releve/chiffrage.js) : réponse qui retire des
   articles, variante de lot reprise de PLUSIEURS dossiers (leur moyenne), écart de rangs sur une ligne existante, article
   « à chiffrer » (sans prix). Catalogue et prix FICTIFS : le dépôt est public. */
const {verif}=require('./harness');
const {chk,fin}=verif();
(async()=>{
  const C=await import('../releve/chiffrage.js');
  let n=0;const id=()=>'l'+(++n);
  const art=(l,lot,pu,d,u)=>({l,u:u||'M²',lot,pu,d:d||'S'});
  const D={v:4,coef:1,tva:20,lots:{'031':'Maçonnerie','075':'Menuiseries','178':'Chauffage'},
    articles:{AGG:art('Agglos','031',50,'P'),FB:art('Fenêtre blanche','075',400,'S'),FC:art('Fenêtre couleur','075',600,'S'),
      PAC:art('PAC','178',6000,'CONST','U'),TONE:art('T-one','178',12000,'CONST','U'),POELE:art('Poêle','178',null,'CONST','U')},
    gabarits:[{id:'a',nom:'A',S:100,Sg:0,P:60,lignes:[['AGG',60],['FB',10],['PAC',1]]},
              {id:'b',nom:'B',S:100,Sg:0,P:60,lignes:[['AGG',60],['FC',10],['PAC',1]]},
              {id:'c',nom:'C',S:100,Sg:0,P:60,lignes:[['AGG',60],['FB',20],['PAC',1]]}],
    questions:[
      {id:'rangs',nom:'Rangs',choix:[{id:'ref',nom:'3'},{id:'r5',nom:'5',delta:[['AGG','P',0.5]]}]},
      {id:'fen',nom:'Fenêtres',choix:[{id:'ref',nom:'Moyenne'},{id:'bl',nom:'Blanches',depuis:['a','c'],lots:['075']},{id:'co',nom:'Couleur',depuis:'b',lots:['075']}]},
      {id:'chauf',nom:'Chauffage',choix:[{id:'ref',nom:'PAC'},
        {id:'tone',nom:'T-one',retire:['PAC'],lignes:[['TONE','CONST',1]]},{id:'poele',nom:'Poêle',retire:['PAC'],lignes:[['POELE','CONST',1]]}]}]};
  const pil={S:100,Sg:0,P:60};
  const L=o=>C.genererLignes(D,'a',pil,id,o), q=(ls,c)=>(ls.find(l=>l.code===c)||{}).qte;
  chk(q(L({}),'AGG')===60,'sans réponse : le dossier de référence tel quel');
  chk(q(L({rangs:'r5'}),'AGG')===90,'rangs : +0,5 × le périmètre (60 m) sur la ligne existante');
  const bl=L({fen:'bl'});
  chk(q(bl,'FB')===15&&q(bl,'FC')===undefined,'variante de lot reprise de deux dossiers : moyenne de A et C (10 et 20 → 15), la couleur part');
  const co=L({fen:'co'});
  chk(q(co,'FC')===10&&q(co,'FB')===undefined,'variante de lot reprise d’un seul dossier');
  const t=L({chauf:'tone'});
  chk(q(t,'TONE')===1&&q(t,'PAC')===undefined,'une réponse retire des articles (PAC) et en ajoute un (T-one)');
  const lp=L({chauf:'poele'}),r=C.chiffrer(D,lp,{coef:1,retro:false});
  chk(q(lp,'POELE')===1&&r.aChiffrer===1,'article sans prix au catalogue : ajouté, compté à 0 € et signalé « à chiffrer »');
  fin();
})();
